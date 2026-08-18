# Omega Popup

Omega Popup is an embedded Shopify app for creating and running on-store popup campaigns.

It provides:
- Popup campaign builder (Email and Spin Wheel styles)
- Storefront rendering via Shopify Theme App Extension
- Subscriber collection and management
- Campaign analytics and conversion tracking
- Discount generation flow (mother/child code strategy)
- Reminder bar experience for subscribed users

## Table of Contents
- [Project Overview](#project-overview)
- [Architecture](#architecture)
- [Tech Stack and Dependencies](#tech-stack-and-dependencies)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [How to Run Locally](#how-to-run-locally)
- [NPM Scripts](#npm-scripts)
- [Database Models](#database-models)
- [API Documentation](#api-documentation)
- [Extensions](#extensions)
- [Routes and Responsibilities](#routes-and-responsibilities)
- [End-to-End Flow](#end-to-end-flow)
- [Deployment](#deployment)
- [Implementation Notes](#implementation-notes)

## Project Overview
This app helps Shopify merchants create conversion popups, publish them, and track results.

From the admin panel, merchants can:
- Create and edit popup campaigns
- Configure content, design, timing, and discount settings
- View subscribers and export CSV
- View analytics and campaign performance

On storefront:
- The theme app embed loads popup runtime assets
- Runtime fetches campaign HTML from app proxy API
- Submissions create subscribers and optionally generate discount codes
- Reminder bars can be restored from local storage for eligible users

## Architecture
High-level architecture:

1. Admin UI (`/app/*`) manages campaign data in PostgreSQL through Prisma.
2. Campaign rendering is server-side (HTML fragments) through app proxy routes.
3. Theme extension injects `popup.js` + styles into storefront.
4. Storefront runtime calls app proxy endpoints:
   - `/apps/api/popup`
   - `/apps/api/reminder-bar`
5. Webhooks keep app sessions/scopes in sync.
6. Discount logic is supported by:
   - Admin GraphQL discount creation/update utilities
   - Shopify Function extension (`omega-discount-function`)

## Tech Stack and Dependencies
### Core Stack
- Runtime: Node.js (`>=20.19 <22 || >=22.12`)
- Framework: React Router v7
- UI: Shopify Polaris + Polaris Web Components
- Shopify SDK: `@shopify/shopify-app-react-router`
- Database ORM: Prisma
- Database: PostgreSQL (`prisma/schema.prisma`)
- Charts: Recharts
- Build tooling: Vite, TypeScript

### Key Dependencies
- `@shopify/shopify-app-react-router`
- `@shopify/app-bridge-react`
- `@shopify/polaris`
- `@prisma/client` + `prisma`
- `react`, `react-dom`, `react-router`
- `recharts`

## Project Structure
```text
.
|- app/
|  |- components/                 # Admin UI and popup preview components
|  |- helper/                     # Small helpers (value normalization, CSV export, etc.)
|  |- routes/                     # React Router route modules (admin, api, webhooks)
|  |- utils/                      # Server/client utility modules
|  |- db.server.js                # Prisma client singleton
|  `- shopify.server.js           # Shopify app configuration and auth helpers
|- extensions/
|  |- omega-popup/                # Theme app extension (storefront embed)
|  `- omega-discount-function/    # Shopify Function extension (discount logic)
|- prisma/
|  `- schema.prisma               # DB schema
|- shopify.app.toml               # Shopify app config (scopes, app proxy, webhooks)
|- shopify.web.toml               # Web process config
`- Dockerfile
```

## Prerequisites
Before running locally:
- Node.js (matching `package.json` engines)
- npm
- Shopify CLI
- Shopify Partner account + development store
- PostgreSQL database

## Environment Variables
Create a `.env` file with at least:

```bash
SHOPIFY_API_KEY=
SHOPIFY_API_SECRET=
SHOPIFY_APP_URL=
SCOPES=write_app_proxy,write_products,read_files,write_files,write_customers,write_discounts,read_themes
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DB_NAME
```

Optional:

```bash
SHOP_CUSTOM_DOMAIN=
```

Notes:
- App proxy is configured in `shopify.app.toml` (`/apps/api/*` on storefront).
- Webhook topics are also configured in `shopify.app.toml`.

## How to Run Locally
1. Install dependencies:

```bash
npm install
```

2. Setup Prisma client + run migrations:

```bash
npm run setup
```

3. Start local development with Shopify CLI:

```bash
npm run dev
```

4. Open the app from Shopify CLI prompt and install to your dev store.

## NPM Scripts
| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Shopify app dev workflow |
| `npm run build` | Build production bundle |
| `npm run start` | Serve built app |
| `npm run docker-start` | Setup DB + start server (container-friendly) |
| `npm run setup` | `prisma generate` + `prisma migrate deploy` |
| `npm run lint` | Lint codebase |
| `npm run typecheck` | React Router typegen + TS typecheck |
| `npm run deploy` | Deploy app via Shopify CLI |

## Database Models
Main Prisma models:
- `Store`: merchant store identity
- `Campaign`: popup campaign metadata + design + status + counters
- `PopupSettings`: trigger/frequency/discount settings per campaign
- `PopupContent`: popup text/media/content fields
- `Subscriber`: collected leads per campaign
- `Session`: Shopify auth session storage

Relationship summary:
- `Store` has many `Campaign`, `PopupContent`, `Subscriber`
- `Campaign` has one `PopupSettings`, one `PopupContent`, many `Subscriber`

## API Documentation
All storefront-facing endpoints are app proxy routes and should be called as `/apps/api/*` from storefront JS.

### 1) GET `/apps/api/popup`
Backed by: `app/routes/api.popup.jsx` (`loader`)

Purpose:
- Return popup HTML fragments for active campaigns
- Exclude campaign IDs passed in `subscribedCampaignIds` query

Query params:
- `subscribedCampaignIds` (optional): comma-separated UUID list

Response:
- `200 text/html` with one or more `.omega-popup-main` blocks

### 2) POST `/apps/api/popup`
Backed by: `app/routes/api.popup.jsx` (`action`)

Supports two behaviors:

1. View tracking
```json
{
  "intent": "track_view",
  "campaignId": "<uuid>"
}
```
- Increments campaign views
- Returns JSON status

2. Subscriber submit
```json
{
  "campaignId": "<uuid>",
  "email": "user@example.com",
  "name": "Optional",
  "phone": "Optional"
}
```
- Validates campaign and form inputs
- Prevents duplicate subscriber (campaign + email/phone)
- Creates subscriber
- Increments `campaign.subscriberCount`
- Optionally creates child discount code
- Returns success HTML for popup success state

### 3) GET `/apps/api/reminder-bar`
Backed by: `app/routes/api.reminder-bar.jsx` (`loader`)

Query params:
- `campaignId` (required)
- `discountCode` (required)

Behavior:
- Validates campaign + store + subscriber existence
- Requires discount-enabled campaign
- Returns reminder bar HTML or `204` when not eligible

## Extensions
### 1) Theme Extension: `extensions/omega-popup`
Contains:
- `blocks/app-embed.liquid` (main app embed block)
- `assets/popup.js` storefront runtime
- `assets/spin.js`, `assets/spin.css`
- Optional sample block: `blocks/star_rating.liquid`

Storefront runtime (`popup.js`) responsibilities:
- Fetch popup HTML from app proxy
- Bind form submission to `/apps/api/popup`
- Manage trigger and frequency behaviors
- Track subscription state in local storage
- Restore and stack reminder bars
- Copy discount codes and handle close interactions

### 2) Function Extension: `extensions/omega-discount-function`
Targets:
- `cart.lines.discounts.generate.run`
- `cart.delivery-options.discounts.generate.run`

Purpose:
- Evaluate cart lines/subtotal/selected products/min quantity
- Produce product/order/shipping discount operations from metafield config

## Routes and Responsibilities
### App and Admin Routes
| URL | File | Method(s) | Responsibility |
| --- | --- | --- | --- |
| `/` | `app/routes/_index/route.jsx` | `loader` | Public landing/login redirect entry |
| `/auth/login` | `app/routes/auth.login/route.jsx` | `loader`, `action` | Shopify auth login form flow |
| `/auth/*` | `app/routes/auth.$.jsx` | `loader` | Auth gate route used by Shopify auth flow |
| `/app` | `app/routes/app.jsx` + `app/routes/app._index.jsx` | `loader` | Embedded shell + dashboard metrics/setup view |
| `/app/popups` | `app/routes/app.popups_.jsx` | `loader`, `action` | Popup list, status toggle, campaign delete |
| `/app/popups/:type/:id` | `app/routes/app.popups.$type.$id.jsx` | `loader`, `action` | Popup create/edit builder and save pipeline |
| `/app/subscribers` | `app/routes/app.subscribers.jsx` | `loader`, `action` | Subscriber table, CSV export, subscriber delete |
| `/app/analytics` | `app/routes/app.analytics.jsx` | `loader` | Campaign analytics and filtered performance views |
| `/app/settings` | `app/routes/app.settings.jsx` | UI only | Settings UI scaffold (local state) |

### API and Webhook Routes
| URL | File | Method(s) | Responsibility |
| --- | --- | --- | --- |
| `/api/popup` | `app/routes/api.popup.jsx` | `GET`, `POST` | App proxy popup render + submit + track view |
| `/api/reminder-bar` | `app/routes/api.reminder-bar.jsx` | `GET` | App proxy reminder bar HTML |
| `/webhooks/app/uninstalled` | `app/routes/webhooks.app.uninstalled.jsx` | `POST` | Cleanup sessions on uninstall |
| `/webhooks/app/scopes_update` | `app/routes/webhooks.app.scopes_update.jsx` | `POST` | Update stored session scopes |

## End-to-End Flow
1. Merchant creates popup from `/app/popups` using modal.
2. Editor opens at `/app/popups/create/<email|spin>` (or edit route).
3. Save action persists campaign + settings + content; uploads assets if present.
4. Merchant enables theme app embed in Shopify theme editor.
5. Storefront loads `app-embed.liquid`, then `popup.js`.
6. Runtime fetches campaign HTML from `/apps/api/popup`.
7. Customer submits popup form:
   - subscriber is saved
   - discount code may be generated
   - success UI is rendered
8. Reminder bar can be rendered from `/apps/api/reminder-bar` and restored from local storage.

## Deployment
### Shopify Deploy
Use:

```bash
npm run deploy
```

This deploys app configuration and extensions via Shopify CLI.

### Docker
Build and run:

```bash
docker build -t omega-popup .
docker run -p 3000:3000 --env-file .env omega-popup
```

Container starts with:
- `npm run build`
- `npm run docker-start` (`setup` + `start`)

## Implementation Notes
### Security and Data Isolation
- Admin routes use `authenticate.admin`.
- App proxy routes use `authenticate.public.appProxy`.
- Webhooks use `authenticate.webhook`.
- Store-scoped DB filtering is used on campaign/subscriber mutations.

### Editing or Extending Features
Common implementation points:
- Popup builder behavior: `app/routes/app.popups.$type.$id.jsx`
- Storefront runtime behavior: `extensions/omega-popup/assets/popup.js`
- Popup app proxy rendering: `app/routes/api.popup.jsx`
- Reminder bar rendering: `app/routes/api.reminder-bar.jsx`
- Subscriber tools (CSV/delete): `app/routes/app.subscribers.jsx`, `app/helper/exportCsv.js`

### Useful Commands During Development
```bash
npm run lint
npm run typecheck
npm run setup
```

---
If you are onboarding a new developer, start from:
1. `app/routes/app.popups_.jsx`
2. `app/routes/app.popups.$type.$id.jsx`
3. `app/routes/api.popup.jsx`
4. `extensions/omega-popup/blocks/app-embed.liquid`
5. `extensions/omega-popup/assets/popup.js`
