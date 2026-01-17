'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Logo from '@/components/Logo';

interface MigrationStatus {
  sixDigitFormat: number;
  eightDigitFormat: number;
  needsMigration: boolean;
  sqlUpdateRequired: string;
}

interface MigrationResult {
  message: string;
  migrated: number;
  errors: number;
  details?: {
    migrations: { old_id: string; new_id: string }[];
    errors: { id: string; error: string }[];
  };
  note?: string;
}

export default function MigrateIdsPage() {
  const [status, setStatus] = useState<MigrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [migrating, setMigrating] = useState(false);
  const [result, setResult] = useState<MigrationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/migrate-payer-ids');
      const data = await res.json();
      if (res.ok) {
        setStatus(data);
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runMigration = async () => {
    setMigrating(true);
    setResult(null);
    setError(null);

    try {
      const res = await fetch('/api/migrate-payer-ids', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        // Refresh status after migration
        fetchStatus();
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#1a2634', padding: '24px' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '32px' }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <Logo size="sm" />
          </Link>
          <h1 style={{
            fontSize: '28px',
            fontWeight: 'bold',
            color: '#e8e4d9',
            marginTop: '24px',
            marginBottom: '8px'
          }}>
            Payer ID Migration
          </h1>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px' }}>
            Migrate payer IDs from 6-digit to 8-digit format for future scalability
          </p>
        </div>

        {/* Status Card */}
        <div style={{
          background: 'rgba(36, 52, 71, 0.6)',
          border: '1px solid rgba(232, 228, 217, 0.15)',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '24px'
        }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#e8e4d9', marginBottom: '16px' }}>
            Current Status
          </h2>

          {loading ? (
            <div style={{ color: 'rgba(232, 228, 217, 0.7)' }}>Loading...</div>
          ) : status ? (
            <div style={{ display: 'grid', gap: '16px' }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '16px'
              }}>
                <div style={{
                  padding: '16px',
                  background: status.sixDigitFormat > 0 ? 'rgba(255, 152, 0, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                  border: `1px solid ${status.sixDigitFormat > 0 ? 'rgba(255, 152, 0, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
                  borderRadius: '12px'
                }}>
                  <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '4px' }}>
                    6-DIGIT FORMAT (OLD)
                  </div>
                  <div style={{
                    fontSize: '28px',
                    fontWeight: 'bold',
                    color: status.sixDigitFormat > 0 ? '#ffb74d' : '#22c55e'
                  }}>
                    {status.sixDigitFormat}
                  </div>
                  <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(232, 228, 217, 0.5)', marginTop: '4px' }}>
                    PAY-000001
                  </div>
                </div>

                <div style={{
                  padding: '16px',
                  background: 'rgba(34, 197, 94, 0.1)',
                  border: '1px solid rgba(34, 197, 94, 0.3)',
                  borderRadius: '12px'
                }}>
                  <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '4px' }}>
                    8-DIGIT FORMAT (NEW)
                  </div>
                  <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#22c55e' }}>
                    {status.eightDigitFormat}
                  </div>
                  <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(232, 228, 217, 0.5)', marginTop: '4px' }}>
                    PAY-00000001
                  </div>
                </div>
              </div>

              {status.needsMigration ? (
                <div style={{
                  padding: '16px',
                  background: 'rgba(255, 152, 0, 0.1)',
                  border: '1px solid rgba(255, 152, 0, 0.3)',
                  borderRadius: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '20px' }}>⚠️</span>
                    <span style={{ fontWeight: '600', color: '#ffb74d' }}>Migration Required</span>
                  </div>
                  <p style={{ fontSize: '14px', color: 'rgba(232, 228, 217, 0.7)' }}>
                    {status.sixDigitFormat} payer(s) need to be migrated to the new 8-digit format.
                  </p>
                </div>
              ) : (
                <div style={{
                  padding: '16px',
                  background: 'rgba(34, 197, 94, 0.1)',
                  border: '1px solid rgba(34, 197, 94, 0.3)',
                  borderRadius: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>✅</span>
                    <span style={{ fontWeight: '600', color: '#22c55e' }}>All payers are using 8-digit format</span>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Migration Action */}
        {status?.needsMigration && (
          <div style={{
            background: 'rgba(36, 52, 71, 0.6)',
            border: '1px solid rgba(232, 228, 217, 0.15)',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '24px'
          }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#e8e4d9', marginBottom: '16px' }}>
              Run Migration
            </h2>
            <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '16px' }}>
              This will convert all existing payer IDs from PAY-XXXXXX to PAY-00XXXXXX format.
              The migration also updates any references in the mandates table.
            </p>
            <button
              onClick={runMigration}
              disabled={migrating}
              style={{
                padding: '12px 24px',
                background: migrating ? 'rgba(232, 228, 217, 0.3)' : 'linear-gradient(135deg, #4a8f7f 0%, #3d7a6a 100%)',
                border: 'none',
                borderRadius: '8px',
                color: 'white',
                fontWeight: '600',
                cursor: migrating ? 'wait' : 'pointer',
                fontSize: '14px'
              }}
            >
              {migrating ? '⏳ Migrating...' : '🚀 Run Migration'}
            </button>
          </div>
        )}

        {/* Migration Result */}
        {result && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.1)',
            border: '1px solid rgba(34, 197, 94, 0.3)',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '24px'
          }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#22c55e', marginBottom: '16px' }}>
              ✅ Migration Complete
            </h2>
            <p style={{ color: 'rgba(232, 228, 217, 0.9)', fontSize: '14px', marginBottom: '12px' }}>
              Successfully migrated <strong>{result.migrated}</strong> payer ID(s).
            </p>
            {result.errors > 0 && (
              <p style={{ color: '#ff6b6b', fontSize: '14px' }}>
                ⚠️ {result.errors} error(s) occurred during migration.
              </p>
            )}
            {result.details?.migrations && result.details.migrations.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <div style={{ fontSize: '12px', color: 'rgba(232, 228, 217, 0.7)', marginBottom: '8px' }}>
                  Migrations:
                </div>
                <div style={{
                  maxHeight: '150px',
                  overflow: 'auto',
                  background: 'rgba(0, 0, 0, 0.2)',
                  borderRadius: '8px',
                  padding: '12px',
                  fontFamily: 'monospace',
                  fontSize: '12px'
                }}>
                  {result.details.migrations.map((m, i) => (
                    <div key={i} style={{ color: '#e8e4d9' }}>
                      {m.old_id} → {m.new_id}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '24px'
          }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#ff6b6b', marginBottom: '8px' }}>
              ❌ Error
            </h2>
            <p style={{ color: '#fca5a5', fontSize: '14px' }}>{error}</p>
          </div>
        )}

        {/* SQL Instructions */}
        <div style={{
          background: 'rgba(36, 52, 71, 0.6)',
          border: '1px solid rgba(232, 228, 217, 0.15)',
          borderRadius: '16px',
          padding: '24px'
        }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#e8e4d9', marginBottom: '16px' }}>
            📝 Database Function Update
          </h2>
          <p style={{ color: 'rgba(232, 228, 217, 0.7)', fontSize: '14px', marginBottom: '16px' }}>
            After running the migration, update the Supabase database function to generate 8-digit IDs
            for new payers. Run this SQL in the Supabase SQL Editor:
          </p>
          <pre style={{
            background: 'rgba(0, 0, 0, 0.3)',
            borderRadius: '8px',
            padding: '16px',
            overflow: 'auto',
            fontSize: '12px',
            color: '#e8e4d9',
            fontFamily: 'monospace',
            lineHeight: '1.5'
          }}>
{`-- Drop and recreate function for 8-digit payer IDs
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

  -- 8 digits for up to 99,999,999 payers
  RETURN 'PAY-' || LPAD(next_val::TEXT, 8, '0');
END;
$$ LANGUAGE plpgsql;`}
          </pre>
        </div>

        {/* Back Link */}
        <div style={{ marginTop: '32px', textAlign: 'center' }}>
          <Link
            href="/"
            style={{
              color: '#e8e4d9',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
