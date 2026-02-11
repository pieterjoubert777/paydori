import { BrowserProvider, Contract, parseUnits, formatUnits } from 'ethers';

// Direct Debit Contract Addresses (Base Sepolia deployment)
export const DIRECT_DEBIT_CONTRACTS = {
  // Core Contracts
  PayeeRegistry: "0x7ff9813dD346c18674ff2CEa421C5Eb14798824e",
  PayerRegistry: "0x4CE92397a4B17A48cd6626012195f5fB10f51836",
  PriceOracle: "0xCF8A642629311B4a262F803bf13089B4Faa341f9",
  DirectDebitRegistry: "0x16e0Cd751B4F5366fC892F4f7E7C6Dd4BbA5bbBa", // Updated 2026-01-13: Added payer parameter
  AutoSwapPaymentQueue: "0xe8017456FE3e4E9be33B5b6cC4FaA4148Eaf60Ba",

  // Supported Tokens (widely-used, low-fee on Base)
  WETH: "0x4200000000000000000000000000000000000006", // Canonical wETH on Base (displayed as ETH)
  USDC: "0x6F74A75dffc02BaafbDcEDeF4508F2931d0608BE",
  DAI: "0x4BBe9439A8Bb3D2E4762e4163885e2506113A407",
  USDT: "0xF19f4490A7fCCfEf2DaB8199ACDB2Dc1B9027C18",
};

// ABIs
export const PAYEE_REGISTRY_ABI = [
  "function registerPayee(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies)",
  "function verifyPayee(address payee)",
  "function revokePayee(address payee)",
  "function deactivatePayee(address payee)",
  "function isVerifiedPayee(address payee) view returns (bool)",
  "function isActivePayee(address payee) view returns (bool)",
  "function getPayeeDetails(address payee) view returns (tuple(string legalName, string businessNumber, string creditorSchemeId, string contactEmail, address[] acceptedCurrencies, bool isVerified, bool isActive, uint256 registeredAt, uint256 verifiedAt, uint256 updatedAt))",
  "function acceptsCurrency(address payee, address currency) view returns (bool)",
  "function addAcceptedCurrency(address currency)",
  "function removeAcceptedCurrency(address currency)",
  "function getAllPayeesCount() view returns (uint256)",
  "function getAllPayees(uint256 offset, uint256 limit) view returns (address[])",
  "event PayeeRegistered(address indexed payee, string legalName, string businessNumber, uint256 timestamp)",
  "event PayeeVerified(address indexed payee, address indexed verifier, uint256 timestamp)",
  "event PayeeRevoked(address indexed payee, address indexed revoker, uint256 timestamp)",
  "event CurrencyAdded(address indexed payee, address indexed currency, uint256 timestamp)",
  "event CurrencyRemoved(address indexed payee, address indexed currency, uint256 timestamp)",
];

export const PAYER_REGISTRY_ABI = [
  "function registerPayer(string name, string email, string phone, address[] preferredCurrencies, uint256 maxSpendingLimit)",
  "function verifyPayer(address payer, bytes32 kycDataHash)",
  "function revokePayer(address payer)",
  "function suspendPayer(address payer)",
  "function reactivatePayer(address payer)",
  "function isRegisteredPayer(address payer) view returns (bool)",
  "function isVerifiedPayer(address payer) view returns (bool)",
  "function isActivePayer(address payer) view returns (bool)",
  "function getPayerDetails(address payer) view returns (tuple(string name, string email, string phoneNumber, uint8 payerType, string businessNumber, string taxId, address[] preferredCurrencies, uint256 defaultCreditLimit, uint8 status, bool isActive, uint256 registeredAt, uint256 verifiedAt, uint256 lastUpdatedAt, bytes32 kycDataHash))",
  "function setSpendingLimit(address currency, uint256 dailyLimit, uint256 monthlyLimit, uint256 totalLimit)",
  "function getSpendingLimit(address payer, address currency) view returns (tuple(uint256 dailyLimit, uint256 monthlyLimit, uint256 totalLimit, uint256 dailySpent, uint256 monthlySpent, uint256 totalSpent, uint256 lastDailyReset, uint256 lastMonthlyReset))",
  "function recordPayment(address payer, address currency, uint256 amount)",
  "function updatePreferredCurrencies(address[] currencies)",
  "function updateEmail(string email)",
  "function updatePhoneNumber(string phoneNumber)",
  "event PayerRegistered(address indexed payer, string name, uint8 payerType, uint256 timestamp)",
  "event PayerVerified(address indexed payer, address indexed verifier, bytes32 kycDataHash, uint256 timestamp)",
  "event PayerRevoked(address indexed payer, address indexed revoker, uint256 timestamp)",
  "event PayerSuspended(address indexed payer, address indexed suspender, uint256 timestamp)",
  "event PayerReactivated(address indexed payer, address indexed reactivator, uint256 timestamp)",
  "event SpendingLimitSet(address indexed payer, address indexed currency, uint256 dailyLimit, uint256 monthlyLimit, uint256 totalLimit, uint256 timestamp)",
  "event PaymentRecorded(address indexed payer, address indexed currency, uint256 amount, uint256 dailySpent, uint256 monthlySpent, uint256 totalSpent, uint256 timestamp)",
  "event PreferredCurrenciesUpdated(address indexed payer, address[] currencies, uint256 timestamp)",
];

