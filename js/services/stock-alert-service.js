let stockAlertService;

class StockAlertService {

    alerts = [];
    returnUpdates = [];
    notifiedIds = new Set();
    notifiedReturnIds = new Set();
    currentToken = "";
    requestVersion = 0;
    refreshPromise = null;
    alertTemplate = "";
    stockError = "";
    returnError = "";
    busy = false;

    // Keep notifications associated with the current customer
    syncSession()
    {
        const token = userService.isLoggedIn()
            ? userService.getCurrentUser().token
            : "";

        if (token !== this.currentToken)
        {
            this.invalidateRefresh();

            this.alerts = [];
            this.returnUpdates = [];

            this.notifiedIds.clear();
            this.notifiedReturnIds.clear();

            this.stockError = "";
            this.returnError = "";
            this.currentToken = token;
        }

        this.updateBadge();

        return token;
    }

    isCurrentSession(token)
    {
        return userService.isLoggedIn()
            && token === this.currentToken
            && token === userService.getCurrentUser().token;
    }

    invalidateRefresh()
    {
        this.requestVersion++;
        this.refreshPromise = null;
    }

    // Subscribe to a back-in-stock notification
    async subscribe(productId)
    {
        const token = this.syncSession();

        if (!token)
        {
            showLoginForm();
            return;
        }

        if (this.busy) return;

        this.busy = true;

        try
        {
            await axios.post(
                `${config.baseUrl}/stock-alerts/${productId}`,
                {},
                { timeout: 15000 }
            );

            if (!this.isCurrentSession(token)) return;

            templateBuilder.append("message", {
                message: "You're on the list! We'll notify you here when this item is back in stock."
            }, "errors");

            this.invalidateRefresh();

            await this.refreshAlerts();
        }
        catch (error)
        {
            if (!this.isCurrentSession(token)) return;

            templateBuilder.append("error", {
                error: error.response?.status === 409
                    ? "You are already subscribed to this product."
                    : "Unable to subscribe to this product."
            }, "errors");
        }
        finally
        {
            this.busy = false;
        }
    }

    // Refresh both types of notifications
    async refreshAlerts()
    {
        const token = this.syncSession();

        if (!token) return false;

        if (this.refreshPromise) return this.refreshPromise;

        const version = ++this.requestVersion;

        const promise = this.fetchAlerts(token, version);

        this.refreshPromise = promise;

        try
        {
            return await promise;
        }
        finally
        {
            if (this.refreshPromise === promise)
            {
                this.refreshPromise = null;
            }
        }
    }

    // Retrieve stock alerts and return decisions from the backend
    async fetchAlerts(token, version)
    {
        const [stock, returns] = await Promise.allSettled([
            axios.get(`${config.baseUrl}/stock-alerts`, {
                timeout: 15000
            }),
            axios.get(`${config.baseUrl}/returns`, {
                timeout: 15000
            })
        ]);

        if (!this.isCurrentSession(token) ||
            version !== this.requestVersion) return false;

        const stockLoaded = stock.status === "fulfilled" &&
            Array.isArray(stock.value.data);

        const returnsLoaded = returns.status === "fulfilled" &&
            Array.isArray(returns.value.data);

        if (stockLoaded)
        {
            this.stockError = "";
            this.setAlerts(stock.value.data);
        }
        else
        {
            this.stockError =
                "Unable to refresh stock notifications.";
        }

        if (returnsLoaded)
        {
            this.returnError = "";
            this.setReturnUpdates(returns.value.data);
        }
        else
        {
            this.returnError =
                "Unable to refresh return updates.";
        }

        this.updateBadge();
        this.renderAlerts();

        return stockLoaded || returnsLoaded;
    }

