let productService;

// Organize the existing catalog into smaller, easier-to-shop departments.
// The IDs belong to our current catalog; the original API categories stay the same.
const catalogDepartments = {
    electronics: {
        categoryId: 1,
        types: {
            "Phones & tablets": [1, 6],
            "Computers & accessories": [2, 12, 14, 15, 16, 18, 20],
            "Audio": [3, 8, 10],
            "TV & gaming": [4, 7, 17],
            "Cameras & drones": [5, 11],
            "Smart devices & wearables": [9, 13, 19]
        }
    },
    mensClothing: {
        categoryId: 2,
        types: {
            "Shirts & tops": [21, 27, 28, 40],
            "Pants & shorts": [22, 26, 39],
            "Outerwear": [24, 29, 36],
            "Formalwear": [23, 25],
            "Swimwear": [35]
        }
    },
    womensClothing: {
        categoryId: 2,
        types: {
            "Dresses & gowns": [41, 57],
            "Tops & sweaters": [43, 44, 48],
            "Jeans, skirts & shorts": [42, 45, 46],
            "Jumpsuits": [47],
            "Outerwear": [49, 55],
            "Activewear": [50],
            "Swimwear": [51]
        }
    },
    shoes: {
        categoryId: 2,
        types: {
            "Men's shoes": [30, 31],
            "Women's shoes": [52]
        }
    },
    accessories: {
        categoryId: 2,
        types: {
            "Watches": [32],
            "Belts & ties": [33, 38],
            "Hats": [37, 53],
            "Socks": [34, 54],
            "Scarves": [56]
        }
    },
    homeKitchen: {
        categoryId: 3,
        types: {
            "Kitchen appliances": [59, 61, 62, 63, 64, 65, 66, 67, 76, 77],
            "Cookware & bakeware": [58, 71, 75, 81],
            "Dining & glassware": [70, 74, 78, 82],
            "Kitchen tools": [60, 69, 72, 80, 84, 85, 86, 87],
            "Storage & organization": [68, 73, 79, 83]
        }
    },
    other: {
        categoryId: undefined,
        types: {}
    }
};

class ProductService
{
    photos = [];
    photoListLoaded = false;
    searchVersion = 0;

    filter = this.createFilters();

    createFilters()
    {
        return {
            cat: undefined,
            minPrice: undefined,
            maxPrice: undefined,
            subCategory: undefined,
            department: "",
            productType: "",
            searchText: "",
            availability: "",
            sort: "default",

            // Send the original category, price and color filters to Spring Boot.
            queryString: () => {
                const params = new URLSearchParams();

                if (this.filter.cat) params.set("cat", this.filter.cat);
                if (this.filter.minPrice !== undefined) params.set("minPrice", this.filter.minPrice);
                if (this.filter.maxPrice !== undefined) params.set("maxPrice", this.filter.maxPrice);
                if (this.filter.subCategory) params.set("subCategory", this.filter.subCategory);

                const query = params.toString();
                return query ? `?${query}` : "";
            }
        };
    }

    constructor()
    {
        // Wait for the list of available images before showing the products.
        this.photoLoad = axios.get("./images/products/photos.json")
            .then(response => {
                this.photos = Array.isArray(response.data) ? response.data : [];
                this.photoListLoaded = Array.isArray(response.data);
            })
            .catch(() => {
                // If the manifest is unavailable, still try the original image URL.
                this.photoListLoaded = false;
            });
    }

    hasPhoto(photo)
    {
        return this.photos.includes(photo);
    }

    resetFilters()
    {
        this.cancelSearch();
        this.filter = this.createFilters();
    }

    cancelSearch()
    {
        // Prevent an earlier request from replacing the results of a newer one.
        this.searchVersion++;
    }

    addCategoryFilter(cat)
    {
        if (cat == 0 || cat == "") this.clearCategoryFilter();
        else this.filter.cat = cat;
    }

    addMinPriceFilter(price)
    {
        if (price == 0 || price == "") this.clearMinPriceFilter();
        else this.filter.minPrice = price;
    }

    addMaxPriceFilter(price)
    {
        // A maximum of zero is a real price filter, not the same as no limit.
        if (price === "" || price === undefined) this.clearMaxPriceFilter();
        else this.filter.maxPrice = price;
    }

    addSubcategoryFilter(subCategory)
    {
        if (subCategory == "") this.clearSubcategoryFilter();
        else this.filter.subCategory = subCategory;
    }

    clearCategoryFilter()
    {
        this.filter.cat = undefined;
    }

    clearMinPriceFilter()
    {
        this.filter.minPrice = undefined;
    }

    clearMaxPriceFilter()
    {
        this.filter.maxPrice = undefined;
    }

    clearSubcategoryFilter()
    {
        this.filter.subCategory = undefined;
    }

