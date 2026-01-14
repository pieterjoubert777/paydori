import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Database types
export interface DbPayer {
  id: string;
  address: string;
  payer_id: string;
  name: string;
  email: string;
  verified_on_chain: boolean;
  kyc_status: string;
  kyc_verified_at: string | null;
  is_active: boolean;
  deleted_at: string | null;
  deletion_reason: string | null;
  data_retention_until: string | null;
  consent_given_at: string | null;
  consent_version: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbPayee {
  id: string;
  address: string;
  payee_id: string;
  legal_name: string;
  business_number: string;
  creditor_scheme_id: string;
  contact_email: string | null;
  verified_on_chain: boolean;
  kyc_status: string;
  kyc_verified_at: string | null;
  is_active: boolean;
  deleted_at: string | null;
  deletion_reason: string | null;
  data_retention_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMandate {
  id: string;
  mandate_address: string;
  mandate_reference: string;
  customer_reference: string | null;
  payer_id: string;
  payee_id: string;
  payer_address: string;
  payee_address: string;
  status: string;
  is_active: boolean;
  deleted_at: string | null;
  deletion_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentRequestStatus = 'pending' | 'processing' | 'executed' | 'failed' | 'cancelled';

export interface DbPaymentRequest {
  id: string;
  mandate_id: string;
  mandate_address: string;
  amount: number;
  currency: string;
  action_date: string;
  status: PaymentRequestStatus;
  tx_hash: string | null;
  block_number: number | null;
  gas_used: number | null;
  error_message: string | null;
  retry_count: number;
  max_retries: number;
  next_retry_at: string | null;
  idempotency_key: string | null;
  created_at: string;
  executed_at: string | null;
  updated_at: string;
}

export interface DbTransactionLog {
  id: string;
  payment_request_id: string | null;
  mandate_address: string;
  payer_address: string;
  payee_address: string;
  amount: number;
  currency: string;
  tx_hash: string | null;
  block_number: number | null;
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface DbConsentLog {
  id: string;
  user_address: string;
  user_type: 'payer' | 'payee';
  consent_type: string;
  consent_version: string;
  consent_given: boolean;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface DbAuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  old_data: any | null;
  new_data: any | null;
  changed_fields: string[] | null;
  user_address: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}
