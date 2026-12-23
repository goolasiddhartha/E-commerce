# ShopCloud — Cloud-Based E-Commerce Application with Automated DevOps Deployment

A full-stack MEAN (MongoDB, Express, Angular, Node.js) e-commerce application. This repository currently contains the
complete frontend and backend; the AWS infrastructure and CI/CD pipeline are the next phase of the project.

## Features

ShopCloud is an online electronics store (smartphones, laptops, tablets, audio, accessories). Visitors land on a public
landing page (3D hero, categories, how it works) with "Log in" and "Create account"; the store itself needs an account.
Every screen has a light and a dark theme, switched with the sun/moon icon in its top bar (the choice is remembered;
the first visit follows the operating system setting).
Logged-in users never see the landing page. There is one login for everyone, and the account's role decides which app
opens after it:

| Role | Lands on | What they get |
|---|---|---|
| Customer | `/shop` | The storefront, personalised: live order status, who is delivering it, "Buy again" (or a welcome for first-time buyers) |
| Admin | `/admin` | A separate admin console with its own sidebar, search and alerts (no store header or cart) |
| Delivery partner | `/delivery` | ShopCloud Delivery, a mobile-first run sheet: stops, cash to collect, call/navigate, mark delivered or log a failed attempt |

Opening another role's area sends the user back to their own app (route guards on the frontend, role checks on the API).

**Customers**
- Land in the shop after login; orders on the way show as a slim strip above the products. The menu has only customer
  pages (Shop, My orders, order-updates bell, wishlist, cart, account) and logging out returns to the landing page
