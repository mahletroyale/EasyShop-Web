let cartService;

class ShoppingCartService {

    cart = {
        items: [],
        total: 0
    };

    busy = false;
    cartVersion = 0;
    cartTemplate = "";

    // Format all prices as US currency
    formatMoney(amount)
    {
        return Number(amount).toLocaleString("en-US", {
            style: "currency",
            currency: "USD"
        });
    }

    // Store the shopping cart returned by the backend
    setCart(data)
    {
        this.cart = {
            items: Object.values(data.items || {}),
            total: Number(data.total || 0)
        };

        this.updateCartDisplay();
    }

    // Retrieve the customer's existing shopping cart
    async loadCart()
    {
        if (!userService.isLoggedIn()) return;

        const token = userService.getCurrentUser().token;
        const version = this.cartVersion;

        try
        {
            const response = await axios.get(`${config.baseUrl}/cart`);

            // Prevent an outdated request from replacing a newer cart
            if (version === this.cartVersion &&
                !this.busy &&
                token === userService.getCurrentUser().token)
            {
                this.setCart(response.data);
                this.renderCart();
            }
        }
        catch (error)
        {
            templateBuilder.append("error", {
                error: "Unable to load your shopping bag."
            }, "errors");
        }
    }

    // Add a product to the customer's shopping cart
    async addToCart(productId)
    {
        return this.changeCart(
            () => axios.post(
                `${config.baseUrl}/cart/products/${productId}`, {}
            ),
            "Unable to add this product to your bag."
        );
    }

    // Update the quantity or remove a product when its quantity is zero
    async updateQuantity(productId, quantity)
    {
        return this.changeCart(
            () => axios.put(
                `${config.baseUrl}/cart/products/${productId}`,
                { quantity: quantity }
            ),
            "Unable to update the product quantity."
        );
    }

    // Remove all products from the customer's shopping cart
    async clearCart()
    {
        if (!confirm("Remove all products from your shopping bag?"))
        {
            return;
        }

        return this.changeCart(
            () => axios.delete(`${config.baseUrl}/cart`),
            "Unable to clear your shopping bag."
        );
    }

    // Process shopping cart changes and prevent overlapping requests
    async changeCart(request, errorMessage)
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return false;
        }

        if (this.busy) return false;

        this.busy = true;

        const version = ++this.cartVersion;
        const token = userService.getCurrentUser().token;

        try
        {
            const response = await request();

            // Make sure the response belongs to the current customer
            if (version !== this.cartVersion ||
                token !== userService.getCurrentUser().token)
            {
                return false;
            }

            this.setCart(response.data);

            return true;
        }
        catch (error)
        {
            if (token === userService.getCurrentUser().token)
            {
                const message = error.response?.status === 409
                    ? "There is not enough stock available."
                    : errorMessage;

                templateBuilder.append("error", {
                    error: message
                }, "errors");
            }

            return false;
        }
        finally
        {
            if (version === this.cartVersion)
            {
                this.busy = false;
                this.renderCart();
            }
        }
    }

    // Open the shopping bag and load the latest information
    async loadCartPage()
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        const main = document.getElementById("main");

        main.innerHTML = `
            <section id="cart-page" class="cart-page">
                <p>Loading your shopping bag...</p>
            </section>
        `;

        const target = document.getElementById("cart-page");

        const token = userService.getCurrentUser().token;
        const version = this.cartVersion;
        const wasBusy = this.busy;

        try
        {
            const [template, response] = await Promise.all([
                axios.get("templates/cart.html"),
                axios.get(`${config.baseUrl}/cart`)
            ]);

            if (!target.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            this.cartTemplate = template.data;

            if (version === this.cartVersion &&
                !this.busy && !wasBusy)
            {
                this.setCart(response.data);
            }

            this.renderCart();
        }
        catch (error)
        {
            if (target.isConnected)
            {
                target.textContent = "Unable to load your shopping bag.";
            }
        }
    }

    // Prepare product information for the shopping cart template
    renderCart()
    {
        const target = document.getElementById("cart-page");

        if (!target || !this.cartTemplate) return;

        const items = this.cart.items.map(item => {

            const product = item.product;
            const quantity = Number(item.quantity);
            const stock = Number(product.stock);

            return {
                productId: product.productId,

                name: product.name,

                imageUrl: encodeURIComponent(
                    product.imageUrl || "no-image.jpg"
                ),

                unitPrice: this.formatMoney(product.price),

                lineTotal: this.formatMoney(item.lineTotal),

                quantity: quantity,

                increaseQuantity: quantity + 1,

                decreaseQuantity: quantity - 1,

                increaseDisabled: this.busy || quantity >= stock
                    ? "disabled" : "",

                decreaseDisabled: this.busy || quantity <= 1
                    ? "disabled" : "",

                removeDisabled: this.busy ? "disabled" : ""
            };

        });

        const itemCount = items.reduce(
            (total, item) => total + item.quantity, 0
        );

        const data = {
            items: items,

            itemCount: itemCount,

            subtotal: this.formatMoney(this.cart.total),

            emptyMessage: items.length === 0
                ? "Your shopping bag is empty."
                : "",

            clearDisabled: items.length === 0 || this.busy
                ? "disabled"
                : ""
        };

        target.innerHTML = Mustache.render(this.cartTemplate, data);
    }

    // Update the number displayed in the navigation bar
    updateCartDisplay()
    {
        const cartControl = document.getElementById("cart-items");

        if (cartControl)
        {
            const itemCount = this.cart.items.reduce(
                (total, item) => total + Number(item.quantity), 0
            );

            cartControl.textContent = itemCount;
        }
    }

    // Clear the locally stored cart when the customer signs out
    resetCart()
    {
        this.cartVersion++;
        this.busy = false;

        this.cart = {
            items: [],
            total: 0
        };

        this.updateCartDisplay();
    }
}

// Initialize the shopping cart when the website loads
document.addEventListener("DOMContentLoaded", () => {

    cartService = new ShoppingCartService();

    if (userService.isLoggedIn())
    {
        cartService.loadCart();
    }

});