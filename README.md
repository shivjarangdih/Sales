# ModuCraft Studio — Decoration Container Storefront & Admin Console

A complete, responsive web application for selling **Home, Mall, and Office Decoration Containers**, with both a luxury customer storefront (`index.html`) and a full-featured Admin & Vendor Management Console (`admin.html`).

Zero build step required — works directly on **GitHub Pages** or any static web host.

## Pages

- **`index.html`** — Customer Storefront
  - Luxury architectural hero & editable branding/announcement banner
  - Category showcase for **Home Decor**, **Mall & Retail**, **Office Spaces**, and **Decor Add-ons**
  - Search, category tabs, size filter, sort options, wishlist, and currency switcher (`INR`, `USD`, `EUR`, `GBP`)
  - Interactive Product Customizer modal (exterior color finishes, optional upgrades like Solar Roof, AC, Smart Glass, Decking, live price recalculation, client reviews)
  - Slide-over Cart drawer with free-shipping progress bar, live coupon validation (`WELCOME10`, `MALLPRO15`, `OFFICE50K`), GST/tax & shipping calculation
  - Checkout flow with stock deduction & order confirmation
  - Live Order Tracking modal (`ORD-2026-4081` .. `ORD-2026-4085`)
  - Custom Container Quote inquiry form & Customer Account modal

- **`admin.html`** — Admin & Vendor Management Console
  - **Dashboard Overview**: Revenue KPIs, monthly sales chart, category inventory mix donut chart, recent orders, low-stock alerts, audit log
  - **Products Manager**: Full CRUD (add/edit/duplicate/delete), vendor assignment, color finishes, add-ons, preset images or custom local upload/URL, CSV export
  - **Pricing & Margins**: Spreadsheet-style inline price/MRP/cost editor with live profit margin %, plus Bulk Price Adjuster (% or flat by category/vendor)
  - **Discounts & Coupons**: Global storewide sale slider, per-category sale percentages, full coupon CRUD with scope, min order, max cap, usage cap & expiry
  - **Inventory & Stock**: Low-stock alerts, instant `+1 / -1 / +5` stock updates
  - **Categories Manager**: Add/edit/hide/delete categories and per-category sales
  - **Orders & Invoices**: Status & payment lifecycle updates, printable GST tax invoices, CSV export
  - **Custom Quotes**: Track inquiries, set quoted amounts & engineering notes
  - **Vendors & Purchase Orders**: Partner vendor CRUD, commissions, payout settlement, and restock POs (marking a PO Received auto-increments stock)
  - **Users & Roles**: Manage customers, vendors, and admins, CSV export
  - **Reviews Moderation**: Approve, hide, or delete submitted reviews
  - **Settings & Backup**: Live brand name, hero text, banner, tax, shipping, accent color, store open/paused toggle, JSON full backup/restore, reset demo data

## Demo Accounts

> **Note:** Data is persisted in the browser's `localStorage` for instant zero-backend deployment. To support real multi-device accounts, shared inventory, and payment gateways in production, replace `js/store.js` with a backend API (Node/PHP/MySQL/Firebase/Supabase).

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@moducraft.in` | `admin123` |
| **Vendor** | `vendor@moducraft.in` | `vendor123` |
| **Customer** | `priya@example.com` | `user123` |

## Enable Live Website via GitHub Pages

1. Go to **Settings → Pages** in this repository (`shivjarangdih/Sales`).
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then click **Save**.
4. Your store will be live at `https://shivjarangdih.github.io/Sales/` (and admin at `.../admin.html`).