- Order updates bell: placed, paid, shipped (with the delivery partner's name), missed delivery attempts, delivered
- Wishlist: heart any product, then "Move to cart" from the Wishlist page (prices and stock are live)
- Orders page: order cards with tabs (in progress / delivered / cancelled), search, Track, Cancel, Pay now,
  Buy it again, and Call for the delivery partner while it is out for delivery
- My account: orders on the way, saved address, wishlist and cart counts, help
- Browse products by category, search, filter by price/stock, sort and paginate
- Product pages with image gallery, stock status and customer reviews
- Checkout with shipping address, cash on delivery or a **simulated** card payment (no card data is collected)
- Order history, order tracking timeline, cancel before shipping
- Profile, password change and default shipping address

**Administrators**
- Dashboard: revenue, orders, 14-day sales chart, orders by status, top products, low-stock alerts
- Product management with image upload, featured/active flags
- Category management
- Order management with enforced status transitions (pending → processing → shipped → delivered, or cancelled)
- Shipping assigns a delivery partner automatically by the customer's city (or the admin picks one)
- Delivery fleet page: partners, zones, live load, parcels out for delivery and cash to collect
- User management: make anyone a customer, admin or delivery partner; delete accounts

**Delivery partners**
- Today's stops with address, items, phone (tap to call) and Google Maps navigation
- Cash-on-delivery amount per stop; delivery can only be confirmed after confirming the cash was collected
- Log a failed attempt with a reason; the customer sees it on their order and the parcel stays on the run sheet
- Completed deliveries and today's totals

**Engineering**
- JWT authentication, bcrypt password hashing, role-based authorization
- Request validation with Zod, Helmet security headers, rate-limited auth endpoints
- Atomic stock reservation on checkout with rollback; stock restored on cancellation
- Prices in Indian rupees (₹), calculated on the server: 18% GST, free shipping over ₹999 (₹49 otherwise)
- API integration tests (Node test runner + Supertest)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Angular 21 (standalone components, signals, zoneless), SCSS |
| Backend | Node.js 22, Express 5, Mongoose 9, Zod 4, JWT, Multer |
| Database | MongoDB 8 |
| Tests | `node:test` + Supertest |

## Project structure

```
ecommerce-devops/
├── backend/
│   ├── src/
│   │   ├── config/        env + database connection
│   │   ├── controllers/   auth, products, categories, cart, orders, admin
│   │   ├── middleware/    auth, validation, errors, uploads
│   │   ├── models/        User, Category, Product, Cart, Order
│   │   ├── routes/        REST API routes (/api/...)
│   │   ├── seed/          demo data: catalog.json, product photos (images/), customers, orders
│   │   ├── utils/
│   │   ├── validators.js  Zod request schemas
│   │   ├── app.js         Express app
│   │   └── server.js      entry point
│   ├── tests/             API integration tests
│   └── uploads/           uploaded images (git-ignored)
├── frontend/            (Dockerfile + nginx.conf: Angular served by Nginx, proxying /api)
│   └── src/app/
│       ├── core/          models, services, interceptor, guards
│       ├── layout/        header, footer
│       ├── shared/        product card, stars, pager, toasts
│       ├── pages/         storefront pages
│       ├── admin/         admin console (own shell, separate from the store)
│       └── delivery/      delivery partner app
├── deploy/              production docker-compose and the server deploy script
├── infra/terraform/     AWS infrastructure (VPC, EC2, ECR, SSM, IAM, CloudWatch)
├── .github/workflows/   CI (tests, builds) and CD (ECR + deploy to EC2)
└── docker-compose.yml   whole stack locally in containers
```

## Getting started

Prerequisites: **Node.js 22.12+**, **MongoDB** running locally on `mongodb://127.0.0.1:27017`.

```powershell
# 1. Backend
cd backend
npm install
Copy-Item .env.example .env     # then set JWT_SECRET to a long random string
npm run seed                    # 5 categories, 35 products with photos, 29 users, ~160 orders over 45 days
npm run dev                     # API on http://localhost:5000

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm start                       # app on http://localhost:4200
```

The Angular dev server proxies `/api` and `/uploads` to the backend (`frontend/proxy.conf.json`), so no CORS setup is
needed in development.

### Demo accounts (created by `npm run seed`)

The seed creates an admin, a customer (Jane) and three delivery partners (Ravi Kumar covers South India, including
Jane's city). Their emails and passwords come from the `SEED_*` variables in `backend/.env` (see `.env.example` for the
defaults); the other two partners use the delivery password too. Seeded users keep fixed ids, so re-running the seed
does not log anyone out.

## Running tests

```powershell
cd backend
npm test        # uses a separate database: shopcloud_test
```

## API overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| GET/PUT | `/api/auth/me` | User |
| GET | `/api/products`, `/api/products/:idOrSlug`, `/api/categories` | Public |
| POST/PUT/DELETE | `/api/products/:id`, `/api/categories/:id`, `/api/upload` | Admin |
| POST/DELETE | `/api/products/:id/reviews` | User |
| GET/POST/PUT/DELETE | `/api/cart`, `/api/cart/items/:productId`, `/api/cart/merge` | User |
| POST | `/api/orders`, `/api/orders/:id/pay`, `/api/orders/:id/cancel` | User |
| GET/POST/DELETE | `/api/wishlist`, `/api/wishlist/:productId` | User (own wishlist) |
| GET | `/api/orders/mine`, `/api/orders/:id` | User (own orders; a partner can open orders assigned to them) |
| GET/PUT | `/api/orders`, `/api/orders/:id/status` | Admin |
| GET/PUT/DELETE | `/api/admin/stats`, `/api/admin/users`, `/api/admin/delivery-partners` | Admin |
| GET | `/api/delivery/orders?scope=active\|done` | Delivery partner (own parcels) |
| POST | `/api/delivery/orders/:id/deliver`, `/api/delivery/orders/:id/attempt` | Delivery partner (own parcels) |
| GET | `/api/health` | Public (for load balancer health checks) |

## Docker and AWS deployment

Run everything in containers locally (MongoDB included), then open http://localhost:8080:

```bash
docker compose up --build -d
docker compose run --rm api node src/seed/seed.js
```

Production runs on AWS: an EC2 instance with Docker (Nginx + Angular, Node API), images in Amazon ECR, configuration
and secrets in SSM Parameter Store, logs in CloudWatch, and MongoDB Atlas as the database. Terraform creates the
infrastructure; GitHub Actions tests every push and deploys `main` (OIDC sign-in, no stored AWS keys). Step-by-step
setup, costs and teardown: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Still to do: HTTPS with a domain, product uploads on S3.

### Product catalog

Product names, descriptions, prices and photos come from the free [DummyJSON](https://dummyjson.com) demo API. They
were downloaded once into `backend/src/seed/` by `node tools/catalog/fetch-catalog.js`, so seeding works offline.
