let returnService;

class ReturnService {

    orderId = null;
    returnItems = [];
    selectedItem = null;
    currentToken = "";
    submitting = false;

    // Retrieve purchased items and existing return requests
    async loadOrder(orderId)
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        const token = userService.getCurrentUser().token;

        this.orderId = null;
        this.selectedItem = null;
        this.returnItems = [];

        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="returns-page">
                <p>Loading return information...</p>
            </section>
        `;

        const target = document.getElementById("returns-page");

        try
        {
            const [orderResponse, returnsResponse, template] =
                await Promise.all([
                    axios.get(`${config.baseUrl}/orders/${orderId}`),
                    axios.get(`${config.baseUrl}/returns`),
                    axios.get("templates/returns.html")
                ]);

            if (!target.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            const order = orderResponse.data;
            const requests = returnsResponse.data;

            // Check whether the order is still eligible for a return
            const withinWindow = order.withinReturnWindow === true;

            this.orderId = order.orderId;
            this.currentToken = token;

            this.returnItems = order.lineItems.map(item => {

                // Check whether a return has already been requested
                const existingRequest = requests.find(request =>
                    request.orderLineItemId === item.orderLineItemId
                );

                const canReturn = withinWindow && !existingRequest;

                return {
                    orderLineItemId: item.orderLineItemId,

                    name: item.product?.name || `Product #${item.productId}`,

                    imageUrl: encodeURIComponent(
                        item.product?.imageUrl || "no-image.jpg"
                    ),

                    quantity: item.quantity,

                    canReturn: canReturn,

                    returnStatus: existingRequest
                        ? existingRequest.status
                        : withinWindow
                            ? "Eligible for return"
                            : "Return window closed",

                    returnLabel: canReturn
                        ? "Request return"
                        : "Unavailable",

                    returnDisabled: canReturn ? "" : "disabled"
                };

            });

            const data = {
                orderId: order.orderId,

                returnDeadline: orderService.formatDate(order.returnBy),

                items: this.returnItems
            };

            target.innerHTML = Mustache.render(template.data, data);
        }
        catch (error)
        {
            if (target.isConnected)
            {
                target.textContent = "Unable to load return information.";
            }
        }
    }

    // Display the return form for the selected product
    showRequestForm(orderLineItemId)
    {
        if (this.currentToken !== userService.getCurrentUser().token)
        {
            return;
        }

        this.selectedItem = this.returnItems.find(item =>
            item.orderLineItemId === orderLineItemId
        );

        if (!this.selectedItem || !this.selectedItem.canReturn)
        {
            return;
        }

        templateBuilder.build(
            "return-form",
            this.selectedItem,
            "login"
        );
    }

    // Submit the customer's return request for review
    async submitRequest(event)
    {
        event.preventDefault();

        if (this.submitting || !this.selectedItem) return;

        const token = userService.getCurrentUser().token;

        if (token !== this.currentToken) return;

        const reason = document.getElementById("return-reason").value.trim();

        const message = document.getElementById("return-message");
        const button = document.getElementById("return-submit");

        if (!reason || reason.length > 500)
        {
            message.textContent = "Please provide a valid reason for the return.";
            return;
        }

        const orderId = this.orderId;

        this.submitting = true;
        button.disabled = true;

        try
        {
            await axios.post(`${config.baseUrl}/returns`, {
                orderId: orderId,
                orderLineItemId: this.selectedItem.orderLineItemId,
                reason: reason
            });

            if (token === userService.getCurrentUser().token)
            {
                hideModalForm();

                // Reload the return page to display the updated status
                this.loadOrder(orderId);

                templateBuilder.append("message", {
                    message: "Your return request has been submitted."
                }, "errors");
            }
        }
        catch (error)
        {
            message.textContent =
                "Unable to submit the return. Please check whether a request already exists.";

            button.disabled = false;
        }
        finally
        {
            this.submitting = false;
        }
    }
}

// Initialize the return service
document.addEventListener("DOMContentLoaded", () => {
    returnService = new ReturnService();
});