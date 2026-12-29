let adminService;

class AdminService {

    products = [];
    template = "";
    returns = [];
    returnsTemplate = "";
    busy = false;

    // Load the inventory dashboard
    async loadDashboard()
    {
        if (!userService.isAdmin() || this.busy) return;

        productService.cancelSearch();

        const token = userService.getCurrentUser().token;
        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="admin-page">
                <p>Loading admin dashboard...</p>
            </section>
        `;

        const page = document.getElementById("admin-page");

        try
        {
            const [response, template] = await Promise.all([
                axios.get(`${config.baseUrl}/products`),
                axios.get("templates/admin-dashboard.html")
            ]);

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            this.products = response.data;
            this.template = template.data;

            this.renderDashboard(page);
        }
        catch (error)
        {
            if (page.isConnected)
            {
                page.textContent = "Unable to load admin dashboard.";
            }
        }
    }

    // Calculate inventory statistics
    renderDashboard(page)
    {
        const products = this.products.map(product => ({
            productId: product.productId,
            name: product.name,
            stock: product.stock,
            priceDisplay: this.formatMoney(product.price),

            stockStatus: product.stock === 0
                ? "Out of stock"
                : product.stock <= 5
                    ? "Low stock"
                    : "In stock"
        }));

        const data = {
            products,

            productCount: products.length,

            inStockCount: products.filter(
                product => product.stock > 0
            ).length,

            outOfStockCount: products.filter(
                product => product.stock === 0
            ).length,

            lowStockCount: products.filter(
                product => product.stock > 0 && product.stock <= 5
            ).length
        };

        const searchValue =
            page.querySelector("#admin-search")?.value || "";

        const filterValue =
            page.querySelector("#admin-stock-filter")?.value || "";

        page.innerHTML = Mustache.render(this.template, data);

        document.getElementById("admin-search").value = searchValue;

        document.getElementById("admin-stock-filter").value = filterValue;

        this.filterInventory();
    }

    // Check whether a monetary amount is available
    hasAmount(value)
    {
        return value !== null &&
            value !== undefined &&
            String(value).trim() !== "" &&
            Number.isFinite(Number(value)) &&
            Number(value) >= 0;
    }

    // Format monetary amounts
    formatMoney(value)
    {
        return this.hasAmount(value)
            ? Number(value).toLocaleString("en-US", {
                style: "currency",
                currency: "USD"
            })
            : "Unavailable";
    }

    // Load all customer return requests
    async loadReturns()
    {
        if (!userService.isAdmin() || this.busy) return;

        productService.cancelSearch();

        const token = userService.getCurrentUser().token;
        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="admin-page">
                <p>Loading return requests...</p>
            </section>
        `;

        const page = document.getElementById("admin-page");

        try
        {
            const [response, template] = await Promise.all([
                axios.get(`${config.baseUrl}/returns/admin`),
                axios.get("templates/admin-returns.html")
            ]);

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            this.returns = response.data;
            this.returnsTemplate = template.data;

            this.renderReturns(page);
        }
        catch (error)
        {
            if (page.isConnected)
            {
                page.textContent = "Unable to load return requests.";
            }
        }
    }

    // Display return requests and refund information
    renderReturns(page)
    {
        const returns = [...this.returns]
            .sort((a, b) => {

                const pendingDifference =
                    Number(b.status === "PENDING") -
                    Number(a.status === "PENDING");

                return pendingDifference || b.returnId - a.returnId;
            })
            .map(request => {

                const pending = request.status === "PENDING";
                const approved = request.status === "APPROVED";

                const refunded =
                    request.refundStatus === "REFUNDED" &&
                    this.hasAmount(request.refundAmount);

                let refundAmountDisplay = "—";
                let refundMessage = "No refund";

                if (pending)
                {
                    refundAmountDisplay =
                        this.formatMoney(request.originalAmount);

                    refundMessage = "Upon approval";
                }
                else if (approved && refunded)
                {
                    refundAmountDisplay =
                        this.formatMoney(request.refundAmount);

                    refundMessage = "Refunded";
                }
                else if (approved)
                {
                    refundAmountDisplay = "Not recorded";
                    refundMessage = "No refund record";
                }

                const image = String(request.productImageUrl || "");

                const safeImage =
                    /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp|gif)$/i
                        .test(image)
                        ? image
                        : "no-image.jpg";

                return {
                    returnId: Number(request.returnId),

                    productName: request.productName ||
                        "Product details unavailable",

                    productDescription:
                        request.productDescription || "",

                    productImageUrl: safeImage,

                    quantityDisplay: Number(request.quantity) > 0
                        ? String(request.quantity)
                        : "Unknown",

                    reason: request.reason || "",

                    requestDateDisplay: request.requestDate
                        ? new Date(request.requestDate)
                            .toLocaleDateString("en-US")
                        : "Not available",

                    refundAmountDisplay,
                    refundMessage,

                    status: request.status,

                    statusClass: pending
                        ? "return-pending"
                        : approved
                            ? "return-approved"
                            : "return-rejected",

                    reviewVisibility: pending ? "" : "d-none",

                    approveDisabled:
                        this.hasAmount(request.originalAmount)
                            ? ""
                            : "disabled"
                };
            });

        const data = {
            returns,

            returnCount: returns.length,

            pendingCount: returns.filter(
                request => request.status === "PENDING"
            ).length,

            approvedCount: returns.filter(
                request => request.status === "APPROVED"
            ).length,

            rejectedCount: returns.filter(
                request => request.status === "REJECTED"
            ).length,

            emptyMessage: returns.length === 0
                ? "There are no return requests."
                : ""
        };

