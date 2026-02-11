/**
 * Human-Readable ID System for Direct Debit
 *
 * Provides sequential IDs for payers and payees alongside blockchain addresses
 * IDs are stored locally and can be synced to a backend database
 */

export interface PayerID {
  address: string;           // Blockchain address (primary key)
  payerId: string;          // Human-readable ID (e.g., "PAY-00000001") - 8 digits, max 99,999,999
  name: string;
  email: string;
  registeredAt: number;     // Unix timestamp
}

export interface PayeeID {
  address: string;           // Blockchain address (primary key)
  payeeId: string;          // Human-readable ID (e.g., "BUS-000001")
  businessNumber: string;   // Tax ID / Company registration (must be unique)
  legalName: string;
  creditorSchemeId: string;
  registeredAt: number;
}

export interface MandateID {
  mandateAddress: string;    // Smart contract address
  mandateReference: string;  // System-generated reference
  customerReference?: string; // Payee's internal customer ID
  payerAddress: string;
  payeeAddress: string;
  payerId: string;           // Human-readable payer ID
  payeeId: string;           // Human-readable payee ID
  createdAt: number;
}

// Storage keys
const STORAGE_KEYS = {
  PAYERS: 'dd_payers',
  PAYEES: 'dd_payees',
  MANDATES: 'dd_mandates',
  PAYER_COUNTER: 'dd_payer_counter',
  PAYEE_COUNTER: 'dd_payee_counter',
  BUSINESS_NUMBER_INDEX: 'dd_business_numbers',
};

// ==========================================
// Payer ID Functions
// ==========================================

/**
 * Generate next sequential payer ID
 * Uses 8 digits to support up to 99,999,999 payers
 * (considering each household may have multiple direct debits for utilities, subscriptions, etc.)
 */
function getNextPayerId(): string {
  if (typeof window === 'undefined') return 'PAY-00000000';

  const counter = parseInt(localStorage.getItem(STORAGE_KEYS.PAYER_COUNTER) || '0');
  const nextCounter = counter + 1;
  localStorage.setItem(STORAGE_KEYS.PAYER_COUNTER, nextCounter.toString());

  return `PAY-${nextCounter.toString().padStart(8, '0')}`;
}

/**
 * Register a new payer with sequential ID
 */
export function registerPayerID(params: {
  address: string;
  name: string;
  email: string;
}): PayerID {
  if (typeof window === 'undefined') throw new Error('localStorage not available');

  // Check if already registered
  const existing = getPayerByAddress(params.address);
  if (existing) {
    return existing;
  }

  const payerId = getNextPayerId();
  const payerID: PayerID = {
    address: params.address.toLowerCase(),
    payerId,
    name: params.name,
    email: params.email,
    registeredAt: Date.now(),
  };

  // Store
  const payers = getAllPayers();
  payers.push(payerID);
  localStorage.setItem(STORAGE_KEYS.PAYERS, JSON.stringify(payers));

  return payerID;
}

/**
 * Get payer by blockchain address
 */
export function getPayerByAddress(address: string): PayerID | null {
  if (typeof window === 'undefined') return null;

  const payers = getAllPayers();
  return payers.find(p => p.address.toLowerCase() === address.toLowerCase()) || null;
}

/**
 * Get payer by human-readable ID
 */
export function getPayerById(payerId: string): PayerID | null {
  if (typeof window === 'undefined') return null;

  const payers = getAllPayers();
  return payers.find(p => p.payerId === payerId) || null;
}

/**
 * Get all registered payers
 */
export function getAllPayers(): PayerID[] {
  if (typeof window === 'undefined') return [];

  const data = localStorage.getItem(STORAGE_KEYS.PAYERS);
  return data ? JSON.parse(data) : [];
}

/**
 * Remove a payer from the local ID system
 */
export function removePayer(address: string): boolean {
  if (typeof window === 'undefined') return false;

  const payers = getAllPayers();
  const filteredPayers = payers.filter(p => p.address.toLowerCase() !== address.toLowerCase());

  if (filteredPayers.length === payers.length) {
    return false; // Nothing was removed
  }

  localStorage.setItem(STORAGE_KEYS.PAYERS, JSON.stringify(filteredPayers));
  return true;
}

