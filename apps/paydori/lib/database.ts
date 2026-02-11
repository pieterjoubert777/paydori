/**
 * Database Service Layer
 *
 * Replaces localStorage-based id-system with Supabase
 * Provides persistent storage for payers, payees, mandates, and payment requests
 */

import { supabase, DbPayer, DbPayee, DbMandate, DbPaymentRequest, PaymentRequestStatus, DbTransactionLog, DbConsentLog, DbAuditLog } from './supabase';

// Re-export types for convenience
export type { DbPayer, DbPayee, DbMandate, DbPaymentRequest, DbTransactionLog, DbConsentLog, DbAuditLog };
export type { PaymentRequestStatus };

// ==========================================
// Payer Functions
// ==========================================

/**
 * Register a new payer
 */
export async function registerPayer(params: {
  address: string;
  name: string;
  email: string;
}): Promise<DbPayer> {
  // Check if already registered
  const existing = await getPayerByAddress(params.address);
  if (existing) {
    return existing;
  }

  // Get next payer ID using database function
  const { data: idData, error: idError } = await supabase
    .rpc('get_next_payer_id');

  if (idError) {
    console.error('Error getting next payer ID:', idError);
    throw new Error('Failed to generate payer ID');
  }

  const payerId = idData as string;

  // Insert new payer
  const { data, error } = await supabase
    .from('payers')
    .insert({
      address: params.address.toLowerCase(),
      payer_id: payerId,
      name: params.name,
      email: params.email,
      verified_on_chain: false
    })
    .select()
    .single();

  if (error) {
    console.error('Error registering payer:', error);
    throw new Error(`Failed to register payer: ${error.message}`);
  }

  return data;
}

/**
 * Get payer by blockchain address
 */
export async function getPayerByAddress(address: string): Promise<DbPayer | null> {
  const { data, error } = await supabase
    .from('payers')
    .select('*')
    .ilike('address', address)
    .single();

  if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
    console.error('Error fetching payer:', error);
  }

  return data || null;
}

/**
 * Get payer by human-readable ID
 */
export async function getPayerById(payerId: string): Promise<DbPayer | null> {
  const { data, error } = await supabase
    .from('payers')
    .select('*')
    .eq('payer_id', payerId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching payer:', error);
  }

  return data || null;
}

/**
 * Get all registered payers
 */
export async function getAllPayers(): Promise<DbPayer[]> {
  const { data, error } = await supabase
    .from('payers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching payers:', error);
    return [];
  }

  return data || [];
}

/**
 * Update payer verification status
 */
export async function updatePayerVerification(address: string, verified: boolean): Promise<void> {
  const { error } = await supabase
    .from('payers')
    .update({ verified_on_chain: verified })
    .ilike('address', address);

  if (error) {
    console.error('Error updating payer verification:', error);
    throw error;
  }
}

/**
 * Remove a payer
 */
export async function removePayer(address: string): Promise<boolean> {
  const { error, count } = await supabase
    .from('payers')
    .delete()
    .ilike('address', address);

  if (error) {
    console.error('Error removing payer:', error);
    return false;
  }

  return (count ?? 0) > 0;
}

// ==========================================
// Payee Functions
// ==========================================

/**
 * Register a new payee (business)
 */
export async function registerPayee(params: {
  address: string;
  legalName: string;
  businessNumber: string;
  creditorSchemeId: string;
}): Promise<DbPayee> {
  // Check if already registered by address
  const existingByAddress = await getPayeeByAddress(params.address);
  if (existingByAddress) {
    return existingByAddress;
  }

  // Check if business number is already taken
  const existingByBusiness = await getPayeeByBusinessNumber(params.businessNumber);
  if (existingByBusiness) {
    throw new Error(`Business number ${params.businessNumber} is already registered to ${existingByBusiness.legal_name}`);
  }

  // Get next payee ID using database function
  const { data: idData, error: idError } = await supabase
    .rpc('get_next_payee_id');

  if (idError) {
    console.error('Error getting next payee ID:', idError);
    throw new Error('Failed to generate payee ID');
  }

  const payeeId = idData as string;

  // Insert new payee
  const { data, error } = await supabase
    .from('payees')
    .insert({
      address: params.address.toLowerCase(),
      payee_id: payeeId,
      legal_name: params.legalName,
      business_number: params.businessNumber,
      creditor_scheme_id: params.creditorSchemeId,
      verified_on_chain: false
    })
    .select()
    .single();

  if (error) {
    console.error('Error registering payee:', error);
    throw new Error(`Failed to register payee: ${error.message}`);
  }

  return data;
}

/**
 * Get payee by blockchain address
 */
