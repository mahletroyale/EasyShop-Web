let recommendationService;

class RecommendationService {

    requestVersion = 0;

    // Retrieve complementary products for the selected item
    async showRecommendations(productId)
    {
        if (!userService.isLoggedIn()) return;

        const token = userService.getCurrentUser().token;

        const catalog = document.getElementById("content");

        const target = document.getElementById("recommendations");

        if (!target) return;

        const version = ++this.requestVersion;

        target.innerHTML = "";

        try
        {
            const [response, template] = await Promise.all([

                axios.get(
                    `${config.baseUrl}/recommendations/${productId}`
                ),

                axios.get("templates/recommendations.html")

            ]);

            // Prevent outdated recommendations from appearing
            if (version !== this.requestVersion ||
                !catalog?.isConnected ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            // Display only recommendations that are available
            const products = response.data
                .filter(product => Number(product.stock) > 0)
                .map(product => ({

                    productId: product.productId,

                    name: product.name,

                    priceDisplay: cartService.formatMoney(
                        product.price
                    ),

                    imageUrl: encodeURIComponent(
                        product.imageUrl || "no-image.jpg"
                    )

                }));

            // Hide the recommendation heading when there are no matches
            const data = {

                products: products,

                recommendationHeadingHidden: products.length === 0
                    ? "hidden"
                    : ""

            };

            // Display the recommendation panel
            target.innerHTML = Mustache.render(template.data, data);
        }
        catch (error)
        {
            console.error(
                "Unable to load product recommendations:",
                error.message || String(error)
            );
        }
    }

    // Allow customers to add a recommended product to their shopping bag
    async addRecommended(productId, button)
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        button.disabled = true;

        try
        {
            const added = await cartService.addToCart(productId);

            if (added)
            {
                button.textContent = "✓ Added";
            }
            else
            {
                button.disabled = false;
            }
        }
        catch (error)
        {
            button.disabled = false;

            console.error("Unable to add recommended product.");
        }
    }

    // Close the recommendation panel
    close()
    {
        this.requestVersion++;

        const target = document.getElementById("recommendations");

        if (target)
        {
            target.innerHTML = "";
        }
    }

}

// Initialize the recommendation service
document.addEventListener("DOMContentLoaded", () => {

    recommendationService = new RecommendationService();

    // Close recommendations when the customer navigates elsewhere
    const header = document.getElementById("header-user");

    if (header)
    {
        header.addEventListener("click", () => {

            recommendationService.close();

        });
    }

});