    addDepartmentFilter(department)
    {
        // A new department resets the product type to avoid incompatible filters.
        this.filter.department = catalogDepartments[department] ? department : "";
        this.filter.productType = "";

        const definition = catalogDepartments[this.filter.department];
        this.filter.cat = definition ? definition.categoryId : undefined;
    }

    getProductTypes()
    {
        const definition = catalogDepartments[this.filter.department];
        return definition ? Object.keys(definition.types) : [];
    }

    classifyProduct(product)
    {
        const productId = Number(product.productId);
        const categoryId = Number(product.categoryId);

        // Match products to their more detailed storefront department and type.
        for (const [department, definition] of Object.entries(catalogDepartments))
        {
            if (definition.categoryId !== categoryId) continue;

            for (const [type, ids] of Object.entries(definition.types))
            {
                if (ids.includes(productId)) return { department, type };
            }
        }

        // New products without an assigned type are still visible in the store.
        if (categoryId === 1) return { department: "electronics", type: "Other" };
        if (categoryId === 3) return { department: "homeKitchen", type: "Other" };

        return { department: "other", type: "Other" };
    }

    applyStorefrontFilters(products)
    {
        const filter = this.filter;
        const words = filter.searchText.toLowerCase().trim().split(/\s+/).filter(Boolean);

        // The additional filters narrow the products returned by the API.
        const results = products.filter(product => {
            const classification = this.classifyProduct(product);

            if (filter.department && classification.department !== filter.department) return false;
            if (filter.productType && classification.type !== filter.productType) return false;
            if (filter.availability === "in" &&
                Number(product.stock) <= 0) return false;

            if (filter.availability === "out" &&
                Number(product.stock) > 0) return false;

            const searchable = [
                product.name,
                product.description,
                product.subCategory,
                classification.type
            ].filter(Boolean).join(" ").toLowerCase();

            return words.every(word => searchable.includes(word));
        });

        // Keep the server's original order unless the customer chooses a sort.
        if (filter.sort === "price-low")
            results.sort((a, b) => Number(a.price) - Number(b.price));
        else if (filter.sort === "price-high")
            results.sort((a, b) => Number(b.price) - Number(a.price));
        else if (filter.sort === "name-az")
            results.sort((a, b) => a.name.localeCompare(b.name));
        else if (filter.sort === "name-za")
            results.sort((a, b) => b.name.localeCompare(a.name));
        else if (filter.sort === "featured")
            results.sort((a, b) => Number(b.featured) - Number(a.featured));

        return results;
    }

    async search()
    {
        const target = document.getElementById("content");
        const resultCount = document.getElementById("catalog-result-count");

        // The cart and profile pages also use the main content area.
        if (!target || !resultCount) return;

        const version = ++this.searchVersion;
        const url = `${config.baseUrl}/products${this.filter.queryString()}`;
        resultCount.textContent = "Loading products...";

        try
        {
            // Load the products and the existing Mustache product template together.
            const [response, template] = await Promise.all([
                axios.get(url),
                axios.get("templates/product.html"),
                this.photoLoad
            ]);

            if (version !== this.searchVersion || target !== document.getElementById("content")) return;

            const products = this.applyStorefrontFilters(response.data).map(product => {

                // Check whether the product is available for purchase
                const inStock = Number(product.stock) > 0;

                return {
                    ...product,

                    imageUrl: !product.imageUrl ||
                    (this.photoListLoaded && !this.hasPhoto(product.imageUrl))
                        ? "no-image.jpg"
                        : product.imageUrl,

                    priceDisplay: Number(product.price).toFixed(2),

                    stockLabel: inStock ? "In stock" : "Out of stock",

                    stockClass: inStock ? "in-stock" : "out-of-stock",

                    inStock: inStock,

                    cartLabel: inStock ? "Add to Cart" : "Notify Me",

                    cartButtonClass: inStock ? "btn-success" : "btn-outline-secondary",

                    cartDisabled: ""
                };
            });

            resultCount.textContent = `${products.length} ${products.length === 1 ? "product" : "products"}`;

            if (products.length === 0)
            {
                target.innerHTML = '<div class="p-4" style="grid-column: 1 / -1"><h4>No matching products</h4><p>Try another search or clear some filters.</p></div>';
                return;
            }

            // Render only if this is still the current catalog request.
            target.innerHTML = Mustache.render(template.data, { products });
            this.enableButtons();
        }
        catch (error)
        {
            if (version !== this.searchVersion || target !== document.getElementById("content")) return;

            resultCount.textContent = "Unable to load products.";
            target.innerHTML = '<div class="p-4" style="grid-column: 1 / -1">Please make sure the EasyShop API is running, then try again.</div>';
            templateBuilder.append("error", { error: "Searching products failed." }, "errors");
        }
    }

    enableButtons()
    {
        const buttons = [...document.querySelectorAll(".add-button")];

        if (userService.isLoggedIn())
        {
            buttons.forEach(button => button.classList.remove("invisible"));
        }
        else
        {
            buttons.forEach(button => button.classList.add("invisible"));
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    productService = new ProductService();
});