// ==========================================
// Payee ID Functions
// ==========================================

/**
 * Generate next sequential payee ID
 */
function getNextPayeeId(): string {
  if (typeof window === 'undefined') return 'BUS-000000';

  const counter = parseInt(localStorage.getItem(STORAGE_KEYS.PAYEE_COUNTER) || '0');
  const nextCounter = counter + 1;
  localStorage.setItem(STORAGE_KEYS.PAYEE_COUNTER, nextCounter.toString());

  return `BUS-${nextCounter.toString().padStart(6, '0')}`;
}

/**
 * Register a new payee with sequential ID and business number validation
 */
export function registerPayeeID(params: {
  address: string;
  legalName: string;
  businessNumber: string;
  creditorSchemeId: string;
}): PayeeID {
  if (typeof window === 'undefined') throw new Error('localStorage not available');

  // Check if already registered
  const existing = getPayeeByAddress(params.address);
  if (existing) {
    return existing;
  }

  // Validate business number uniqueness
  const existingBusiness = getPayeeByBusinessNumber(params.businessNumber);
  if (existingBusiness) {
    throw new Error(`Business number ${params.businessNumber} is already registered to ${existingBusiness.legalName}`);
  }

  const payeeId = getNextPayeeId();
  const payeeID: PayeeID = {
    address: params.address.toLowerCase(),
    payeeId,
    businessNumber: params.businessNumber,
    legalName: params.legalName,
    creditorSchemeId: params.creditorSchemeId,
    registeredAt: Date.now(),
  };

  // Store
  const payees = getAllPayees();
  payees.push(payeeID);
  localStorage.setItem(STORAGE_KEYS.PAYEES, JSON.stringify(payees));

  // Update business number index
  updateBusinessNumberIndex(params.businessNumber, params.address);

  return payeeID;
}

/**
 * Update business number index for fast lookup
 */
function updateBusinessNumberIndex(businessNumber: string, address: string) {
  if (typeof window === 'undefined') return;

  const index = getBusinessNumberIndex();
  index[businessNumber] = address.toLowerCase();
  localStorage.setItem(STORAGE_KEYS.BUSINESS_NUMBER_INDEX, JSON.stringify(index));
}

/**
 * Get business number index
 */
function getBusinessNumberIndex(): Record<string, string> {
  if (typeof window === 'undefined') return {};

  const data = localStorage.getItem(STORAGE_KEYS.BUSINESS_NUMBER_INDEX);
  return data ? JSON.parse(data) : {};
}

/**
 * Get payee by blockchain address
 */
export function getPayeeByAddress(address: string): PayeeID | null {
  if (typeof window === 'undefined') return null;

  const payees = getAllPayees();
  return payees.find(p => p.address.toLowerCase() === address.toLowerCase()) || null;
}

/**
 * Get payee by business number
 */
export function getPayeeByBusinessNumber(businessNumber: string): PayeeID | null {
  if (typeof window === 'undefined') return null;

  const payees = getAllPayees();
  return payees.find(p => p.businessNumber === businessNumber) || null;
}

/**
 * Get payee by human-readable ID
 */
export function getPayeeById(payeeId: string): PayeeID | null {
  if (typeof window === 'undefined') return null;

  const payees = getAllPayees();
  return payees.find(p => p.payeeId === payeeId) || null;
}

/**
 * Get all registered payees
 */
export function getAllPayees(): PayeeID[] {
  if (typeof window === 'undefined') return [];

  const data = localStorage.getItem(STORAGE_KEYS.PAYEES);
  return data ? JSON.parse(data) : [];
}

/**
 * Remove a payee from the local ID system
 */
export function removePayee(address: string): boolean {
  if (typeof window === 'undefined') return false;

  const payees = getAllPayees();
  const payeeToRemove = payees.find(p => p.address.toLowerCase() === address.toLowerCase());

  if (!payeeToRemove) {
    return false; // Nothing to remove
  }

  // Remove from payees list
  const filteredPayees = payees.filter(p => p.address.toLowerCase() !== address.toLowerCase());
  localStorage.setItem(STORAGE_KEYS.PAYEES, JSON.stringify(filteredPayees));

  // Remove from business number index
  if (payeeToRemove.businessNumber) {
    const index = getBusinessNumberIndex();
    delete index[payeeToRemove.businessNumber];
    localStorage.setItem(STORAGE_KEYS.BUSINESS_NUMBER_INDEX, JSON.stringify(index));
  }

  return true;
}

