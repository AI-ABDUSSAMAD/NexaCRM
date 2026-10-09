# NexaCRM Business Model Architecture

## Core rule

**Person / Contact is fundamental. Company is optional. A Deal may belong to a person, a company, or both.**

This keeps NexaCRM usable across different industries instead of assuming every customer is a company.

## Workspace module matrix

| Module | B2B | B2C | B2B + B2C |
|---|---|---|---|
| Dashboard | Enabled | Enabled | Enabled |
| Leads | Enabled | Enabled | Enabled |
| Contacts / People | Enabled | Enabled | Enabled |
| Companies / Business Accounts | Enabled | Hidden | Enabled |
| Deals | Enabled | Enabled | Enabled |
| Tasks | Enabled | Enabled | Enabled |

## B2B

Typical flow:

`Lead → Person/Contact → Company/Business Account → Deal → Customer`

A person may be the primary contact for a company. The company groups related people, opportunities and activities.

## B2C

Typical flow:

`Lead → Person/Contact → Deal → Customer`

No company record is required. `company_id` can remain `NULL`.

## B2B + B2C

Both flows coexist:

- Individual: `Lead → Person → Deal`
- Business: `Lead → Person → Company → Deal`

## Record relationships

### Lead

A lead may represent an individual person or a business-oriented enquiry. `company_id` is optional.

### Contact / Person

The person is the stable CRM identity. `company_id` is nullable so the same record model works for individuals and employees of companies.

### Company / Business Account

Optional module used when the tenant needs to group contacts and opportunities under an organization.

### Deal

The deal supports:

1. Person only
2. Company only
3. Person + Company

In implementation, at least one target relationship should exist when a deal is created.

## Multi-tenant behavior

The business model belongs to the customer organization/tenant, not to an individual normal user. Company Admin configures it. Normal Users inherit it. NexaCRM Owner Admin can see which model each tenant uses but should not bypass tenant isolation casually.

## Security

Frontend visibility is not authorization. Backend APIs must enforce:

- authenticated user
- active account
- organization/tenant isolation
- RBAC permission
- record-level scope
- audit logging for sensitive actions
