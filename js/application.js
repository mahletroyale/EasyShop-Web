let productSearchTimer;

function showLoginForm()
{
    templateBuilder.build('login-form', {}, 'login');
}
// Display the customer registration form
function showRegisterForm()
{
    templateBuilder.build("register-form", {}, "login");
}

// Validate the customer's information and create their account
async function registerAccount(event)
{
    event.preventDefault();

    const username = document.getElementById("register-username").value.trim();
    const password = document.getElementById("register-password").value;
    const confirm = document.getElementById("confirm-password").value;

    const message = document.getElementById("register-message");
    const button = document.getElementById("register-button");

    message.className = "text-danger";

    // Make sure the username is not empty
    if (username.length < 3)
    {
        message.textContent = "Please enter a username with at least 3 characters.";
        return;
    }

    // Make sure the password meets the minimum length
    if (password.length < 12)
    {
        message.textContent = "Your password must have at least 12 characters.";
        return;
    }

    // Make sure both passwords match
    if (password !== confirm)
    {
        message.textContent = "Your passwords do not match.";
        return;
    }

    button.disabled = true;
    message.textContent = "Creating your account...";

    try
    {
        await userService.register(username, password, confirm);

        message.className = "text-success";
        message.textContent = "Your account has been created! You can now sign in.";

        event.target.reset();
    }
    catch (error)
    {
        message.textContent = "Unable to create your account. Please try a different username or try again.";
        button.disabled = false;
    }
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

function login()
{
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    userService.login(username, password);
    hideModalForm();
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail', imageDetail, 'login');
}

function loadHome()
{
    // Start with a fresh catalog whenever the customer returns to the home page.
    clearTimeout(productSearchTimer);
    productService.resetFilters();

    // Wait until the home template has been rendered before searching.
    templateBuilder.build('home', {}, 'main', () => productService.search());
}

function editProfile()
{
    clearTimeout(productSearchTimer);
    productService.cancelSearch();
    profileService.loadProfile();
}

function saveProfile()
{
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}
// Add available products or subscribe to out-of-stock products
async function handleProductAction(productId, inStock)
{
    if (!userService.isLoggedIn())
    {
        showLoginForm();
        return;
    }

    if (inStock)
    {
        const catalog = document.getElementById("content");

        const added = await cartService.addToCart(productId);

        // Show recommendations only after a successful cart addition
        if (added && catalog?.isConnected)
        {
            recommendationService.showRecommendations(productId);
        }
    }
    else
    {
        stockAlertService.subscribe(productId);
    }
}
function showCart()
{
    clearTimeout(productSearchTimer);
    productService.cancelSearch();
    cartService.loadCartPage();
}

function clearCart()
{
    cartService.clearCart();
    cartService.loadCartPage();
}

function refreshProducts()
{
    clearTimeout(productSearchTimer);
    productService.search();
}

function setCategory(control)
{
    productService.addCategoryFilter(control.value);
    refreshProducts();
}

function setDepartment(control)
{
    productService.addDepartmentFilter(control.value);
    loadProductTypes();
    refreshProducts();
}

function loadProductTypes()
{
    const select = document.getElementById("product-type-select");
    const types = productService.getProductTypes();

    // Only display the product types related to the selected department.
    select.replaceChildren(new Option("All product types", ""));

    types.forEach(type => {
        select.appendChild(new Option(type, type));
    });

    select.disabled = types.length === 0;
}

function setProductType(control)
{
    productService.filter.productType = control.value;
    refreshProducts();
}

function setProductSearch(control)
{
    productService.filter.searchText = control.value;

    // Wait briefly after the customer types to avoid unnecessary API requests.
    clearTimeout(productSearchTimer);
    productService.cancelSearch();
    productSearchTimer = setTimeout(() => productService.search(), 250);
}

function setSubcategory(control)
{
    productService.addSubcategoryFilter(control.value);
    refreshProducts();
}

function updatePriceFilters()
{
    const min = document.getElementById("min-price");
    const max = document.getElementById("max-price");

    document.getElementById("min-price-display").textContent = min.value;
    document.getElementById("max-price-display").textContent =
        Number(max.value) === Number(max.max) ? max.value + "+" : max.value;

    productService.addMinPriceFilter(min.value);
    productService.addMaxPriceFilter(Number(max.value) === Number(max.max) ? "" : max.value);
}

function setMinPrice(control)
{
    const max = document.getElementById("max-price");

    // Keep the minimum and maximum price range valid.
    if (Number(control.value) > Number(max.value)) max.value = control.value;

    updatePriceFilters();
    refreshProducts();
}

function setMaxPrice(control)
{
    const min = document.getElementById("min-price");

    if (Number(control.value) < Number(min.value)) min.value = control.value;

    updatePriceFilters();
    refreshProducts();
}

function setAvailabilityFilter(control)
{
    productService.filter.availability = control.value;
    refreshProducts();
}

function setProductSort(control)
{
    productService.filter.sort = control.value;
    refreshProducts();
}

function resetCatalogFilters()
{
    // Reset both the displayed controls and the filter values used by our search.
    productService.resetFilters();

    document.getElementById("product-search").value = "";
    document.getElementById("department-select").value = "";
    document.getElementById("subcategory-select").value = "";
    document.getElementById("min-price").value = "0";
    document.getElementById("max-price").value = "1500";
    document.getElementById("availability-select").value = "";
    document.getElementById("sort-select").value = "default";

    loadProductTypes();
    updatePriceFilters();
    refreshProducts();
}

function closeError(control)
{
    setTimeout(() => {
        control.click();
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
    loadHome();
});

document.addEventListener("DOMContentLoaded", () => {
    const main = document.getElementById("main");

    // Return to the top whenever a new page loads
    const pageObserver = new MutationObserver(() => {
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: "instant"
        });
    });

    pageObserver.observe(main, { childList: true });
});
