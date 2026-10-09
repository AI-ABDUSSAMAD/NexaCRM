/**
 * NexaCRM domain model for multi-industry CRM organizations.
 *
 * Core architecture rule:
 * - Person / Contact is fundamental.
 * - Company is optional and acts as a Business Account.
 * - A Deal can link to a person, a company, or both.
 */

export type BusinessModel = "b2b" | "b2c" | "hybrid";
export type LeadType = "individual" | "business";

export interface OrganizationCRMSettings {
  organization_id: string;
  business_model: BusinessModel;
  modules: {
    leads: true;
    contacts: true;
    companies: boolean;
    deals: true;
    tasks: true;
  };
}

export interface LeadRecord {
  lead_id: string;
  lead_type: LeadType;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company_name: string | null;
  company_id: string | null;
  lead_source: string | null;
  lead_status: string;
  lead_score: number | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  next_follow_up: string | null;
}

export interface ContactRecord {
  contact_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company_id: string | null;
  owner_id: string | null;
  lifecycle_stage: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyRecord {
  company_id: string;
  company_name: string;
  industry: string | null;
  website: string | null;
  location: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DealRecord {
  deal_id: string;
  deal_name: string;
  contact_id: string | null;
  company_id: string | null;
  owner_id: string;
  pipeline_id: string;
  stage_id: string;
  deal_value: number;
  currency: string;
  probability: number | null;
  expected_close_date: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  lost_reason: string | null;
}
