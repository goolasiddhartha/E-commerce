# ShopCloud — Cloud-Based E-Commerce Application with Automated DevOps Deployment

A full-stack MEAN (MongoDB, Express, Angular, Node.js) e-commerce application. This repository currently contains the
complete frontend and backend; the AWS infrastructure and CI/CD pipeline are the next phase of the project.

## Features

ShopCloud is an online electronics store (smartphones, laptops, tablets, audio, accessories). The site opens on the
login page: every store page needs an account.

**Customers**
- Log in or sign up first, then land on a personal home page with your latest order's status and today's deals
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
- User management (roles, delete)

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
└── frontend/
    └── src/app/
        ├── core/          models, services, interceptor, guards
        ├── layout/        header, footer
        ├── shared/        product card, stars, pager, toasts
        ├── pages/         storefront pages
        └── admin/         admin panel pages
```

## Getting started

Prerequisites: **Node.js 22.12+**, **MongoDB** running locally on `mongodb://127.0.0.1:27017`.

```powershell
# 1. Backend
cd backend
npm install
Copy-Item .env.example .env     # then set JWT_SECRET to a long random string
npm run seed                    # 5 categories, 35 products with photos, 26 users, ~160 orders over 45 days
npm run dev                     # API on http://localhost:5000

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm start                       # app on http://localhost:4200
```

The Angular dev server proxies `/api` and `/uploads` to the backend (`frontend/proxy.conf.json`), so no CORS setup is
needed in development.

### Demo accounts (created by `npm run seed`)

The seed creates an admin and a customer account. Their emails and passwords come from the `SEED_*` variables in
`backend/.env` (see `.env.example` for the defaults).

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
| GET | `/api/orders/mine`, `/api/orders/:id` | User (own orders) |
| GET/PUT | `/api/orders`, `/api/orders/:id/status` | Admin |
| GET/PUT/DELETE | `/api/admin/stats`, `/api/admin/users` | Admin |
| GET | `/api/health` | Public (for load balancer health checks) |

## Roadmap (DevOps phase)

- Dockerfiles for backend and frontend + `docker-compose.yml`
- Terraform for AWS (VPC, EC2, ECR, S3 + CloudFront, IAM)
- GitHub Actions CI/CD: lint, test, image scan, push to ECR, deploy
- Move uploads to S3, MongoDB to Atlas, monitoring with CloudWatch

### Product catalog

Product names, descriptions, prices and photos come from the free [DummyJSON](https://dummyjson.com) demo API. They
were downloaded once into `backend/src/seed/` by `node tools/catalog/fetch-catalog.js`, so seeding works offline.
