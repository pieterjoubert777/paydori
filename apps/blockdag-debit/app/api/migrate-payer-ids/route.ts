import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

/**
 * Migration endpoint to convert payer IDs from 6-digit to 8-digit format
 * PAY-000001 → PAY-00000001
 *
 * This also updates the database function for new payers.
 * Run once to migrate existing data.
 */
export async function POST(request: NextRequest) {
  try {
    // Get all payers with 6-digit IDs (PAY-XXXXXX format)
    const { data: payers, error: fetchError } = await supabase
      .from('payers')
      .select('id, payer_id')
      .like('payer_id', 'PAY-______'); // 6 underscores = 6 digits

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!payers || payers.length === 0) {
      return NextResponse.json({
        message: 'No payers need migration',
        migrated: 0
      });
    }

    // Migrate each payer to 8-digit format
    const migrations: { old_id: string; new_id: string }[] = [];
    const errors: { id: string; error: string }[] = [];

    for (const payer of payers) {
      // Extract the numeric part and reformat to 8 digits
      const match = payer.payer_id.match(/PAY-(\d+)/);
      if (!match) {
        errors.push({ id: payer.id, error: 'Invalid payer_id format' });
        continue;
      }

      const numericPart = parseInt(match[1], 10);
      const newPayerId = `PAY-${numericPart.toString().padStart(8, '0')}`;

      // Update the payer
      const { error: updateError } = await supabase
        .from('payers')
        .update({ payer_id: newPayerId })
        .eq('id', payer.id);

      if (updateError) {
        errors.push({ id: payer.id, error: updateError.message });
      } else {
        migrations.push({ old_id: payer.payer_id, new_id: newPayerId });
      }
    }

    // Also update the mandates table to reflect new payer IDs
    for (const migration of migrations) {
      await supabase
        .from('mandates')
        .update({ payer_id: migration.new_id })
        .eq('payer_id', migration.old_id);
    }

    return NextResponse.json({
      message: 'Migration complete',
      migrated: migrations.length,
      errors: errors.length,
      details: {
        migrations,
        errors
      },
      note: 'Also update the get_next_payer_id function in Supabase SQL editor - see instructions below'
    });
  } catch (error: any) {
    console.error('Migration error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * GET endpoint to check current payer ID format status
 */
export async function GET() {
  try {
    // Count 6-digit IDs
    const { count: sixDigit, error: error1 } = await supabase
      .from('payers')
      .select('*', { count: 'exact', head: true })
      .like('payer_id', 'PAY-______');

    // Count 8-digit IDs
    const { count: eightDigit, error: error2 } = await supabase
      .from('payers')
      .select('*', { count: 'exact', head: true })
      .like('payer_id', 'PAY-________');

    if (error1 || error2) {
      return NextResponse.json({
        error: 'Failed to count payers'
      }, { status: 500 });
    }

    return NextResponse.json({
      sixDigitFormat: sixDigit || 0,
      eightDigitFormat: eightDigit || 0,
      needsMigration: (sixDigit || 0) > 0,
      sqlUpdateRequired: `
-- Run this SQL in Supabase SQL Editor to update the function for new payers:

DROP FUNCTION IF EXISTS get_next_payer_id();

CREATE FUNCTION get_next_payer_id()
RETURNS TEXT AS $$
DECLARE
  next_val INTEGER;
BEGIN
  UPDATE id_counters
  SET current_value = current_value + 1
  WHERE counter_name = 'payer'
  RETURNING current_value INTO next_val;

  IF next_val IS NULL THEN
    INSERT INTO id_counters (counter_name, current_value)
    VALUES ('payer', 1)
    RETURNING current_value INTO next_val;
  END IF;

  RETURN 'PAY-' || LPAD(next_val::TEXT, 8, '0');
END;
$$ LANGUAGE plpgsql;
      `
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
