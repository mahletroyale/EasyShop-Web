let orderService;

class OrderService {

    placingOrder = false;
    checkoutReady = false;
    receiptTemplate = "";
    checkoutToken = "";
    checkoutTemplate = "";
    checkoutProfile = {};
    updatingCheckout = false;
    checkoutLocked = false;

    // Load the cart and customer's shipping information
    async loadCheckout()
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        if (cartService.busy ||
            this.placingOrder ||
            this.updatingCheckout) return;

        this.checkoutReady = false;
        this.checkoutLocked = false;

        const token = userService.getCurrentUser().token;
        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="checkout-page">
                <p>Loading checkout...</p>
            </section>
        `;

        const target = document.getElementById("checkout-page");

        try
        {
            const [profileResponse, cartResponse, template, receipt] =
                await Promise.all([
                    axios.get(`${config.baseUrl}/profile`),
                    axios.get(`${config.baseUrl}/cart`),
                    axios.get("templates/checkout.html"),
                    axios.get("templates/receipt.html")
                ]);

            if (!target.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            this.checkoutProfile = profileResponse.data;
            this.checkoutTemplate = template.data;
            this.receiptTemplate = receipt.data;
            this.checkoutToken = token;

            cartService.setCart(cartResponse.data);

            this.renderCheckout(target);
        }
        catch (error)
        {
            if (target.isConnected &&
                token === userService.getCurrentUser().token)
            {
                this.checkoutReady = false;
                target.textContent = "Unable to load checkout.";
            }
        }
    }

    // Display checkout using the latest shopping cart information
    renderCheckout(target, updateMessage = "")
    {
        if (!target?.isConnected ||
            this.checkoutToken !== userService.getCurrentUser().token)
        {
            return;
        }

        const profile = this.checkoutProfile;

        const hasAddress = [
            profile.address,
            profile.city,
            profile.state,
            profile.zip
        ].every(value => String(value || "").trim() !== "");

        const controlsDisabled =
            this.updatingCheckout ||
            this.placingOrder ||
            this.checkoutLocked ||
            cartService.busy;

        const items = cartService.cart.items.map(item => {

            const quantity = Number(item.quantity);
            const stock = Number(item.product.stock);

            return {
                productId: item.product.productId,

                name: item.product.name,

                imageUrl: encodeURIComponent(
                    item.product.imageUrl || "no-image.jpg"
                ),

                unitPrice: cartService.formatMoney(
                    item.product.price
                ),

                quantity: quantity,

                lineTotal: cartService.formatMoney(
                    item.lineTotal
                ),

                decreaseQuantity: quantity - 1,

                increaseQuantity: quantity + 1,

                decreaseDisabled:
                    controlsDisabled || quantity <= 1
                        ? "disabled"
                        : "",

                increaseDisabled:
                    controlsDisabled ||
                    !Number.isFinite(stock) ||
                    quantity >= stock
                        ? "disabled"
                        : "",

                removeDisabled:
                    controlsDisabled ? "disabled" : ""
            };
        });

        const itemCount = items.reduce(
            (total, item) => total + item.quantity, 0
        );

        // Prevent checkout if the bag is empty or shipping is incomplete
        this.checkoutReady =
            hasAddress &&
            items.length > 0 &&
            !controlsDisabled;

        const data = {
            firstName: profile.firstName || "",
            lastName: profile.lastName || "",
            address: profile.address || "",
            city: profile.city || "",
            state: profile.state || "",
            zip: profile.zip || "",

            items: items,

            itemCount: itemCount,

            subtotal: cartService.formatMoney(
                cartService.cart.total
            ),

            updateMessage: updateMessage,

            emptyMessage: items.length === 0
                ? "Your shopping bag is empty."
                : "",

            shippingMessage: hasAddress
                ? ""
                : "Please complete your shipping information.",

            placeDisabled: this.checkoutReady ? "" : "disabled"
        };

        // Update checkout without navigating away from the page
        target.innerHTML = Mustache.render(
            this.checkoutTemplate, data
        );
    }

    // Increase, decrease, or remove an item directly from checkout
    async changeCheckoutQuantity(productId, quantity)
    {
        const page = document.getElementById("checkout-page");
        const token = userService.getCurrentUser().token;

        if (!page ||
            !userService.isLoggedIn() ||
            token !== this.checkoutToken ||
            this.updatingCheckout ||
            this.placingOrder ||
            this.checkoutLocked ||
            cartService.busy)
        {
            return;
        }

        this.updatingCheckout = true;
        this.checkoutReady = false;

        // Prevent multiple cart changes while saving
        page.querySelectorAll(
            ".checkout-item-action, #place-order-button"
        ).forEach(button => button.disabled = true);

        const message = document.getElementById(
            "checkout-update-message"
        );

        if (message)
        {
            message.textContent = "Updating your bag...";
        }

        let updateMessage = "";

        try
        {
            // A quantity of zero removes the item
            const updated = await cartService.updateQuantity(
                productId, quantity
            );

            if (!page.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            if (!updated)
            {
                // Refresh the cart if the requested change fails
                const response = await axios.get(
                    `${config.baseUrl}/cart`
                );

                if (!page.isConnected ||
                    token !== userService.getCurrentUser().token)
                {
                    return;
                }

                cartService.setCart(response.data);

                updateMessage =
                    "Your bag has been refreshed. Please check the available quantity.";
            }
        }
        catch (error)
        {
            if (page.isConnected &&
                token === userService.getCurrentUser().token)
            {
                this.checkoutLocked = true;

                updateMessage =
                    "Unable to confirm your bag. Return to your shopping bag and try again.";
            }
        }
        finally
        {
            this.updatingCheckout = false;

            if (page.isConnected &&
                token === userService.getCurrentUser().token)
            {
                try
                {
                    this.renderCheckout(page, updateMessage);
                }
                catch (error)
                {
                    this.checkoutReady = false;

                    page.textContent =
                        "Unable to update checkout. Please open your shopping bag.";
                }
            }
        }
    }

    // Send the order to the backend
    async placeOrder()
    {
        if (this.placingOrder ||
            this.updatingCheckout ||
            this.checkoutLocked ||
            cartService.busy ||
            !this.checkoutReady) return;

        const token = userService.getCurrentUser().token;

        if (token !== this.checkoutToken) return;

        const button = document.getElementById(
            "place-order-button"
        );

        const message = document.getElementById(
            "checkout-message"
        );

        const page = document.getElementById(
            "checkout-page"
        );

        if (!button || !message || !page) return;

        // Prevent duplicate orders and cart changes during checkout
        this.placingOrder = true;
        this.checkoutReady = false;

        page.querySelectorAll(
            ".checkout-item-action, #place-order-button"
        ).forEach(control => control.disabled = true);

        message.textContent = "Placing your order...";

        let order;

        try
        {
            const response = await axios.post(
                `${config.baseUrl}/orders`, {}
            );

            order = response.data;
        }
        catch (error)
        {
            const status = error.response?.status;

            const confirmedRejection =
                status >= 400 && status < 500;

            let errorMessage;

            if (status === 409)
            {
                errorMessage =
                    "Some products are no longer available in the requested quantity. Please review your bag.";
            }
            else if (confirmedRejection)
            {
                errorMessage =
                    "Unable to place your order. Please review your information.";
            }
            else
            {
                errorMessage =
                    "Order status could not be confirmed. Check your order history before trying again.";
            }

            this.placingOrder = false;

            if (page.isConnected &&
                token === userService.getCurrentUser().token)
            {
                this.checkoutLocked = !confirmedRejection;

                this.renderCheckout(page);

                document.getElementById(
                    "checkout-message"
                ).textContent = errorMessage;
            }

            return;
        }

        this.placingOrder = false;
        this.checkoutReady = false;

        if (token !== userService.getCurrentUser().token) return;

        // Clear the shopping cart after successful checkout
        cartService.resetCart();

        if (page.isConnected)
        {
            this.showReceipt(order);
        }
        else
        {
            templateBuilder.append("message", {
                message: "Your order has been placed successfully."
            }, "errors");
        }
    }

    // Retrieve the logged-in customer's order history
    async loadOrderHistory()
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        productService.cancelSearch();

        const token = userService.getCurrentUser().token;
        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="orders-page">
                <p>Loading your orders...</p>
            </section>
        `;

