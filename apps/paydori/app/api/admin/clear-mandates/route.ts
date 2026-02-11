import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

/**
 * Admin endpoint to clear all mandates and related data
 * USE WITH CAUTION - this deletes data!
 *
 * GET: Shows current mandate count
 * POST: Deletes all mandates and payment requests
 */

export async function GET() {
  try {
    // Count mandates
    const { count: mandateCount, error: mandateError } = await supabase
      .from('mandates')
      .select('*', { count: 'exact', head: true });

    // Count payment requests
    const { count: paymentCount, error: paymentError } = await supabase
      .from('payment_requests')
      .select('*', { count: 'exact', head: true });

    // Get mandate details
    const { data: mandates, error: listError } = await supabase
      .from('mandates')
      .select('mandate_address, mandate_reference, payer_id, payee_id, status, created_at')
      .order('created_at', { ascending: false })
      .limit(20);

    if (mandateError || paymentError || listError) {
      return NextResponse.json({
        error: 'Failed to fetch counts',
        details: { mandateError, paymentError, listError }
      }, { status: 500 });
    }

    return NextResponse.json({
      mandateCount: mandateCount || 0,
      paymentRequestCount: paymentCount || 0,
      recentMandates: mandates || [],
      warning: 'Use POST to delete all mandates and payment requests'
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Delete payment requests first (they reference mandates)
    const { error: paymentError, count: paymentCount } = await supabase
      .from('payment_requests')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (paymentError) {
      console.error('Error deleting payment requests:', paymentError);
    }

    // Delete mandates
    const { error: mandateError, count: mandateCount } = await supabase
      .from('mandates')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (mandateError) {
      console.error('Error deleting mandates:', mandateError);
      return NextResponse.json({
        error: 'Failed to delete mandates',
        details: mandateError
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      deleted: {
        mandates: mandateCount || 'all',
        paymentRequests: paymentCount || 'all'
      },
      message: 'All mandates and payment requests have been cleared from the database',
      note: 'Blockchain mandates still exist - they cannot be deleted from the chain'
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