export const DIRECT_DEBIT_REGISTRY_ABI = [
  "function createMandate(address payer, address payee, uint8 mandateType, uint256 collectionAmount, uint256 maxAmount, string baseCurrency, address[] allowedCurrencies, uint256 startDate, uint256 endDate, uint8 paymentDay, uint8 periodUnit, uint8 periodType, uint256 firstPaymentDate, uint256 firstPaymentAmount, uint256 onceOffPaymentDate, uint8 txType, string creditorSchemeId, string mandateReference, string mac) returns (address)",
  "function getAllMandatesCount() view returns (uint256)",
  "function getAllMandates(uint256 offset, uint256 limit) view returns (address[])",
  "function getPayerMandates(address payer) view returns (address[])",
  "function getPayerMandatesCount(address payer) view returns (uint256)",
  "function getPayeeMandates(address payee) view returns (address[])",
  "function getPayeeMandatesCount(address payee) view returns (uint256)",
  "function getMandateByReference(string mandateRef) view returns (address)",
  "event MandateCreated(address indexed mandate, address indexed payer, address indexed payee, string mandateReference, uint256 timestamp)",
];

export const MANDATE_ABI = [
  "function authorizePayer()",
  "function suspend()",
  "function cancel()",
  "function getMandateDetails() view returns (tuple(address payer, address payee, string baseCurrency, address[] allowedCurrencies, uint256 collectionAmount, uint256 maxAmount, uint256 startDate, uint256 endDate, uint8 mandateType, uint8 paymentDay, uint8 periodUnit, uint8 periodType, uint256 firstPaymentDate, uint256 firstPaymentAmount, uint256 onceOffPaymentDate, uint8 status, uint8 txType, string creditorSchemeId, string mandateReference, string mac, uint256 version, uint256 createdAt, uint256 updatedAt, uint256 activatedAt, address authorizedBy, uint256 authorizedAt))",
  "function isActive() view returns (bool)",
  "function canExecutePayment(uint256 amount, uint256 actionDate) view returns (bool)",
  "function totalCollected() view returns (uint256)",
  "function lastPaymentDate() view returns (uint256)",
  "function getVersion(uint256 versionNumber) view returns (tuple(uint256 version, uint256 effectiveFrom, uint256 maxAmount, uint256 collectionAmount, address[] allowedCurrencies, uint8 paymentDay, uint8 periodUnit, uint8 periodType, uint256 endDate, string amendmentReason, address amendedBy))",
  "event MandateAuthorized(address indexed payer, uint256 timestamp)",
  "event MandateSuspended(address indexed payer, uint256 timestamp)",
  "event MandateCancelled(address indexed payer, uint256 timestamp)",
];