    // Check whether subscribed products are back in stock
    setAlerts(alerts)
    {
        this.alerts = alerts;

        this.alerts.forEach(alert => {

            const product = alert.product;

            const available =
                alert.available === true || !!alert.availableAt;

            if (available &&
                product &&
                Number(product.stock) > 0 &&
                !this.notifiedIds.has(alert.alertId))
            {
                this.notifiedIds.add(alert.alertId);

                templateBuilder.append("message", {
                    message: `${product.name} is back in stock!`
                }, "errors");
            }
        });
    }

    // Identify approved or rejected return requests
    setReturnUpdates(returns)
    {
        this.returnUpdates = returns.filter(request =>
            request.reviewedAt &&
            ["APPROVED", "REJECTED"].includes(request.status)
        ).sort((a, b) =>
            new Date(b.reviewedAt) - new Date(a.reviewedAt)
        );

        const newUpdates = this.returnUpdates.filter(request =>
            request.notificationUnread === true &&
            !this.notifiedReturnIds.has(request.returnId)
        );

        newUpdates.forEach(request =>
            this.notifiedReturnIds.add(request.returnId)
        );

        // Display a banner when a new decision is received
        if (newUpdates.length > 0)
        {
            const message = newUpdates.length === 1
                ? newUpdates[0].status === "APPROVED"
                    ? "Your return request has been approved."
                    : "Your return request has been rejected."
                : `You have ${newUpdates.length} new return updates.`;

            templateBuilder.append("message", {
                message
            }, "errors");
        }
    }

    // Display active stock alerts and unread return updates
    updateBadge()
    {
        const badge = document.getElementById("stock-alert-count");

        const unreadReturns = this.returnUpdates.filter(
            request => request.notificationUnread === true
        ).length;

        if (badge)
        {
            badge.textContent = this.alerts.length + unreadReturns;
        }
    }

    // Display the customer's notifications page
    async loadAlertsPage()
    {
        const token = this.syncSession();

        if (!token)
        {
            showLoginForm();
            return;
        }

        productService.cancelSearch();

        const main = document.getElementById("main");

        this.alertTemplate = "";

        main.innerHTML = `
            <section id="stock-alerts-page">
                <p>Loading your notifications...</p>
            </section>
        `;

        const page = document.getElementById("stock-alerts-page");

        try
        {
            const [template] = await Promise.all([
                axios.get("templates/stock-alerts.html"),
                this.refreshAlerts()
            ]);

            if (!page.isConnected ||
                !this.isCurrentSession(token)) return;

            this.alertTemplate = template.data;

            this.renderAlerts();
        }
        catch (error)
        {
            if (page.isConnected)
            {
                page.textContent =
                    "Unable to load your notifications.";
            }
        }
    }