export async function getPayeeByAddress(address: string): Promise<DbPayee | null> {
  const { data, error } = await supabase
    .from('payees')
    .select('*')
    .ilike('address', address)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching payee:', error);
  }

  return data || null;
}

/**
 * Get payee by business number
 */
export async function getPayeeByBusinessNumber(businessNumber: string): Promise<DbPayee | null> {
  const { data, error } = await supabase
    .from('payees')
    .select('*')
    .eq('business_number', businessNumber)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching payee:', error);
  }

  return data || null;
}

/**
 * Get payee by human-readable ID
 */
export async function getPayeeById(payeeId: string): Promise<DbPayee | null> {
  const { data, error } = await supabase
    .from('payees')
    .select('*')
    .eq('payee_id', payeeId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching payee:', error);
  }

  return data || null;
}

/**
 * Get all registered payees
 */
export async function getAllPayees(): Promise<DbPayee[]> {
  const { data, error } = await supabase
    .from('payees')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching payees:', error);
    return [];
  }

  return data || [];
}

/**
 * Update payee verification status
 */
export async function updatePayeeVerification(address: string, verified: boolean): Promise<void> {
  const { error } = await supabase
    .from('payees')
    .update({ verified_on_chain: verified })
    .ilike('address', address);

  if (error) {
    console.error('Error updating payee verification:', error);
    throw error;
  }
}

/**
 * Update payer name (database only - blockchain name remains as audit record)
 */
export async function updatePayerName(address: string, name: string): Promise<DbPayer | null> {
  const { data, error } = await supabase
    .from('payers')
    .update({ name })
    .ilike('address', address)
    .select()
    .single();

  if (error) {
    console.error('Error updating payer name:', error);
    throw new Error(`Failed to update name: ${error.message}`);
  }

  return data;
}

/**
 * Update payee legal name (database only - blockchain name remains as audit record)
 */
export async function updatePayeeLegalName(address: string, legalName: string): Promise<DbPayee | null> {
  const { data, error } = await supabase
    .from('payees')
    .update({ legal_name: legalName })
    .ilike('address', address)
    .select()
    .single();

  if (error) {
    console.error('Error updating payee legal name:', error);
    throw new Error(`Failed to update legal name: ${error.message}`);
  }

  return data;
}

/**
 * Update payee contact email
 */
export async function updatePayeeContactEmail(address: string, contactEmail: string): Promise<DbPayee | null> {
  const { data, error } = await supabase
    .from('payees')
    .update({ contact_email: contactEmail })
    .ilike('address', address)
    .select()
    .single();

  if (error) {
    console.error('Error updating payee email:', error);
    throw new Error(`Failed to update email: ${error.message}`);
  }

  return data;
}

/**
 * Remove a payee
 */
export async function removePayee(address: string): Promise<boolean> {
  const { error, count } = await supabase
    .from('payees')
    .delete()
    .ilike('address', address);

  if (error) {
    console.error('Error removing payee:', error);
    return false;
  }

  return (count ?? 0) > 0;
}

// ==========================================
// Mandate Functions
// ==========================================

/**
 * Register a new mandate
 */
export async function registerMandate(params: {
  mandateAddress: string;
  mandateReference: string;
  customerReference?: string;
  payerAddress: string;
  payeeAddress: string;
}): Promise<DbMandate> {
  // Check if already registered
  const existing = await getMandateByAddress(params.mandateAddress);
  if (existing) {
    return existing;
  }

  // Get payer and payee IDs
  const payer = await getPayerByAddress(params.payerAddress);
  const payee = await getPayeeByAddress(params.payeeAddress);

  // Insert new mandate
  const { data, error } = await supabase
    .from('mandates')
    .insert({
      mandate_address: params.mandateAddress.toLowerCase(),
      mandate_reference: params.mandateReference,
      customer_reference: params.customerReference || null,
      payer_id: payer?.payer_id || 'UNKNOWN',
      payee_id: payee?.payee_id || 'UNKNOWN',
      payer_address: params.payerAddress.toLowerCase(),
      payee_address: params.payeeAddress.toLowerCase()
    })
    .select()
    .single();

  if (error) {
    console.error('Error registering mandate:', error);
    throw new Error(`Failed to register mandate: ${error.message}`);
  }

  return data;
}

/**
 * Get mandate by contract address
 */
export async function getMandateByAddress(mandateAddress: string): Promise<DbMandate | null> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .ilike('mandate_address', mandateAddress)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching mandate:', error);
  }

  return data || null;
}

/**
 * Get mandate by reference
 */
