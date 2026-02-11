/**
 * ID System Migration Tool
 *
 * Syncs existing blockchain registrations with the new ID system
 * Run this to assign IDs to payers/payees registered before the ID system
 */

import { BrowserProvider } from 'ethers';
import { getPayeeDetails, getPayerDetails, getAllPayees } from './web3-directdebit';
import { registerPayeeID, registerPayerID, getPayeeByAddress, getPayerByAddress, exportAllData } from './id-system';

export interface MigrationResult {
  payeesMigrated: number;
  payersScanned: number;
  errors: string[];
  newPayeeIds: { address: string; id: string; legalName: string }[];
}

/**
 * Migrate a single payee by address
 */
export async function migratePayee(
  provider: BrowserProvider,
  payeeAddress: string
): Promise<{ success: boolean; payeeId?: string; error?: string }> {
  try {
    // Check if already has ID
    const existing = getPayeeByAddress(payeeAddress);
    if (existing) {
      return {
        success: true,
        payeeId: existing.payeeId,
      };
    }

    // Fetch blockchain data
    const details = await getPayeeDetails(provider, payeeAddress);

    // Skip if not registered
    if (details.registeredAt === BigInt(0)) {
      return {
        success: false,
        error: 'Not registered on blockchain',
      };
    }

    // Generate and assign ID
    const payeeID = registerPayeeID({
      address: payeeAddress,
      legalName: details.legalName,
      businessNumber: details.businessNumber || `TEMP-${Date.now()}`, // Temporary if missing
      creditorSchemeId: details.creditorSchemeId,
    });

    return {
      success: true,
      payeeId: payeeID.payeeId,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Migrate a single payer by address
 */
export async function migratePayer(
  provider: BrowserProvider,
  payerAddress: string
): Promise<{ success: boolean; payerId?: string; error?: string }> {
  try {
    // Check if already has ID
    const existing = getPayerByAddress(payerAddress);
    if (existing) {
      return {
        success: true,
        payerId: existing.payerId,
      };
    }

    // Fetch blockchain data
    const details = await getPayerDetails(provider, payerAddress);

    // Skip if not registered
    if (details.registeredAt === BigInt(0)) {
      return {
        success: false,
        error: 'Not registered on blockchain',
      };
    }

    // Generate and assign ID
    const payerID = registerPayerID({
      address: payerAddress,
      name: details.name,
      email: details.email,
    });

    return {
      success: true,
      payerId: payerID.payerId,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Scan and migrate all payees from the blockchain
 */
export async function migrateAllPayees(
  provider: BrowserProvider,
  onProgress?: (current: number, total: number) => void
): Promise<MigrationResult> {
  const result: MigrationResult = {
    payeesMigrated: 0,
    payersScanned: 0,
    errors: [],
    newPayeeIds: [],
  };

  try {
    // Fetch all payee addresses from blockchain
    console.log('Fetching all payees from blockchain...');
    const payeeAddresses = await getAllPayees(provider, 0, 1000);
    console.log(`Found ${payeeAddresses.length} payees on blockchain`);

    // Migrate each one
    for (let i = 0; i < payeeAddresses.length; i++) {
      const address = payeeAddresses[i];

      if (onProgress) {
        onProgress(i + 1, payeeAddresses.length);
      }

      const migrationResult = await migratePayee(provider, address);

      if (migrationResult.success && migrationResult.payeeId) {
        result.payeesMigrated++;

        // Get details for reporting
        const payee = getPayeeByAddress(address);
        if (payee) {
          result.newPayeeIds.push({
            address: address,
            id: payee.payeeId,
            legalName: payee.legalName,
          });
        }
      } else if (migrationResult.error) {
        result.errors.push(`${address}: ${migrationResult.error}`);
      }
    }

    console.log('Migration complete:', result);
    return result;
  } catch (error: any) {
    result.errors.push(`Migration failed: ${error.message}`);
    return result;
  }
}

/**
 * Migrate your own wallet (if you're already registered)
 */
export async function migrateMyWallet(
  provider: BrowserProvider,
  myAddress: string
): Promise<{
  payeeId?: string;
  payerId?: string;
  errors: string[];
}> {
  const result: {
    payeeId?: string;
    payerId?: string;
    errors: string[];
  } = {
    errors: [],
  };

  // Try to migrate as payee
  const payeeResult = await migratePayee(provider, myAddress);
  if (payeeResult.success) {
    result.payeeId = payeeResult.payeeId;
    console.log(`✅ Migrated as payee: ${payeeResult.payeeId}`);
  } else if (payeeResult.error && !payeeResult.error.includes('Not registered')) {
    result.errors.push(`Payee migration: ${payeeResult.error}`);
  }

  // Try to migrate as payer
  const payerResult = await migratePayer(provider, myAddress);
  if (payerResult.success) {
    result.payerId = payerResult.payerId;
    console.log(`✅ Migrated as payer: ${payerResult.payerId}`);
  } else if (payerResult.error && !payerResult.error.includes('Not registered')) {
    result.errors.push(`Payer migration: ${payerResult.error}`);
  }

  return result;
}

/**
 * Check if migration is needed
 */
export function needsMigration(): boolean {
  if (typeof window === 'undefined') return false;

  const data = exportAllData();

  // If we have no data at all, we might need to migrate
  return data.payers.length === 0 && data.payees.length === 0;
}

/**
 * Get migration status
 */
export function getMigrationStatus(): {
  hasLocalData: boolean;
  payerCount: number;
  payeeCount: number;
  mandateCount: number;
} {
  if (typeof window === 'undefined') {
    return {
      hasLocalData: false,
      payerCount: 0,
      payeeCount: 0,
      mandateCount: 0,
    };
  }

  const data = exportAllData();

  return {
    hasLocalData: data.payers.length > 0 || data.payees.length > 0,
    payerCount: data.payers.length,
    payeeCount: data.payees.length,
    mandateCount: data.mandates.length,
  };
}