    // Use a placeholder when a product image is unavailable
    safeImage(imageUrl)
    {
        const image = String(imageUrl || "");

        return /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp|gif)$/i
            .test(image)
            ? image
            : "no-image.jpg";
    }

    // Create a message based on the return decision
    returnMessage(request)
    {
        if (request.status === "REJECTED")
        {
            return "Your return request was rejected. No refund was issued.";
        }

        if (request.refundStatus === "REFUNDED" &&
            request.refundAmount != null &&
            Number.isFinite(Number(request.refundAmount)) &&
            Number(request.refundAmount) >= 0)
        {
            const amount = Number(request.refundAmount)
                .toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                });

            return `Your return was approved. A refund of ${amount} was recorded.`;
        }

        return "Your return was approved. No refund record is available.";
    }

    // Display both stock alerts and return updates
    renderAlerts()
    {
        const page = document.getElementById("stock-alerts-page");

        if (!page ||
            !this.alertTemplate ||
            !this.isCurrentSession(this.currentToken))
        {
            return;
        }

        const alerts = this.alerts.map(alert => {

            const product = alert.product || {};

            const available =
                alert.available === true || !!alert.availableAt;

            return {
                alertId: Number(alert.alertId),

                name: product.name || "Product",

                imageUrl: this.safeImage(product.imageUrl),

                stockMessage: Number(product.stock) > 0
                    ? "Back in stock!"
                    : available
                        ? "Previously restocked, currently unavailable."
                        : "We'll notify you when this item is back in stock."
            };
        });

        const returnUpdates = this.returnUpdates.map(request => {

            const approved = request.status === "APPROVED";

            const unread = request.notificationUnread === true;

            return {
                returnId: Number(request.returnId),

                name: request.productName || "Returned item",

                productImageUrl:
                    this.safeImage(request.productImageUrl),

                returnStatus: approved
                    ? "Approved"
                    : "Rejected",

                returnStatusClass: approved
                    ? "return-approved"
                    : "return-rejected",

                newVisibility: unread ? "" : "d-none",

                readVisibility: unread ? "" : "d-none",

                decisionMessage: this.returnMessage(request),

                reviewDateDisplay: new Date(request.reviewedAt)
                    .toLocaleDateString("en-US")
            };
        });

        const data = {
            alerts,
            returnUpdates,

            emptyMessage: this.stockError ||
                (alerts.length === 0
                    ? "You have no stock notifications."
                    : ""),

            returnEmptyMessage: this.returnError ||
                (returnUpdates.length === 0
                    ? "You have no return updates yet."
                    : "")
        };

        page.innerHTML = Mustache.render(
            this.alertTemplate, data
        );

        page.querySelectorAll(".stock-alert-name")
            .forEach((element, index) => {

                element.textContent = alerts[index].name;
            });

        page.querySelectorAll(".return-update-name")
            .forEach((element, index) => {

                element.textContent = returnUpdates[index].name;
            });
    }

    // Mark a return update as read
    async markReturnRead(returnId)
    {
        const token = this.syncSession();

        if (!token || this.busy) return;

        const request = this.returnUpdates.find(
            item => item.returnId === returnId
        );

        if (!request || request.notificationUnread !== true) return;

        this.busy = true;

        try
        {
            await axios.put(
                `${config.baseUrl}/returns/${returnId}/notification/read`,
                {},
                { timeout: 15000 }
            );

            if (!this.isCurrentSession(token)) return;

            this.invalidateRefresh();

            this.returnUpdates = this.returnUpdates.map(item =>
                item.returnId === returnId
                    ? {
                        ...item,
                        notificationUnread: false
                    }
                    : item
            );

            this.updateBadge();
            this.renderAlerts();

            await this.refreshAlerts();
        }
        catch (error)
        {
            if (!this.isCurrentSession(token)) return;

            templateBuilder.append("error", {
                error: "Unable to mark this return notification as read."
            }, "errors");
        }
        finally
        {
            this.busy = false;
        }
    }

    // Dismiss a stock subscription
    async dismiss(alertId)
    {
        const token = this.syncSession();

        if (!token || this.busy) return;

        this.busy = true;

        try
        {
            await axios.delete(
                `${config.baseUrl}/stock-alerts/${alertId}`,
                { timeout: 15000 }
            );

            if (!this.isCurrentSession(token)) return;

            this.invalidateRefresh();

            this.alerts = this.alerts.filter(
                alert => alert.alertId !== alertId
            );

            this.notifiedIds.delete(alertId);

            this.updateBadge();
            this.renderAlerts();

            await this.refreshAlerts();
        }
        catch (error)
        {
            if (!this.isCurrentSession(token)) return;

            templateBuilder.append("error", {
                error: "Unable to dismiss notification."
            }, "errors");
        }
        finally
        {
            this.busy = false;
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {

    stockAlertService = new StockAlertService();

    stockAlertService.refreshAlerts();

    // Refresh notifications when a customer signs in or out
    const header = document.getElementById("header-user");

    if (header)
    {
        const observer = new MutationObserver(() => {
            stockAlertService.refreshAlerts();
        });

        observer.observe(header, { childList: true });
    }

    // Check for new notifications every 30 seconds
    setInterval(() => {
        stockAlertService.refreshAlerts();
    }, 30000);
});