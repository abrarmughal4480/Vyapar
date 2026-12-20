# TradeDesk — Business Management and POS

![TradeDesk logo](docs/tradedesk-logo.png)

> Note on the name: this project was built under the working name "Vyapar". That name belongs to another app, so the product is being renamed to **TradeDesk**. The repository address stays the same for now.

## Overview

TradeDesk is a full-stack business management system for small shops and traders. It covers the daily work of a business in one place. Sales, purchases, stock, parties, cash and bank, expenses and reports. I built it as a Vyapar-class POS, meaning the same kind of billing and khata work those apps do, but as my own web application with a separate backend.

A shopkeeper can add items, create a sale bill, take payment in or out, and see at the end of the day what is receivable, what is payable, and what stock is left. That is the whole point of it.

## What it does

- Sale bills, sale orders, quotations and delivery challans
- Purchases and purchase orders, with payment out against suppliers
- Items and inventory, stock summary, low stock, barcode support, bulk import of items and parties
- Parties (customers and suppliers) with balances and party statements
- Cash in hand, bank accounts and bank transactions, payment in and payment out
- Expenses, credit notes
- Reports: profit and loss, day book, sale and purchase reports, bill-wise and party-wise profit, item-wise profit and loss, stock summary
- Dashboard with sales overview, receivables, payables and recent activity
- User invites with page-level access control, so staff see only what they are allowed
- License keys, pricing plans, backup and restore
- Invoice printing, PDF generation

## Tech stack

`Next.js 15` `React` `TypeScript` `Tailwind CSS` `Express 5` `Node.js` `MongoDB` `Mongoose` `JWT` `Socket.IO` `Cloudinary`

The frontend also has Tauri and Capacitor setup, so the same app can be packaged for desktop and mobile.

## How it is built

```
frontend/   Next.js app, dashboard pages under app/dashboard
backend/    Express API, routes, controllers, models, middleware
```

The backend is a plain REST API. Each business area has its own route file, controller and Mongoose model. Auth is JWT based, with OTP registration, password reset, and a switch-context feature for users who are invited into another company. Access control middleware checks page permissions before a route runs.

## Running it locally

You need Node.js and a MongoDB database. A local MongoDB or a free Atlas cluster both work.

Backend, in `backend/.env`:

```
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/tradedesk
JWT_SECRET=change-this-to-a-long-random-string
FRONTEND_URL=http://localhost:3001
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

```
cd backend
npm install
npm run dev
```

Frontend, in `frontend/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

```
cd frontend
npm install
npm run dev
```

The frontend runs on port 3001. Register the first account from the sign-up page, then add a few items and parties and make a test sale. Everything else builds on that data.

## API

All routes are served from the backend root. Most need a JWT in the `Authorization` header.

### Auth
| Method | Route | Purpose |
|---|---|---|
| POST | `/send-otp` | Send registration OTP |
| POST | `/verify-otp-register` | Verify OTP and register |
| POST | `/register` | Register |
| POST | `/login` | Login |
| POST | `/logout` | Logout |
| GET | `/me` | Current user |
| POST | `/forgot-password` | Start password reset |
| POST | `/reset-password` | Reset password |
| POST | `/switch-context` | Switch into an invited company |
| POST | `/reset-to-user-context` | Switch back |

### Dashboard and reports
| Method | Route | Purpose |
|---|---|---|
| GET | `/dashboard/stats` | Dashboard numbers |
| GET | `/dashboard/sales-overview` | Sales overview |
| GET | `/dashboard/recent-activity` | Recent activity |
| GET | `/dashboard/party-balances` | Party balances |
| GET | `/api/reports/profit-and-loss` | Profit and loss report |

