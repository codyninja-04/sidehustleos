export type Plan = 'free' | 'pro';

export interface FreelancerProfile {
  user_id: string;
  updated_at: string | null;
  display_name: string;
  business_name: string | null;
  uen: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  is_gst_registered: boolean;
  gst_rate: number;
  paynow_number: string | null;
  paynow_type: 'mobile' | 'uen' | null;
  bank_name: string | null;
  bank_account_number: string | null;
  default_payment_terms_days: number;
  default_currency: string;
  invoice_prefix: string;
  invoice_counter: number;
  logo_url: string | null;
  brand_color: string;
  plan: Plan;
}

export interface Client {
  id: string;
  user_id: string;
  created_at: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  contact_person: string | null;
  billing_address: string | null;
  notes: string | null;
  total_projects: number;
  total_billed: number;
  total_paid: number;
}

export type ProjectStatus =
  | 'scoping'
  | 'proposal_sent'
  | 'active'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export type PricingType = 'fixed' | 'hourly' | 'retainer';

export interface Project {
  id: string;
  user_id: string;
  client_id: string | null;
  created_at: string;
  updated_at: string;
  name: string;
  description: string | null;
  project_type: string | null;
  status: ProjectStatus;
  start_date: string | null;
  deadline: string | null;
  pricing_type: PricingType | null;
  fixed_price: number | null;
  hourly_rate: number | null;
  estimated_hours: number | null;
  total_hours_tracked: number;
  total_invoiced: number;
  total_paid: number;
  deliverables: string[];
  client?: Pick<Client, 'id' | 'name' | 'company'> | null;
}

export interface TimeEntry {
  id: string;
  project_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  description: string | null;
  is_billable: boolean;
  is_invoiced: boolean;
  project?: Pick<Project, 'id' | 'name' | 'hourly_rate'> | null;
}

export interface LineItem {
  description: string;
  qty: number;
  unit_price: number;
  total: number;
}

export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'partial'
  | 'paid'
  | 'overdue'
  | 'cancelled';

export interface Invoice {
  id: string;
  user_id: string;
  project_id: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
  invoice_number: string;
  public_token: string;
  client_name: string;
  client_email: string | null;
  client_company: string | null;
  client_address: string | null;
  line_items: LineItem[];
  time_entry_ids: string[];
  subtotal: number;
  discount_amount: number;
  gst_amount: number;
  total: number;
  currency: string;
  issue_date: string;
  due_date: string;
  payment_terms_days: number;
  notes: string | null;
  paynow_number: string | null;
  paynow_type: 'mobile' | 'uen' | null;
  bank_details: string | null;
  status: InvoiceStatus;
  sent_at: string | null;
  viewed_at: string | null;
  paid_at: string | null;
  paid_amount: number;
  chase_count: number;
  last_chased_at: string | null;
  project?: Pick<Project, 'id' | 'name'> | null;
}

export type ProposalStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';

export interface Proposal {
  id: string;
  user_id: string;
  client_id: string | null;
  project_id: string | null;
  created_at: string;
  public_token: string;
  project_title: string;
  project_type: string | null;
  proposal_markdown: string;
  quoted_amount: number | null;
  pricing_type: PricingType | null;
  client_name: string | null;
  client_email: string | null;
  status: ProposalStatus;
  sent_at: string | null;
  viewed_at: string | null;
  expires_at: string | null;
  accepted_at: string | null;
}

/** What the rate advisor hands back to the project and proposal forms. */
export interface RateAdvice {
  suggested_low: number;
  suggested_high: number;
  recommended: number;
  unit: 'project' | 'hour';
  estimated_hours: number | null;
  reasoning: string;
  scope_risks: string[];
}