export const PAYMENT_REQUEST_QUEUE_ABI = [
  "function submitPaymentRequest(address mandateAddress, uint256 amount, uint256 actionDate, string description, string endToEndId) returns (uint256)",
  "function executePayment(uint256 paymentId)",
  "function executeDuePayments()",
  "function executeDuePaymentsForMandate(address mandateAddress)",
  "function cancelPaymentRequest(uint256 paymentId, string reason)",
  "function returnPayment(uint256 paymentId, string reasonCode)",
  "function getPaymentDetails(uint256 paymentId) view returns (tuple(uint256 id, address mandateAddress, address payee, address payer, uint256 amount, uint256 actionDate, uint256 submittedAt, uint256 executedAt, address executedCurrency, uint256 executedAmount, uint256 exchangeRate, uint8 status, uint8 sequenceType, string description, string endToEndId, string returnReason, string failureReason))",
  "function getPaymentStatus(uint256 paymentId) view returns (uint8)",
  "function getAllPaymentIds() view returns (uint256[])",
  "function getPendingPaymentsCount() view returns (uint256)",
  "function getDuePayments() view returns (uint256[])",
  "function getPaymentsForMandate(address mandateAddress) view returns (uint256[])",
  "function getPaymentsForPayee(address payee) view returns (uint256[])",
  "function getPaymentsForPayer(address payer) view returns (uint256[])",
  "function nextPaymentId() view returns (uint256)",
  "event PaymentSubmitted(uint256 indexed paymentId, address indexed mandate, address indexed payee, uint256 amount, uint256 actionDate, string endToEndId)",
  "event PaymentExecuted(uint256 indexed paymentId, address indexed mandate, address indexed currency, uint256 fiatAmount, uint256 tokenAmount, uint256 exchangeRate, uint256 timestamp)",
  "event PaymentFailed(uint256 indexed paymentId, address indexed mandate, string reason, uint256 timestamp)",
];

// Enums
export enum MandateType {
  RECURRING = 0,
  ONCE_OFF = 1,
}

export enum MandateStatus {
  PENDING = 0,
  ACTIVE = 1,
  SUSPENDED = 2,
  CANCELLED = 3,
}

export enum PeriodType {
  DAY = 0,
  WEEK = 1,
  MONTH = 2,
  YEAR = 3,
}

export enum TransactionType {
  TT1 = 0,  // Recurring, no max amount check
  TT2 = 1,  // Recurring, max amount check
  TT3 = 2,  // Variable amount, requires pre-notification
  TT4 = 3,  // Authenticated collection
}

export enum PaymentStatus {
  PENDING = 0,
  PROCESSING = 1,
  EXECUTED = 2,
  FAILED = 3,
  CANCELLED = 4,
  RETURNED = 5,
}

export enum PayerType {
  INDIVIDUAL = 0,
  BUSINESS = 1,
}

export enum PayerStatus {
  UNVERIFIED = 0,
  PENDING = 1,
  VERIFIED = 2,
  REJECTED = 3,
  SUSPENDED = 4,
}

export enum SequenceType {
  FRST = 0,  // First payment for mandate
  RCUR = 1,  // Recurring payment
  FNAL = 2,  // Final payment (auto-cancel mandate)
  OOFF = 3,  // One-off payment
}

// Type definitions
export interface PayeeDetails {
  legalName: string;
  businessNumber: string;
  creditorSchemeId: string;
  contactEmail: string;
  acceptedCurrencies: string[];
  isVerified: boolean;
  isActive: boolean;
  registeredAt: bigint;
  verifiedAt: bigint;
  updatedAt: bigint;
}

export interface PayerDetails {
  name: string;
  email: string;
  phone: string;
  payerType: PayerType;
  preferredCurrencies: string[];
  maxSpendingLimit: bigint;
  status: PayerStatus;
  kycDataHash: string;
  registeredAt: bigint;
  verifiedAt: bigint;
  updatedAt: bigint;
}

export interface SpendingLimit {
  dailyLimit: bigint;
  monthlyLimit: bigint;
  totalLimit: bigint;
  dailySpent: bigint;
  monthlySpent: bigint;
  totalSpent: bigint;
  lastDailyReset: bigint;
  lastMonthlyReset: bigint;
}

export interface MandateDetails {
  payer: string;
  payee: string;
  baseCurrency: string;
  allowedCurrencies: string[];
  collectionAmount: bigint;
  maxAmount: bigint;
  startDate: bigint;
  endDate: bigint;
  mandateType: MandateType;
  paymentDay: number;
  periodUnit: number;
  periodType: PeriodType;
  firstPaymentDate: bigint;
  firstPaymentAmount: bigint;
  onceOffPaymentDate: bigint;
  status: MandateStatus;
  txType: TransactionType;
  creditorSchemeId: string;
  mandateReference: string;
  mac: string;
  version: bigint;
  createdAt: bigint;
  updatedAt: bigint;
  activatedAt: bigint;
  authorizedBy: string;
  authorizedAt: bigint;
}