### Items and parties
| Method | Route | Purpose |
|---|---|---|
| GET | `/items` | Items of logged in user |
| POST | `/items/:userId` | Add item |
| PUT | `/items/:userId/:itemId` | Update item |
| DELETE | `/items/:userId/:itemId` | Delete item |
| POST | `/items/:userId/bulk-import` | Bulk import items |
| GET | `/items/stock-summary` | Stock summary |
| GET | `/items/item-wise-profit-loss` | Item-wise profit and loss |
| POST | `/parties` | Create party |
| GET | `/parties` | List parties |
| PUT | `/parties/:id` | Update party |
| DELETE | `/parties/:id` | Delete party |
| POST | `/parties/bulk-import` | Bulk import parties |
| GET | `/parties/:partyId/balance` | Party balance |

### Sales, purchases and orders
Sales, sale orders, quotations, delivery challans, credit notes, purchases and purchase orders each follow the same pattern: create, list by user, get by id, update, delete, and status change or convert where it applies. For example:

| Method | Route | Purpose |
|---|---|---|
| POST | `/purchase` | Create purchase |
| GET | `/purchase/:userId` | Purchases by user |
| GET | `/purchase/next-bill-no` | Next bill number |
| POST | `/purchase/payment-out` | Pay a supplier |
| GET | `/purchase/stats/:userId` | Purchase stats |
| POST | `/purchase-order` | Create purchase order |
| PATCH | `/purchase-order/:orderId/status` | Change order status |
| PATCH | `/purchase-order/:orderId/convert` | Convert order to invoice |
| POST | `/delivery-challan` | Create delivery challan |
| PUT | `/delivery-challan/:challanId/status` | Change challan status |
| POST | `/credit-note` | Create credit note |

### Cash, bank and expenses
| Method | Route | Purpose |
|---|---|---|
| POST | `/cash-bank/accounts` | Create bank account |
| GET | `/cash-bank/accounts` | List bank accounts |
| POST | `/cash-bank/transactions` | Add bank transaction |
| GET | `/cash-bank/summary` | Cash in hand summary |
| GET | `/cash-bank/details` | Cash flow details |
| POST | `/cash-bank/adjustment` | Cash adjustment |
| POST | `/expenses` | Create expense |
| GET | `/expenses` | List expenses |
| GET | `/expenses/stats` | Expense stats |
| POST | `/payment-out` | Create payment out |
| POST | `/payment-out/bulk-payment` | Bulk payment to a party |

### Users and licenses
| Method | Route | Purpose |
|---|---|---|
| POST | `/api/user-invite` | Invite a user |
| GET | `/api/user-invites` | List invites |
| POST | `/api/invites/respond` | Accept or reject an invite |
| POST | `/license-keys/generate` | Generate license key |
| POST | `/license-keys/activate` | Activate license key |
| GET | `/license-keys/status` | License status |

Route prefixes follow the files in `backend/src/routes`. Check that folder for the exact mount point of each router before calling.

## Screenshots

Taken from the app running locally with demo data.

### Landing and sign in
![TradeDesk landing and sign in](docs/screenshots/01-login.png)

### Dashboard
![TradeDesk dashboard](docs/screenshots/02-dashboard.png)

### Items and inventory
![TradeDesk items](docs/screenshots/03-items.png)

### Parties
![TradeDesk parties](docs/screenshots/04-parties.png)

### Sales
![TradeDesk sales](docs/screenshots/05-sales.png)

### Invoices
![TradeDesk invoices](docs/screenshots/06-invoices.png)

### Expenses
![TradeDesk expenses](docs/screenshots/07-expenses.png)

### Cash and bank
![TradeDesk cash and bank](docs/screenshots/08-cash-bank.png)

### Reports
![TradeDesk reports](docs/screenshots/09-reports.png)

### Inventory
![TradeDesk inventory](docs/screenshots/10-inventory.png)

## Local test run

The full stack was run locally against a throwaway MongoDB with a demo account. Register, login, items, parties, a cash sale, an expense, dashboard stats, receivables, payables, profit and loss, cash and bank summary and the main list endpoints were all tested through the API and returned success. The screenshots above come from that same run.

---

Built by [Muhammad Abrar](https://github.com/abrarmughal4480).