export async function getMandateByReference(mandateReference: string): Promise<DbMandate | null> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .eq('mandate_reference', mandateReference)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching mandate:', error);
  }

  return data || null;
}

/**
 * Get all mandates
 */
export async function getAllMandates(): Promise<DbMandate[]> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching mandates:', error);
    return [];
  }

  return data || [];
}

/**
 * Get mandates for a payer
 */
export async function getMandatesForPayer(payerAddress: string): Promise<DbMandate[]> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .ilike('payer_address', payerAddress)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching payer mandates:', error);
    return [];
  }

  return data || [];
}

/**
 * Get mandates for a payee
 */
export async function getMandatesForPayee(payeeAddress: string): Promise<DbMandate[]> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .ilike('payee_address', payeeAddress)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching payee mandates:', error);
    return [];
  }

  return data || [];
}

// ==========================================
// Payment Request Functions
// ==========================================

/**
 * Create a new payment request
 */
export async function createPaymentRequest(params: {
  mandateAddress: string;
  amount: number;
  currency: string;
  actionDate: Date;
}): Promise<DbPaymentRequest> {
  // Get mandate
  const mandate = await getMandateByAddress(params.mandateAddress);
  if (!mandate) {
    throw new Error('Mandate not found');
  }

  // Insert payment request
  const { data, error } = await supabase
    .from('payment_requests')
    .insert({
      mandate_id: mandate.id,
      mandate_address: params.mandateAddress.toLowerCase(),
      amount: params.amount,
      currency: params.currency,
      action_date: params.actionDate.toISOString().split('T')[0],
      status: 'pending' as PaymentRequestStatus
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating payment request:', error);
    throw new Error(`Failed to create payment request: ${error.message}`);
  }

  return data;
}

/**
 * Get payment requests for a mandate
 */
export async function getPaymentRequestsForMandate(mandateAddress: string): Promise<DbPaymentRequest[]> {
  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .ilike('mandate_address', mandateAddress)
    .order('action_date', { ascending: false });

  if (error) {
    console.error('Error fetching payment requests:', error);
    return [];
  }

  return data || [];
}

/**
 * Get pending payment requests due on or before a date
 */
export async function getPendingPaymentsDue(asOfDate?: Date): Promise<DbPaymentRequest[]> {
  const date = asOfDate || new Date();
  const dateStr = date.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .eq('status', 'pending')
    .lte('action_date', dateStr)
    .order('action_date', { ascending: true });

  if (error) {
    console.error('Error fetching pending payments:', error);
    return [];
  }

  return data || [];
}

/**
 * Update payment request status
 */
export async function updatePaymentRequestStatus(
  paymentRequestId: string,
  status: PaymentRequestStatus,
  txHash?: string,
  errorMessage?: string
): Promise<void> {
  const updateData: any = { status };

  if (txHash) {
    updateData.tx_hash = txHash;
  }

  if (errorMessage) {
    updateData.error_message = errorMessage;
  }

  if (status === 'executed' || status === 'failed') {
    updateData.executed_at = new Date().toISOString();
  }

  if (status === 'failed') {
    // Increment retry count on failure
    const { data: current } = await supabase
      .from('payment_requests')
      .select('retry_count')
      .eq('id', paymentRequestId)
      .single();

    updateData.retry_count = (current?.retry_count || 0) + 1;
  }

  const { error } = await supabase
    .from('payment_requests')
    .update(updateData)
    .eq('id', paymentRequestId);

  if (error) {
    console.error('Error updating payment request:', error);
    throw error;
  }
}

/**
 * Cancel a payment request
 */
export async function cancelPaymentRequest(paymentRequestId: string): Promise<void> {
  await updatePaymentRequestStatus(paymentRequestId, 'cancelled');
}

/**
 * Get all payment requests for a payee
 */
export async function getPaymentRequestsForPayee(payeeAddress: string): Promise<DbPaymentRequest[]> {
  // First get all mandates for this payee
  const mandates = await getMandatesForPayee(payeeAddress);
  if (mandates.length === 0) return [];

  const mandateAddresses = mandates.map(m => m.mandate_address.toLowerCase());

  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .in('mandate_address', mandateAddresses)
    .order('action_date', { ascending: false });

  if (error) {
    console.error('Error fetching payment requests:', error);
    return [];
  }

  return data || [];
}

/**
 * Get all payment requests for a payer
 */
export async function getPaymentRequestsForPayer(payerAddress: string): Promise<DbPaymentRequest[]> {
  // First get all mandates for this payer
  const mandates = await getMandatesForPayer(payerAddress);
  if (mandates.length === 0) return [];

  const mandateAddresses = mandates.map(m => m.mandate_address.toLowerCase());

  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .in('mandate_address', mandateAddresses)
    .order('action_date', { ascending: false });

  if (error) {
    console.error('Error fetching payment requests:', error);
    return [];
  }

  return data || [];
}

// ==========================================
// Utility Functions
// ==========================================

/**
 * Check database connection
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabase.from('id_counters').select('counter_name').limit(1);
    return !error;
  } catch {
    return false;
  }
}

/**
 * Get ID counters (for debugging)
 */
export async function getIdCounters(): Promise<{ payer: number; payee: number }> {
  const { data, error } = await supabase
    .from('id_counters')
    .select('*');

  if (error || !data) {
    return { payer: 0, payee: 0 };
  }

  const counters = { payer: 0, payee: 0 };
  data.forEach(row => {
    if (row.counter_name === 'payer') counters.payer = row.current_value;
    if (row.counter_name === 'payee') counters.payee = row.current_value;
  });

  return counters;
}

// ==========================================
// Consent Logging (GDPR Compliance)
// ==========================================

/**
 * Log user consent
 */
export async function logConsent(params: {
  userAddress: string;
  userType: 'payer' | 'payee';
  consentType: string;
  consentVersion: string;
  consentGiven: boolean;
  ipAddress?: string;
  userAgent?: string;
}): Promise<DbConsentLog> {
  const { data, error } = await supabase
    .from('consent_log')
    .insert({
      user_address: params.userAddress.toLowerCase(),
      user_type: params.userType,
      consent_type: params.consentType,
      consent_version: params.consentVersion,
      consent_given: params.consentGiven,
      ip_address: params.ipAddress || null,
      user_agent: params.userAgent || null
    })
    .select()
    .single();

  if (error) {
    console.error('Error logging consent:', error);
    throw new Error(`Failed to log consent: ${error.message}`);
  }

  return data;
}

/**
 * Get consent history for a user
 */
export async function getConsentHistory(userAddress: string): Promise<DbConsentLog[]> {
  const { data, error } = await supabase
    .from('consent_log')
    .select('*')
    .ilike('user_address', userAddress)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching consent history:', error);
    return [];
  }

  return data || [];
}