export interface PaymentRequestDetails {
  id: bigint;
  mandateAddress: string;
  payee: string;
  payer: string;
  amount: bigint;
  actionDate: bigint;
  submittedAt: bigint;
  executedAt: bigint;
  executedCurrency: string;
  executedAmount: bigint;
  exchangeRate: bigint;
  status: PaymentStatus;
  sequenceType: SequenceType;
  description: string;
  endToEndId: string;
  returnReason: string;
  failureReason: string;
}

// ==========================================
// PayeeRegistry Functions
// ==========================================

/**
 * Register as a payee (creditor)
 */
export async function registerPayee(
  signer: any,
  legalName: string,
  businessNumber: string,
  contactEmail: string,
  acceptedCurrencies: string[]
) {
  try {
    const registry = new Contract(
      DIRECT_DEBIT_CONTRACTS.PayeeRegistry,
      PAYEE_REGISTRY_ABI,
      signer
    );

    const tx = await registry.registerPayee(
      legalName,
      businessNumber,
      '',  // creditorSchemeId - empty string for compatibility with contract
      contactEmail,
      acceptedCurrencies
    );
    const receipt = await tx.wait();

    return receipt;
  } catch (error: any) {
    console.error('Error registering payee:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    if (error.message?.includes('Already registered')) {
      throw new Error('This address is already registered as a payee.');
    }
    throw new Error(`Registration failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Check if an address is a verified payee
 */
export async function isVerifiedPayee(
  provider: BrowserProvider,
  payeeAddress: string
): Promise<boolean> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayeeRegistry,
    PAYEE_REGISTRY_ABI,
    provider
  );

  return await registry.isVerifiedPayee(payeeAddress);
}

/**
 * Get payee details
 */
export async function getPayeeDetails(
  provider: BrowserProvider,
  payeeAddress: string
): Promise<PayeeDetails> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayeeRegistry,
    PAYEE_REGISTRY_ABI,
    provider
  );

  try {
    const details = await registry.getPayeeDetails(payeeAddress);

    return {
      legalName: details[0],
      businessNumber: details[1],
      creditorSchemeId: details[2],
      contactEmail: details[3],
      acceptedCurrencies: details[4],
      isVerified: details[5],
      isActive: details[6],
      registeredAt: details[7],
      verifiedAt: details[8],
      updatedAt: details[9],
    };
  } catch (error: any) {
    console.error('[getPayeeDetails] Error fetching payee details:', error);
    // Return default/empty payee details for unregistered addresses
    return {
      legalName: '',
      businessNumber: '',
      creditorSchemeId: '',
      contactEmail: '',
      acceptedCurrencies: [],
      isVerified: false,
      isActive: false,
      registeredAt: 0n,
      verifiedAt: 0n,
      updatedAt: 0n,
    };
  }
}

/**
 * Get all registered payees (paginated)
 */
export async function getAllPayees(
  provider: BrowserProvider,
  offset: number = 0,
  limit: number = 100
): Promise<string[]> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayeeRegistry,
    PAYEE_REGISTRY_ABI,
    provider
  );

  const count = await registry.getAllPayeesCount();
  if (count === BigInt(0)) return [];

  return await registry.getAllPayees(offset, limit);
}

// ==========================================
// PayerRegistry Functions
// ==========================================

/**
 * Register a new payer
 */
export async function registerPayer(
  signer: any,
  params: {
    name: string;
    email: string;
    phone: string;
    preferredCurrencies: string[];
    maxSpendingLimit: bigint;
  }
) {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    signer
  );

  const tx = await registry.registerPayer(
    params.name,
    params.email,
    params.phone,
    params.preferredCurrencies,
    params.maxSpendingLimit
  );

  const receipt = await tx.wait();
  return { tx, receipt };
}

/**
 * Check if payer is registered
 */
export async function isRegisteredPayer(
  provider: BrowserProvider,
  address: string
): Promise<boolean> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    provider
  );

  return await registry.isRegisteredPayer(address);
}

/**
 * Check if payer is verified
 */
export async function isVerifiedPayer(
  provider: BrowserProvider,
  address: string
): Promise<boolean> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    provider
  );

  return await registry.isVerifiedPayer(address);
}

/**
 * Check if payer is active
 */
export async function isActivePayer(
  provider: BrowserProvider,
  address: string
): Promise<boolean> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    provider
  );

  return await registry.isActivePayer(address);
}

/**
 * Get payer details
 */
export async function getPayerDetails(
  provider: BrowserProvider,
  address: string
): Promise<PayerDetails> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    provider
  );

  try {
    const details = await registry.getPayerDetails(address);

    return {
      name: details[0],
      email: details[1],
      phone: details[2],
      payerType: details[3],
      // details[4] = businessNumber (skip)
      // details[5] = taxId (skip)
      preferredCurrencies: details[6],  // FIXED: was 4, now 6
      maxSpendingLimit: details[7],     // FIXED: was 5, now 7
      status: details[8],                // FIXED: was 6, now 8
      // details[9] = isActive (skip)
      kycDataHash: details[13],          // FIXED: was 7, now 13
      registeredAt: details[10],         // FIXED: was 8, now 10
      verifiedAt: details[11],           // FIXED: was 9, now 11
      updatedAt: details[12],            // FIXED: was 10, now 12
    };
  } catch (error: any) {
    console.error('[getPayerDetails] Error fetching payer details:', error);
    // Return default/empty payer details for unregistered addresses
    return {
      name: '',
      email: '',
      phone: '',
      payerType: PayerType.INDIVIDUAL,
      preferredCurrencies: [],
      maxSpendingLimit: 0n,
      status: PayerStatus.UNVERIFIED,
      kycDataHash: '',
      registeredAt: 0n,
      verifiedAt: 0n,
      updatedAt: 0n,
    };
  }
}

/**
 * Set spending limits for a currency
 */
export async function setSpendingLimit(
  signer: any,
  params: {
    currency: string;
    dailyLimit: bigint;
    monthlyLimit: bigint;
    totalLimit: bigint;
  }
) {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    signer
  );

  const tx = await registry.setSpendingLimit(
    params.currency,
    params.dailyLimit,
    params.monthlyLimit,
    params.totalLimit
  );

  const receipt = await tx.wait();
  return { tx, receipt };
}

/**
 * Get spending limits for a currency
 */
export async function getSpendingLimit(
  provider: BrowserProvider,
  payerAddress: string,
  currencyAddress: string
): Promise<SpendingLimit> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    provider
  );

  const limits = await registry.getSpendingLimit(payerAddress, currencyAddress);

  return {
    dailyLimit: limits[0],
    monthlyLimit: limits[1],
    totalLimit: limits[2],
    dailySpent: limits[3],
    monthlySpent: limits[4],
    totalSpent: limits[5],
    lastDailyReset: limits[6],
    lastMonthlyReset: limits[7],
  };
}

/**
 * Update preferred currencies (replaces entire array)
 */
export async function updatePreferredCurrencies(signer: any, currencies: string[]) {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    signer
  );

  const tx = await registry.updatePreferredCurrencies(currencies);
  const receipt = await tx.wait();
  return { tx, receipt };
}

/**
 * Update payer email address
 */
export async function updatePayerEmail(signer: any, email: string) {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    signer
  );

  const tx = await registry.updateEmail(email);
  const receipt = await tx.wait();
  return { tx, receipt };
}

/**
 * Update payer phone number
 */
export async function updatePayerPhone(signer: any, phoneNumber: string) {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.PayerRegistry,
    PAYER_REGISTRY_ABI,
    signer
  );

  const tx = await registry.updatePhoneNumber(phoneNumber);
  const receipt = await tx.wait();
  return { tx, receipt };
}

// ==========================================
// DirectDebitRegistry Functions (V2)
// ==========================================

/**
 * Create a new direct debit mandate
 */
export async function createMandate(
  signer: any,
  params: {
    payer: string;
    payee: string;
    mandateType: MandateType;
    collectionAmount: string; // In fiat currency (USD, ZAR, etc.) with decimals
    maxAmount: string;
    baseCurrency: string; // e.g., "USD", "ZAR"
    allowedCurrencies: string[]; // ERC20 token addresses
    startDate: Date;
    endDate: Date | null;
    paymentDay?: number; // Day of month (1-31) for RECURRING
    periodUnit?: number; // Number of periods (e.g., "every 1 month")
    periodType?: PeriodType; // DAY, WEEK, MONTH, YEAR
    firstPaymentDate?: Date; // Optional different first payment date
    firstPaymentAmount?: string; // Optional different first payment amount
    onceOffPaymentDate?: Date; // For ONCE_OFF mandates
    txType: TransactionType;
    creditorSchemeId: string;
    mandateReference: string;
    mac: string;
  }
) {
  try {
    // Use DirectDebitRegistry (with payer verification)
    const registry = new Contract(
      DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry,
      DIRECT_DEBIT_REGISTRY_ABI,
      signer
    );

    // Convert fiat amounts to 8 decimals (standard for fiat)
    const collectionAmountFiat = parseUnits(params.collectionAmount, 8);
    const maxAmountFiat = parseUnits(params.maxAmount, 8);
    const startDateUnix = Math.floor(params.startDate.getTime() / 1000);
    const endDateUnix = params.endDate ? Math.floor(params.endDate.getTime() / 1000) : 0;

    const firstPaymentDateUnix = params.firstPaymentDate
      ? Math.floor(params.firstPaymentDate.getTime() / 1000)
      : 0;
    const firstPaymentAmountFiat = params.firstPaymentAmount
      ? parseUnits(params.firstPaymentAmount, 8)
      : 0;
    const onceOffPaymentDateUnix = params.onceOffPaymentDate
      ? Math.floor(params.onceOffPaymentDate.getTime() / 1000)
      : 0;

    const tx = await registry.createMandate(
      params.payer,
      params.payee,
      params.mandateType,
      collectionAmountFiat,
      maxAmountFiat,
      params.baseCurrency,
      params.allowedCurrencies,
      startDateUnix,
      endDateUnix,
      params.paymentDay || 0,
      params.periodUnit || 0,
      params.periodType || PeriodType.MONTH,
      firstPaymentDateUnix,
      firstPaymentAmountFiat,
      onceOffPaymentDateUnix,
      params.txType,
      params.creditorSchemeId,
      params.mandateReference,
      params.mac
    );

    const receipt = await tx.wait();

    // Extract mandate address from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = registry.interface.parseLog(log);
        return parsed?.name === 'MandateCreated';
      } catch {
        return false;
      }
    });

    let mandateAddress = null;
    if (event) {
      const parsed = registry.interface.parseLog(event);
      mandateAddress = parsed?.args[0]; // First argument is mandate address
    }

    return { receipt, mandateAddress };
  } catch (error: any) {
    console.error('Error creating mandate:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    if (error.message?.includes('Payee not verified')) {
      throw new Error('The payee must be verified before creating a mandate.');
    }
    if (error.message?.includes('Reference exists')) {
      throw new Error('A mandate with this reference already exists.');
    }
    throw new Error(`Mandate creation failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Get all mandates for a payer
 */
export async function getPayerMandates(
  provider: BrowserProvider,
  payerAddress: string
): Promise<string[]> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry,
    DIRECT_DEBIT_REGISTRY_ABI,
    provider
  );

  return await registry.getPayerMandates(payerAddress);
}

/**
 * Get all mandates for a payee
 */
export async function getPayeeMandates(
  provider: BrowserProvider,
  payeeAddress: string
): Promise<string[]> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry,
    DIRECT_DEBIT_REGISTRY_ABI,
    provider
  );

  return await registry.getPayeeMandates(payeeAddress);
}

