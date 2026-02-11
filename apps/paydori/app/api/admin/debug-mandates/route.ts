import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { JsonRpcProvider, Contract } from 'ethers';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const RPC_URL = "https://sepolia.base.org";
const DIRECT_DEBIT_REGISTRY = "0xYourRegistryAddress"; // Will be filled from env or hardcoded

const REGISTRY_ABI = [
  "function getPayerMandates(address payer) view returns (address[])",
  "function getPayeeMandates(address payee) view returns (address[])",
  "function getAllMandatesCount() view returns (uint256)",
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const payerAddress = searchParams.get('payer');
  const payeeAddress = searchParams.get('payee');

  try {
    // Get all mandates from database
    const { data: dbMandates, error: dbError } = await supabase
      .from('mandates')
      .select('*')
      .order('created_at', { ascending: false });

    if (dbError) {
      return NextResponse.json({ error: 'Database error', details: dbError }, { status: 500 });
    }

    // Get mandates from blockchain if address provided
    let blockchainMandates: any = null;

    if (payerAddress || payeeAddress) {
      try {
        const provider = new JsonRpcProvider(RPC_URL);

        // Import the actual contract address
        const { DIRECT_DEBIT_CONTRACTS } = await import('@/lib/web3-directdebit');

        const registry = new Contract(
          DIRECT_DEBIT_CONTRACTS.DirectDebitRegistry,
          REGISTRY_ABI,
          provider
        );

        if (payerAddress) {
          const payerMandates = await registry.getPayerMandates(payerAddress);
          blockchainMandates = {
            type: 'payer',
            address: payerAddress,
            mandates: payerMandates
          };
        } else if (payeeAddress) {
          const payeeMandates = await registry.getPayeeMandates(payeeAddress);
          blockchainMandates = {
            type: 'payee',
            address: payeeAddress,
            mandates: payeeMandates
          };
        }

        // Also get total count
        const totalCount = await registry.getAllMandatesCount();
        blockchainMandates.totalMandatesInRegistry = Number(totalCount);
      } catch (err: any) {
        blockchainMandates = { error: err.message };
      }
    }

    return NextResponse.json({
      database: {
        count: dbMandates?.length || 0,
        mandates: dbMandates?.map(m => ({
          id: m.id,
          mandate_address: m.mandate_address,
          mandate_reference: m.mandate_reference,
          payer_id: m.payer_id,
          payee_id: m.payee_id,
          payer_address: m.payer_address,
          payee_address: m.payee_address,
          created_at: m.created_at
        }))
      },
      blockchain: blockchainMandates
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