        page.innerHTML = Mustache.render(this.returnsTemplate, data);

        // Insert product information and customer comments safely
        page.querySelectorAll("tbody tr").forEach((row, index) => {

            const request = returns[index];

            row.querySelector(".return-product-name")
                .textContent = request.productName;

            row.querySelector(".return-product-description")
                .textContent = request.productDescription;

            row.querySelector(".return-reason")
                .textContent = request.reason;
        });
    }

    // Approve or reject a pending return request
    async reviewReturn(returnId, status)
    {
        if (!userService.isAdmin() || this.busy) return;

        if (!["APPROVED", "REJECTED"].includes(status)) return;

        const request = this.returns.find(
            item => item.returnId === returnId
        );

        if (!request || request.status !== "PENDING") return;

        const page = document.getElementById("admin-page");

        const message =
            document.getElementById("return-admin-message");

        const token = userService.getCurrentUser().token;

        if (!page || !message) return;

        const approving = status === "APPROVED";

        if (approving && !this.hasAmount(request.originalAmount))
        {
            message.textContent =
                "The original purchase amount is unavailable.";
            return;
        }

        const productName = request.productName || "this item";

        const confirmation = approving
            ? `Approve ${productName} and record a demo refund of ${this.formatMoney(request.originalAmount)}?`
            : `Reject the return request for ${productName}?`;

        if (!confirm(confirmation)) return;

        this.busy = true;

        const buttons = [...page.querySelectorAll("button")]
            .filter(button => !button.disabled);

        buttons.forEach(button => button.disabled = true);

        message.textContent = "Updating return request...";

        try
        {
            const result = await axios.put(
                `${config.baseUrl}/returns/${returnId}/status`,
                { status }
            );

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            const response = await axios.get(
                `${config.baseUrl}/returns/admin`
            );

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            this.returns = response.data;

            this.renderReturns(page);

            const updated = result.data;

            const refundRecorded =
                updated.refundStatus === "REFUNDED" &&
                this.hasAmount(updated.refundAmount);

            document.getElementById("return-admin-message")
                .textContent = approving
                ? refundRecorded
                    ? `Return approved. Demo refund of ${this.formatMoney(updated.refundAmount)} recorded.`
                    : "Return approved, but no refund record was returned. Please verify."
                : "Return request rejected.";
        }
        catch (error)
        {
            if (page.isConnected)
            {
                message.textContent =
                    "Unable to confirm the decision. Reload the return requests and check its status.";
            }
        }
        finally
        {
            this.busy = false;

            buttons.forEach(button => {
                if (button.isConnected)
                {
                    button.disabled = false;
                }
            });
        }
    }

    // Search inventory by product name and availability
    filterInventory()
    {
        const search = document.getElementById("admin-search");
        const filter = document.getElementById("admin-stock-filter");

        if (!search || !filter) return;

        const searchText = search.value.trim().toLowerCase();
        const stockStatus = filter.value;

        const rows = document.querySelectorAll(
            "#admin-page .admin-section tbody tr"
        );

        let visibleCount = 0;

        rows.forEach(row => {

            const productName = row.cells[0]
                .textContent.trim().toLowerCase();

            const availability =
                row.cells[2].textContent.trim();

            const matchesSearch =
                productName.includes(searchText);

            const matchesStock = stockStatus === "" ||
                availability === stockStatus ||
                (stockStatus === "In stock" &&
                    availability === "Low stock");

            const visible = matchesSearch && matchesStock;

            row.classList.toggle("d-none", !visible);

            if (visible) visibleCount++;
        });

        const result = document.getElementById("admin-filter-result");

        if (result)
        {
            result.textContent =
                `Showing ${visibleCount} of ${rows.length} products`;
        }
    }

    // Update a product's inventory
    async updateStock(productId)
    {
        if (!userService.isAdmin() || this.busy) return;

        const page = document.getElementById("admin-page");
        const input = document.getElementById(`stock-${productId}`);
        const message = document.getElementById("admin-message");

        if (!page || !input || !message) return;

        const stock = Number(input.value);

        if (input.value.trim() === "" ||
            !Number.isInteger(stock) ||
            stock < 0 ||
            stock > 2147483647)
        {
            message.textContent =
                "Please enter a valid stock quantity.";
            return;
        }

        const token = userService.getCurrentUser().token;

        this.busy = true;

        message.textContent = "Updating inventory...";

        const controls = page.querySelectorAll("button, input");

        controls.forEach(control => control.disabled = true);

        try
        {
            const productResponse = await axios.get(
                `${config.baseUrl}/products/${productId}`
            );

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            const product = {
                ...productResponse.data,
                stock: stock
            };

            const response = await axios.put(
                `${config.baseUrl}/products/${productId}`,
                product
            );

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token ||
                !userService.isAdmin()) return;

            this.products = this.products.map(product =>
                product.productId === productId
                    ? response.data
                    : product
            );

            this.renderDashboard(page);

            document.getElementById("admin-message")
                .textContent = "Inventory updated successfully.";
        }
        catch (error)
        {
            if (page.isConnected)
            {
                message.textContent =
                    "Unable to confirm the inventory update. Reload the dashboard and check the stock.";
            }
        }
        finally
        {
            this.busy = false;

            if (page.isConnected)
            {
                page.querySelectorAll("button, input")
                    .forEach(control => control.disabled = false);
            }
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    adminService = new AdminService();
});