/**
 * Check if user has given specific consent
 */
export async function hasConsent(
  userAddress: string,
  consentType: string,
  minVersion?: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('consent_log')
    .select('*')
    .ilike('user_address', userAddress)
    .eq('consent_type', consentType)
    .eq('consent_given', true)
    .order('created_at', { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return false;
  }

  // If min version specified, check version
  if (minVersion && data[0].consent_version < minVersion) {
    return false;
  }

  return true;
}

// ==========================================
// Transaction Logging (Financial Compliance)
// ==========================================

/**
 * Log a transaction (immutable audit trail)
 */
export async function logTransaction(params: {
  paymentRequestId?: string;
  mandateAddress: string;
  payerAddress: string;
  payeeAddress: string;
  amount: number;
  currency: string;
  status: string;
  txHash?: string;
  blockNumber?: number;
  errorMessage?: string;
}): Promise<DbTransactionLog> {
  const { data, error } = await supabase
    .from('transaction_log')
    .insert({
      payment_request_id: params.paymentRequestId || null,
      mandate_address: params.mandateAddress.toLowerCase(),
      payer_address: params.payerAddress.toLowerCase(),
      payee_address: params.payeeAddress.toLowerCase(),
      amount: params.amount,
      currency: params.currency,
      status: params.status,
      tx_hash: params.txHash || null,
      block_number: params.blockNumber || null,
      error_message: params.errorMessage || null
    })
    .select()
    .single();

  if (error) {
    console.error('Error logging transaction:', error);
    throw new Error(`Failed to log transaction: ${error.message}`);
  }

  return data;
}

/**
 * Get transaction history for an address (as payer or payee)
 */
export async function getTransactionHistory(
  address: string,
  role?: 'payer' | 'payee'
): Promise<DbTransactionLog[]> {
  let query = supabase.from('transaction_log').select('*');

  if (role === 'payer') {
    query = query.ilike('payer_address', address);
  } else if (role === 'payee') {
    query = query.ilike('payee_address', address);
  } else {
    // Get both
    query = query.or(`payer_address.ilike.${address},payee_address.ilike.${address}`);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching transaction history:', error);
    return [];
  }

  return data || [];
}

/**
 * Get transaction by hash
 */
export async function getTransactionByHash(txHash: string): Promise<DbTransactionLog | null> {
  const { data, error } = await supabase
    .from('transaction_log')
    .select('*')
    .eq('tx_hash', txHash)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching transaction:', error);
  }

  return data || null;
}

