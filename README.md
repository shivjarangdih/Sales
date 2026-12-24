# Aditya Decor — Modern Stack (React + Vite + TypeScript + Tailwind CSS + MySQL)

Full-stack e-commerce storefront and Admin/Vendor management console for **Home, Mall & Office Decoration Containers**.

## Tech Stack

- **Frontend (`/frontend`)**: React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons
- **Backend (`/backend`)**: Node.js, Express 5, TypeScript, Prisma ORM, **MySQL 8+**, Zod validation, `bcryptjs` password hashing, JWT authentication, Helmet & CORS
- **Database Schema**: Normalized 12-table relational MySQL schema (`backend/prisma/schema.prisma`) plus standalone phpMyAdmin/cPanel import DDL (`backend/prisma/sql/schema.sql`)

## Quick Start (Local Development)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure MySQL environment
Copy `.env.example` to `backend/.env` and set your MySQL connection string:
```env
DATABASE_URL="mysql://root:password@127.0.0.1:3306/aditya_decor_sales"
JWT_SECRET="your-long-random-secret"
PORT=4000
FRONTEND_URL="http://localhost:5173"
```

### 3. Push schema & seed MySQL database
```bash
npm run db:generate
npm run db:push
npm run db:seed
```
*(Prefer phpMyAdmin/cPanel? Import `backend/prisma/sql/schema.sql` directly into MySQL.)*

### 4. Start backend & frontend
```bash
# Terminal 1 — REST API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — React + Vite UI (http://localhost:5173)
npm run dev:frontend
```

## Deploying to Production

### Frontend → Cloudflare Pages
When merging `modern-app` into `main`, update your Cloudflare Pages build settings:
- **Framework preset:** `Vite`
- **Root directory:** `frontend` *(or leave root and set Build command to `npm --prefix frontend run build`)*
- **Build command:** `npm run build`
- **Build output directory:** `dist` *(or `frontend/dist` if building from repo root)*
- **Environment variable:** `VITE_API_URL` = your deployed backend URL (e.g. `https://aditya-decor-api.up.railway.app`)

> If `VITE_API_URL` is not set yet, the frontend automatically runs in **Preview Mode** using sample data so the Cloudflare Pages preview deploys and renders cleanly right away.

### Backend + MySQL → Railway / Render / VPS / Docker
Deploy `/backend` with `backend/Dockerfile`, attach a managed **MySQL 8** database (Railway MySQL, Aiven, TiDB Cloud, PlanetScale, or VPS MySQL), set `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_URL`, then run `npm run db:seed` once.

## Demo Login Accounts (seeded)

| Role | Email | Password | Portal URL |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@adityadecor.in` | `admin123` | `/admin` *(private — hidden from public navbar)* |
| **Website Designer** | `designer@adityadecor.in` | `designer123` | `/designer` *(edit all page text, images, menus, themes)* |
| **Vendor** | `vendor@adityadecor.in` | `vendor123` | `/vendor` *(or Vendor Login button on storefront)* |
| **Customer** | `priya@example.com` | `user123` | `/` *(Login / Sign Up on storefront)* |

*(Security: passwords are stored as `bcryptjs` hashes in MySQL; order totals, discounts, coupons, taxes, and stock decrements execute server-side inside a Prisma `$transaction`; Vendor endpoints are scoped strictly to the authenticated vendor's products, orders, and POs.)*