        const target = document.getElementById("orders-page");

        try
        {
            const [response, template] = await Promise.all([
                axios.get(`${config.baseUrl}/orders`),
                axios.get("templates/orders.html")
            ]);

            if (!target.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            // Display the most recent orders first
            const orders = response.data
                .sort((a, b) => b.orderId - a.orderId)
                .map(order => ({
                    orderId: order.orderId,

                    orderDate: this.formatDate(order.date),

                    returnDeadline: this.formatDate(
                        order.returnBy
                    ),

                    orderTotal: cartService.formatMoney(
                        order.total
                    )
                }));

            const data = {
                orders: orders,

                emptyMessage: orders.length === 0
                    ? "You haven't placed any orders yet."
                    : ""
            };

            target.innerHTML = Mustache.render(
                template.data, data
            );
        }
        catch (error)
        {
            if (target.isConnected)
            {
                target.textContent =
                    "Unable to load your order history.";
            }
        }
    }

    // Retrieve and display a receipt for a previous order
    async viewReceipt(orderId)
    {
        const token = userService.getCurrentUser().token;
        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="receipt-page">
                <p>Loading receipt...</p>
            </section>
        `;

        const target = document.getElementById("receipt-page");

        try
        {
            const [response, template] = await Promise.all([
                axios.get(`${config.baseUrl}/orders/${orderId}`),
                axios.get("templates/receipt.html")
            ]);

            if (!target.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            this.receiptTemplate = template.data;

            this.showReceipt(response.data);
        }
        catch (error)
        {
            if (target.isConnected)
            {
                target.textContent =
                    "Unable to load this receipt.";
            }
        }
    }

    // Format dates for the receipt
    formatDate(value)
    {
        if (!value) return "Not available";

        const date = new Date(
            value.length === 10
                ? `${value}T00:00:00`
                : value
        );

        return date.toLocaleDateString("en-US");
    }

    // Generate a receipt using the order returned by Spring Boot
    showReceipt(order)
    {
        const lines = (order.lineItems || []).map(item => ({
            name: item.product?.name ||
                `Product #${item.productId}`,

            quantity: item.quantity,

            salesPrice: cartService.formatMoney(
                item.salesPrice
            ),

            lineTotal: cartService.formatMoney(
                item.lineTotal
            )
        }));

        const data = {
            orderId: order.orderId,

            orderDate: this.formatDate(order.date),

            returnDeadline: this.formatDate(order.returnBy),

            address: order.address || "",
            city: order.city || "",
            state: order.state || "",
            zip: order.zip || "",

            lines: lines,

            shipping: cartService.formatMoney(
                order.shippingAmount || 0
            ),

            total: cartService.formatMoney(order.total)
        };

        const main = document.getElementById("main");

        try
        {
            const receipt = Mustache.render(
                this.receiptTemplate, data
            );

            main.innerHTML = `
                <section id="receipt-page">
                    ${receipt}
                </section>
            `;
        }
        catch (error)
        {
            main.textContent =
                `Order #${order.orderId} was placed successfully, but the receipt could not be displayed.`;
        }
    }
}

// Initialize the order service
document.addEventListener("DOMContentLoaded", () => {
    orderService = new OrderService();
});