// ==========================================
// Soft Delete Functions (Compliance)
// ==========================================

/**
 * Soft delete a payer (marks as deleted, retains for compliance period)
 */
export async function softDeletePayer(address: string, reason?: string): Promise<void> {
  const retentionDate = new Date();
  retentionDate.setFullYear(retentionDate.getFullYear() + 7); // 7 year retention

  const { error } = await supabase
    .from('payers')
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
      deletion_reason: reason || null,
      data_retention_until: retentionDate.toISOString()
    })
    .ilike('address', address);

  if (error) {
    console.error('Error soft deleting payer:', error);
    throw error;
  }
}

/**
 * Soft delete a payee (marks as deleted, retains for compliance period)
 */
export async function softDeletePayee(address: string, reason?: string): Promise<void> {
  const retentionDate = new Date();
  retentionDate.setFullYear(retentionDate.getFullYear() + 7); // 7 year retention

  const { error } = await supabase
    .from('payees')
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
      deletion_reason: reason || null,
      data_retention_until: retentionDate.toISOString()
    })
    .ilike('address', address);

  if (error) {
    console.error('Error soft deleting payee:', error);
    throw error;
  }
}

/**
 * Soft delete a mandate
 */
export async function softDeleteMandate(mandateAddress: string, reason?: string): Promise<void> {
  const { error } = await supabase
    .from('mandates')
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
      deletion_reason: reason || null
    })
    .ilike('mandate_address', mandateAddress);

  if (error) {
    console.error('Error soft deleting mandate:', error);
    throw error;
  }
}

// ==========================================
// GDPR Data Export (Data Portability)
// ==========================================

/**
 * Export all data for a user (GDPR Article 20)
 */
export async function exportUserData(address: string): Promise<{
  payer_data: DbPayer | null;
  payee_data: DbPayee | null;
  mandates_as_payer: DbMandate[];
  mandates_as_payee: DbMandate[];
  payment_requests: DbPaymentRequest[];
  transactions: DbTransactionLog[];
  consent_history: DbConsentLog[];
  exported_at: string;
}> {
  const [
    payer,
    payee,
    mandatesAsPayer,
    mandatesAsPayee,
    transactions,
    consents
  ] = await Promise.all([
    getPayerByAddress(address),
    getPayeeByAddress(address),
    getMandatesForPayer(address),
    getMandatesForPayee(address),
    getTransactionHistory(address),
    getConsentHistory(address)
  ]);

  // Get payment requests for all mandates
  const allMandateAddresses = [
    ...mandatesAsPayer.map(m => m.mandate_address),
    ...mandatesAsPayee.map(m => m.mandate_address)
  ];

  let paymentRequests: DbPaymentRequest[] = [];
  if (allMandateAddresses.length > 0) {
    const { data } = await supabase
      .from('payment_requests')
      .select('*')
      .in('mandate_address', allMandateAddresses);
    paymentRequests = data || [];
  }

  return {
    payer_data: payer,
    payee_data: payee,
    mandates_as_payer: mandatesAsPayer,
    mandates_as_payee: mandatesAsPayee,
    payment_requests: paymentRequests,
    transactions: transactions,
    consent_history: consents,
    exported_at: new Date().toISOString()
  };
}

// ==========================================
// Audit Log Functions
// ==========================================

/**
 * Get audit log for a specific record
 */
export async function getAuditLog(
  tableName: string,
  recordId: string
): Promise<DbAuditLog[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('*')
    .eq('table_name', tableName)
    .eq('record_id', recordId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching audit log:', error);
    return [];
  }

  return data || [];
}

/**
 * Get recent audit log entries
 */
export async function getRecentAuditLog(limit: number = 100): Promise<DbAuditLog[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching audit log:', error);
    return [];
  }

  return data || [];
}

// ==========================================
// Active Record Queries (exclude soft-deleted)
// ==========================================

/**
 * Get all active payers (excludes soft-deleted)
 */
export async function getActivePayers(): Promise<DbPayer[]> {
  const { data, error } = await supabase
    .from('payers')
    .select('*')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching active payers:', error);
    return [];
  }

  return data || [];
}

/**
 * Get all active payees (excludes soft-deleted)
 */
export async function getActivePayees(): Promise<DbPayee[]> {
  const { data, error } = await supabase
    .from('payees')
    .select('*')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching active payees:', error);
    return [];
  }

  return data || [];
}

/**
 * Get all active mandates (excludes soft-deleted)
 */
export async function getActiveMandates(): Promise<DbMandate[]> {
  const { data, error } = await supabase
    .from('mandates')
    .select('*')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching active mandates:', error);
    return [];
  }

  return data || [];
}
