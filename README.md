<p align="center">
  <img src="images/easyshop-brand-logo.png" alt="EasyShop" width="280">
</p>

<h1 align="center">EasyShop</h1>

<p align="center">
  <strong>Everyday, elevated.</strong>
</p>

<p align="center">
  A modern, full-stack e-commerce experience that combines personalized
  shopping, intelligent product discovery, and inventory management.
</p>

<p align="center">
  <a href="https://github.com/mahletroyale/EasyShop-API">Backend Repository</a>
</p>

![EasyShop storefront artwork](images/easyshop-hero.png)

## Overview

EasyShop is a full-stack e-commerce application developed as part of my
Java capstone project. Built on an existing course starter, I extended
the application into a customized shopping experience with an original
visual identity, advanced customer features, administrative tools, and
an AI-powered shopping assistant.

My goal was to build an application that demonstrates not only technical
functionality, but also thoughtful user experience and practical
business logic.

## Features

### Customer Experience

- Responsive storefront with custom branding and product imagery
- Product search, filtering, and sorting
- Customer registration and authentication
- Shopping cart management
- Checkout and order confirmation
- Order history and digital receipts
- Return requests and status tracking
- Back-in-stock notifications
- Return approval and rejection notifications
- Personalized complementary product recommendations
- AI-powered shopping assistant

### Administrator Experience

- Inventory dashboard
- In-stock, out-of-stock, and low-stock indicators
- Product inventory management
- Return request review
- Automatic simulated refund recording upon approval

### Intelligent Shopping

The shopping assistant uses actual catalog information to help customers
discover products, explore their options, and ask questions about prices,
availability, and store policies.

Product recommendations combine purchase associations with relevant
product suggestions to improve the shopping experience.

## Technologies

| Technology | Purpose |
|---|---|
| HTML | Page structure and reusable templates |
| CSS | Custom design and responsive layouts |
| JavaScript | Application logic and interactions |
| Bootstrap | Responsive components |
| Mustache | Dynamic HTML rendering |
| Axios | REST API communication |
| Git & GitHub | Version control |

## Project Structure

```text
EasyShop-Web/
├── css/
│   ├── main.css
│   └── storefront.css
├── images/
│   └── products/
├── js/
│   ├── services/
│   ├── application.js
│   ├── brand-intro.js
│   ├── hero-slogan.js
│   └── config.js
├── templates/
└── index.html
```

## Running the Application

### Prerequisites

- Java and the EasyShop backend application
- MySQL
- Python 3 or a local web server
- Ollama, for AI-generated shopping assistance

### 1. Clone the frontend repository

```bash
git clone https://github.com/mahletroyale/EasyShop-Web.git
cd EasyShop-Web
```

### 2. Start the backend

Follow the setup instructions in the
[EasyShop API repository](https://github.com/mahletroyale/EasyShop-API).

The backend runs at:

```text
http://localhost:8080
```

### 3. Start the frontend

From the frontend project directory, run:

```bash
python3 -m http.server 8000
```

Open:

```text
http://localhost:8000
```

Alternatively, open the project in IntelliJ IDEA and launch `index.html`
using its built-in browser preview.

## What I Learned

Through this project, I strengthened my understanding of:

- Connecting a JavaScript frontend to a Java REST API
- Building reusable frontend components
- Managing authenticated user sessions
- Designing responsive and intuitive interfaces
- Troubleshooting frontend and backend integration
- Translating business requirements into working software
- Incorporating AI and recommendation functionality into an application

## Project Status

The backend passed 47 automated tests with zero failures or errors.

EasyShop is an educational demonstration. Payments, shipping, and
refunds are simulated. Product imagery is illustrative, and the
application is intended for local development rather than production use.

## Author

**Mahlet Ayele**

[GitHub Profile](https://github.com/mahletroyale)
