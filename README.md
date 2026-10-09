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

## Run on Windows / VS Code

```powershell
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item package-lock.json -ErrorAction SilentlyContinue
npm install
npm run dev
```

Open the exact URL printed by Vite, normally `http://localhost:5173/`.

## Important backend requirement

The business model, tenant, RBAC permissions and record ownership must eventually be loaded and enforced by the backend. Hiding a frontend tab is not authorization. Production APIs must still enforce organization/tenant isolation, role permissions and record-level access.

## Architecture files

- `src/crm-models.ts` — domain record interfaces for Lead, Contact, Company, Deal and organization CRM settings.
- `docs/BUSINESS_MODEL_ARCHITECTURE.md` — B2B/B2C/Hybrid module matrix and relationship rules.
