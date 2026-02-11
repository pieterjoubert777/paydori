import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

/**
 * Admin endpoint to list all registered payers and payees
 */

export async function GET() {
  try {
    // Get all payers
    const { data: payers, error: payerError } = await supabase
      .from('payers')
      .select('payer_id, address, name, email, verified_on_chain, created_at')
      .order('created_at', { ascending: false });

    // Get all payees
    const { data: payees, error: payeeError } = await supabase
      .from('payees')
      .select('payee_id, address, legal_name, business_number, contact_email, verified_on_chain, created_at')
      .order('created_at', { ascending: false });

    if (payerError || payeeError) {
      return NextResponse.json({
        error: 'Failed to fetch users',
        details: { payerError, payeeError }
      }, { status: 500 });
    }

    return NextResponse.json({
      payers: payers || [],
      payerCount: payers?.length || 0,
      payees: payees || [],
      payeeCount: payees?.length || 0
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