/**
 * Get mandate by reference
 */
export async function getMandateByReference(
  provider: BrowserProvider,
  mandateReference: string
): Promise<string> {
  const registry = new Contract(
    DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry,
    DIRECT_DEBIT_REGISTRY_ABI,
    provider
  );

  return await registry.getMandateByReference(mandateReference);
}

// ==========================================
// DirectDebitMandate Functions
// ==========================================

/**
 * Get mandate details
 */
export async function getMandateDetails(
  provider: BrowserProvider,
  mandateAddress: string
): Promise<MandateDetails> {
  const mandate = new Contract(mandateAddress, MANDATE_ABI, provider);
  const details = await mandate.getMandateDetails();

  return {
    payer: details[0],
    payee: details[1],
    baseCurrency: details[2],
    allowedCurrencies: details[3],
    collectionAmount: details[4],
    maxAmount: details[5],
    startDate: details[6],
    endDate: details[7],
    mandateType: details[8],
    paymentDay: details[9],
    periodUnit: details[10],
    periodType: details[11],
    firstPaymentDate: details[12],
    firstPaymentAmount: details[13],
    onceOffPaymentDate: details[14],
    status: details[15],
    txType: details[16],
    creditorSchemeId: details[17],
    mandateReference: details[18],
    mac: details[19],
    version: details[20],
    createdAt: details[21],
    updatedAt: details[22],
    activatedAt: details[23],
    authorizedBy: details[24],
    authorizedAt: details[25],
  };
}

