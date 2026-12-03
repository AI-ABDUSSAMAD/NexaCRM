# NexaCRM — B2B / B2C / B2B + B2C Frontend

This version extends the three-role NexaCRM frontend with configurable business models and a people-first CRM architecture.

## Login roles

- NexaCRM Owner Admin — platform-level multi-tenant administration
- Company Admin — manages one customer organization
- Normal User / Sales Executive — works only with assigned/permitted records

## Business models

### B2B
Workspace: Dashboard → Leads → Contacts → Companies → Deals → Tasks

Companies are enabled as optional **Business Accounts**. Contacts are people connected to those accounts.

### B2C
Workspace: Dashboard → Leads → Contacts → Deals → Tasks

The Companies module is hidden. Individual people can exist and progress through the CRM without any company record.

### B2B + B2C
Workspace: Dashboard → Leads → Contacts → Companies → Deals → Tasks

Both individual people and business-account relationships are supported in the same organization.

## Record model implemented in the frontend demo

- Lead: `leadId`, `leadType`, person fields, optional `companyId`, source, owner, score, status
- Contact / Person: `contactId`, person fields, optional `companyId`, owner, lifecycle
- Company / Business Account: `companyId`, company name, industry, location, owner, account health
- Deal: `dealId`, optional `contactId`, optional `companyId`, relation type, owner, value, stage

Core rule: **Person is fundamental. Company is optional. A Deal can belong to a person, a company, or both.**

## Demo credentials

### NexaCRM Owner Admin
- Email: `owner@nexacrm.com`
- Password: `Owner@12345`

### Company Admin
- Email: `admin@northstar.in`
- Password: `Admin@12345`

### Normal User / Sales Executive
- Email: `rahul@northstar.in`
- Password: `User@12345`

For all accounts, MFA accepts any 6 digits in this frontend-only demo.

## Configure Supabase

This frontend requires a Supabase project. Before starting the app:

1. Copy the example environment file:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Open `.env` and replace the placeholders with your Supabase project URL and publishable key. These are available in your Supabase project's API settings.
3. Keep `.env` local; do not commit real credentials or service-role keys.

Required variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

## Run on Windows / VS Code

```powershell
Copy-Item .env.example .env -ErrorAction SilentlyContinue
# Edit .env and add your real Supabase URL and publishable key before starting.
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item package-lock.json -ErrorAction SilentlyContinue
npm install
npm run dev
```

Open the exact URL printed by Vite. This repository configures Vite's base path as `/NexaCRM/`, so the local address is normally `http://localhost:5173/NexaCRM/`.

## Important backend requirement

The business model, tenant, RBAC permissions and record ownership must eventually be loaded and enforced by the backend. Hiding a frontend tab is not authorization. Production APIs must still enforce organization/tenant isolation, role permissions and record-level access.

## Architecture files

- `src/crm-models.ts` — domain record interfaces for Lead, Contact, Company, Deal and organization CRM settings.
- `docs/BUSINESS_MODEL_ARCHITECTURE.md` — B2B/B2C/Hybrid module matrix and relationship rules.