// ==========================================
// Mandate ID Functions
// ==========================================

/**
 * Register a new mandate with IDs
 */
export function registerMandateID(params: {
  mandateAddress: string;
  mandateReference: string;
  customerReference?: string;
  payerAddress: string;
  payeeAddress: string;
}): MandateID {
  if (typeof window === 'undefined') throw new Error('localStorage not available');

  const payer = getPayerByAddress(params.payerAddress);
  const payee = getPayeeByAddress(params.payeeAddress);

  const mandateID: MandateID = {
    mandateAddress: params.mandateAddress.toLowerCase(),
    mandateReference: params.mandateReference,
    customerReference: params.customerReference,
    payerAddress: params.payerAddress.toLowerCase(),
    payeeAddress: params.payeeAddress.toLowerCase(),
    payerId: payer?.payerId || 'UNKNOWN',
    payeeId: payee?.payeeId || 'UNKNOWN',
    createdAt: Date.now(),
  };

  // Store
  const mandates = getAllMandates();
  mandates.push(mandateID);
  localStorage.setItem(STORAGE_KEYS.MANDATES, JSON.stringify(mandates));

  return mandateID;
}

/**
 * Get mandate by contract address
 */
export function getMandateByAddress(mandateAddress: string): MandateID | null {
  if (typeof window === 'undefined') return null;

  const mandates = getAllMandates();
  return mandates.find(m => m.mandateAddress.toLowerCase() === mandateAddress.toLowerCase()) || null;
}

/**
 * Get mandate by reference
 */
export function getMandateByReference(mandateReference: string): MandateID | null {
  if (typeof window === 'undefined') return null;

  const mandates = getAllMandates();
  return mandates.find(m => m.mandateReference === mandateReference) || null;
}

/**
 * Get all mandates
 */
export function getAllMandates(): MandateID[] {
  if (typeof window === 'undefined') return [];

  const data = localStorage.getItem(STORAGE_KEYS.MANDATES);
  return data ? JSON.parse(data) : [];
}

/**
 * Get mandates for a payer
 */
export function getMandatesForPayer(payerAddress: string): MandateID[] {
  const mandates = getAllMandates();
  return mandates.filter(m => m.payerAddress.toLowerCase() === payerAddress.toLowerCase());
}

/**
 * Get mandates for a payee
 */
export function getMandatesForPayee(payeeAddress: string): MandateID[] {
  const mandates = getAllMandates();
  return mandates.filter(m => m.payeeAddress.toLowerCase() === payeeAddress.toLowerCase());
}

// ==========================================
// Utility Functions
// ==========================================

/**
 * Clear all stored IDs (for testing/reset)
 */
export function clearAllIDs() {
  if (typeof window === 'undefined') return;

  Object.values(STORAGE_KEYS).forEach(key => {
    localStorage.removeItem(key);
  });
}

/**
 * Export all data (for backup/migration)
 */
export function exportAllData() {
  return {
    payers: getAllPayers(),
    payees: getAllPayees(),
    mandates: getAllMandates(),
    counters: {
      payer: typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.PAYER_COUNTER) : '0',
      payee: typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.PAYEE_COUNTER) : '0',
    },
  };
}

/**
 * Import data (from backup/migration)
 */
export function importAllData(data: any) {
  if (typeof window === 'undefined') return;

  if (data.payers) localStorage.setItem(STORAGE_KEYS.PAYERS, JSON.stringify(data.payers));
  if (data.payees) localStorage.setItem(STORAGE_KEYS.PAYEES, JSON.stringify(data.payees));
  if (data.mandates) localStorage.setItem(STORAGE_KEYS.MANDATES, JSON.stringify(data.mandates));
  if (data.counters) {
    localStorage.setItem(STORAGE_KEYS.PAYER_COUNTER, data.counters.payer || '0');
    localStorage.setItem(STORAGE_KEYS.PAYEE_COUNTER, data.counters.payee || '0');
  }
}
