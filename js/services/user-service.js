
let userService;

class UserService {
    currentUser = {};

    constructor()
    {
        this.loadUser();
    }

    getHeader()
    {
        if(this.currentUser.token) {
            return {
                    'Authorization': `Bearer ${this.currentUser.token}`
            };
        }

        return {};
    }

    saveUser(user)
    {
        this.currentUser = {
            token: user.token,
            userId: user.user.id,
            username: user.user.username,
            role: user.user.authorities[0].name
        }
        localStorage.setItem('user', JSON.stringify(this.currentUser));
    }

    loadUser()
    {
        const user = localStorage.getItem('user');
        if(user)
        {
            this.currentUser = JSON.parse(user);
            axios.defaults.headers.common = {'Authorization': `Bearer ${this.currentUser.token}`}
        }
    }

    getHeaders()
    {
        const headers = {
            'Content-Type': 'application/json'
        }

        if(this.currentUser.token)
        {
            headers.Authorization = `Bearer ${this.currentUser.token}`;
        }

        return headers;
    }

    getUserName()
    {
        return this.isLoggedIn() ? this.currentUser.username : '';
    }

    isLoggedIn()
    {
        return this.currentUser.token !== undefined;
    }
    isAdmin()
    {
        return this.isLoggedIn() &&
            this.currentUser.role === "ROLE_ADMIN";
    }

    getCurrentUser()
    {
        return this.currentUser;
    }

    setHeaderLogin()
    {
        document.body.classList.toggle("admin-mode", this.isAdmin());
        const user = {
            username: this.getUserName(),
            loggedin: this.isLoggedIn(),
            loggedout: !this.isLoggedIn(),
            adminVisibility: this.isAdmin() ? "" : "d-none"
        };

        templateBuilder.build('header', user, 'header-user');
    }

    // Send the customer's registration information to the backend
    register(username, password, confirm)
    {
        const url = `${config.baseUrl}/register`;

        const newUser = {
            username: username,
            password: password,
            confirmPassword: confirm,
            role: "USER"
        };

        return axios.post(url, newUser);
    }

    login (username, password)
    {
        const url = `${config.baseUrl}/login`;
        const login = {
            username: username,
            password: password
        };

        axios.post(url, login)
            .then(response => {
                this.saveUser(response.data)
                this.setHeaderLogin();


                axios.defaults.headers.common = {'Authorization': `Bearer ${this.currentUser.token}`}
                productService.enableButtons();
                cartService.loadCart();
            })
            .catch(error => {
                const data = {
                    error: "Login failed."
                };

                templateBuilder.append("error", data, "errors")
            })
    }

    logout()
    {
        localStorage.removeItem("user");

        delete axios.defaults.headers.common.Authorization;

        this.currentUser = {};

        cartService.resetCart();

        this.setHeaderLogin();

        productService.enableButtons();

        loadHome();

        if (typeof shoppingAssistant !== "undefined" && shoppingAssistant)
        {
            try
            {
                shoppingAssistant.reset();
            }
            catch (error)
            {
                console.error("Unable to reset assistant.");
            }
        }
    }

}

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