/**
 * Authorize a mandate (payer only) - replaces "activate"
 */
export async function authorizeMandate(signer: any, mandateAddress: string) {
  try {
    const mandate = new Contract(mandateAddress, MANDATE_ABI, signer);
    const tx = await mandate.authorizePayer();
    return await tx.wait();
  } catch (error: any) {
    console.error('Error authorizing mandate:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    throw new Error(`Authorization failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Suspend a mandate (payer only)
 */
export async function suspendMandate(signer: any, mandateAddress: string) {
  try {
    const mandate = new Contract(mandateAddress, MANDATE_ABI, signer);
    const tx = await mandate.suspend();
    return await tx.wait();
  } catch (error: any) {
    console.error('Error suspending mandate:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    throw new Error(`Suspension failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Cancel a mandate (payer or payee)
 */
export async function cancelMandate(signer: any, mandateAddress: string) {
  try {
    console.log('[cancelMandate] Starting cancellation for mandate:', mandateAddress);
    const mandate = new Contract(mandateAddress, MANDATE_ABI, signer);

    console.log('[cancelMandate] Sending cancel transaction...');
    const tx = await mandate.cancel();
    console.log('[cancelMandate] Transaction sent:', tx.hash);

    console.log('[cancelMandate] Waiting for confirmation...');
    const receipt = await tx.wait();
    console.log('[cancelMandate] Transaction confirmed:', {
      hash: receipt.hash,
      status: receipt.status,
      blockNumber: receipt.blockNumber
    });

    if (receipt.status === 0) {
      throw new Error('Transaction reverted on-chain');
    }

    return receipt;
  } catch (error: any) {
    console.error('[cancelMandate] Error:', error);
    console.error('[cancelMandate] Error details:', {
      message: error.message,
      code: error.code,
      reason: error.reason,
      data: error.data
    });

    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }

    // Check for specific revert reasons
    if (error.reason) {
      throw new Error(`Cancellation failed: ${error.reason}`);
    }
    if (error.data?.message) {
      throw new Error(`Cancellation failed: ${error.data.message}`);
    }

    throw new Error(`Cancellation failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

// ==========================================
// PaymentRequestQueue Functions
// ==========================================

/**
 * Submit a payment request (payee only)
 */
export async function submitPaymentRequest(
  signer: any,
  params: {
    mandateAddress: string;
    amount: string;
    actionDate: Date;
    description: string;
    endToEndId: string;
  }
) {
  try {
    const queue = new Contract(
      DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
      PAYMENT_REQUEST_QUEUE_ABI,
      signer
    );

    const amountWei = parseUnits(params.amount, 18);
    const actionDateUnix = Math.floor(params.actionDate.getTime() / 1000);

    const tx = await queue.submitPaymentRequest(
      params.mandateAddress,
      amountWei,
      actionDateUnix,
      params.description,
      params.endToEndId
    );

    const receipt = await tx.wait();

    // Extract payment ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = queue.interface.parseLog(log);
        return parsed?.name === 'PaymentSubmitted';
      } catch {
        return false;
      }
    });

    let paymentId = null;
    if (event) {
      const parsed = queue.interface.parseLog(event);
      paymentId = parsed?.args[0]; // First argument is payment ID
    }

    return { receipt, paymentId };
  } catch (error: any) {
    console.error('Error submitting payment request:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    throw new Error(`Payment submission failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Execute due payments
 */
export async function executeDuePayments(signer: any) {
  try {
    const queue = new Contract(
      DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
      PAYMENT_REQUEST_QUEUE_ABI,
      signer
    );

    const tx = await queue.executeDuePayments();
    return await tx.wait();
  } catch (error: any) {
    console.error('Error executing payments:', error);
    if (error.message?.includes('user rejected') || error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction cancelled by user.');
    }
    throw new Error(`Payment execution failed: ${error.shortMessage || error.message || 'Unknown error'}`);
  }
}

/**
 * Get payment details
 */
export async function getPaymentDetails(
  provider: BrowserProvider,
  paymentId: number
): Promise<PaymentRequestDetails> {
  const queue = new Contract(
    DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
    PAYMENT_REQUEST_QUEUE_ABI,
    provider
  );

  const details = await queue.getPaymentDetails(paymentId);

  return {
    id: details[0],
    mandateAddress: details[1],
    payee: details[2],
    payer: details[3],
    amount: details[4],
    actionDate: details[5],
    submittedAt: details[6],
    executedAt: details[7],
    executedCurrency: details[8],
    executedAmount: details[9],
    exchangeRate: details[10],
    status: details[11],
    sequenceType: details[12],
    description: details[13],
    endToEndId: details[14],
    returnReason: details[15],
    failureReason: details[16],
  };
}

/**
 * Get due payments
 */
export async function getDuePayments(provider: BrowserProvider): Promise<bigint[]> {
  const queue = new Contract(
    DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
    PAYMENT_REQUEST_QUEUE_ABI,
    provider
  );

  return await queue.getDuePayments();
}

/**
 * Get payments for a payer
 */
export async function getPaymentsForPayer(
  provider: BrowserProvider,
  payerAddress: string
): Promise<bigint[]> {
  const queue = new Contract(
    DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
    PAYMENT_REQUEST_QUEUE_ABI,
    provider
  );

  return await queue.getPaymentsForPayer(payerAddress);
}

/**
 * Get payments for a payee
 */
export async function getPaymentsForPayee(
  provider: BrowserProvider,
  payeeAddress: string
): Promise<bigint[]> {
  const queue = new Contract(
    DIRECT_DEBIT_CONTRACTS.AutoSwapPaymentQueue,
    PAYMENT_REQUEST_QUEUE_ABI,
    provider
  );

  return await queue.getPaymentsForPayee(payeeAddress);
}

// ==========================================
// Utility Functions
// ==========================================

/**
 * Format mandate status to human-readable string
 */
export function formatMandateStatus(status: MandateStatus | number | bigint): string {
  // Convert bigint to number for comparison (smart contract returns bigint)
  const s = typeof status === 'bigint' ? Number(status) : status;

  switch (s) {
    case MandateStatus.PENDING:
      return 'Pending';
    case MandateStatus.ACTIVE:
      return 'Active';
    case MandateStatus.SUSPENDED:
      return 'Suspended';
    case MandateStatus.CANCELLED:
      return 'Cancelled';
    default:
      return 'Unknown';
  }
}

/**
 * Format payment status to human-readable string
 */
export function formatPaymentStatus(status: PaymentStatus): string {
  switch (status) {
    case PaymentStatus.PENDING:
      return 'Pending';
    case PaymentStatus.EXECUTED:
      return 'Executed';
    case PaymentStatus.FAILED:
      return 'Failed';
    case PaymentStatus.CANCELLED:
      return 'Cancelled';
    case PaymentStatus.RETURNED:
      return 'Returned';
    default:
      return 'Unknown';
  }
}

/**
 * Format transaction type to human-readable string
 */
export function formatTransactionType(txType: TransactionType | number | bigint): string {
  // Convert bigint to number for comparison (smart contract returns bigint)
  const tt = typeof txType === 'bigint' ? Number(txType) : txType;

  switch (tt) {
    case TransactionType.TT1:
      return 'TT1 - Recurring (No Max Check)';
    case TransactionType.TT2:
      return 'TT2 - Recurring (Max Check)';
    case TransactionType.TT3:
      return 'TT3 - Variable (Pre-notification)';
    case TransactionType.TT4:
      return 'TT4 - Authenticated Collection';
    default:
      return 'Unknown';
  }
}

/**
 * Format mandate type to human-readable string
 */
export function formatMandateType(mandateType: MandateType | number | bigint): string {
  // Convert bigint to number for comparison (smart contract returns bigint)
  const mt = typeof mandateType === 'bigint' ? Number(mandateType) : mandateType;

  switch (mt) {
    case MandateType.RECURRING:
      return 'Recurring';
    case MandateType.ONCE_OFF:
      return 'Once-off';
    default:
      return 'Unknown';
  }
}

/**
 * Format period type to human-readable string
 */
export function formatPeriodType(periodType: PeriodType | number | bigint): string {
  // Convert bigint to number for comparison (smart contract returns bigint)
  const pt = typeof periodType === 'bigint' ? Number(periodType) : periodType;

  switch (pt) {
    case PeriodType.DAY:
      return 'Day';
    case PeriodType.WEEK:
      return 'Week';
    case PeriodType.MONTH:
      return 'Month';
    case PeriodType.YEAR:
      return 'Year';
    default:
      return 'Unknown';
  }
}
