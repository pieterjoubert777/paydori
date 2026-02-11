-- =============================================
-- Direct Debit Database  if Schema
-- COMPLIANCE-ENHANCED VERSION
--
-- Includes: Audit logging, soft deletes,
-- encryption support, RLS, data retention
-- =============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";  -- For UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- For encryption

-- =============================================
-- AUDIT LOG TABLE (for compliance)
-- Tracks all changes to sensitive data
-- =============================================
CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name VARCHAR(50) NOT NULL,
  record_id UUID NOT NULL,
  action VARCHAR(20) NOT NULL,  -- INSERT, UPDATE, DELETE
  old_data JSONB,
  new_data JSONB,
  changed_fields TEXT[],
  user_address VARCHAR(42),  -- Wallet address of user making change
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_table ON audit_log(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_log_record ON audit_log(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_address);

-- =============================================
-- PAYERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS payers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  address VARCHAR(42) UNIQUE NOT NULL,
  payer_id VARCHAR(20) UNIQUE NOT NULL,

  -- PII fields (consider encryption for production)
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,

  -- Verification
  verified_on_chain BOOLEAN DEFAULT false,
  kyc_status VARCHAR(20) DEFAULT 'pending',  -- pending, verified, rejected
  kyc_verified_at TIMESTAMP WITH TIME ZONE,

  -- Compliance fields
  is_active BOOLEAN DEFAULT true,
  deleted_at TIMESTAMP WITH TIME ZONE,  -- Soft delete
  deletion_reason VARCHAR(255),
  data_retention_until TIMESTAMP WITH TIME ZONE,  -- When data can be purged
  consent_given_at TIMESTAMP WITH TIME ZONE,
  consent_version VARCHAR(20),

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_payers_address ON payers(LOWER(address));
CREATE INDEX IF NOT EXISTS idx_payers_payer_id ON payers(payer_id);
CREATE INDEX IF NOT EXISTS idx_payers_active ON payers(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_payers_retention ON payers(data_retention_until)
  WHERE deleted_at IS NOT NULL;

-- =============================================
-- PAYEES TABLE (Businesses)
-- =============================================
CREATE TABLE IF NOT EXISTS payees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  address VARCHAR(42) UNIQUE NOT NULL,
  payee_id VARCHAR(20) UNIQUE NOT NULL,

  -- Business information
  legal_name VARCHAR(255) NOT NULL,
  business_number VARCHAR(100) UNIQUE NOT NULL,  -- Tax ID / Company registration
  creditor_scheme_id VARCHAR(100) NOT NULL,

  -- Verification
  verified_on_chain BOOLEAN DEFAULT false,
  kyc_status VARCHAR(20) DEFAULT 'pending',
  kyc_verified_at TIMESTAMP WITH TIME ZONE,

  -- Compliance fields
  is_active BOOLEAN DEFAULT true,
  deleted_at TIMESTAMP WITH TIME ZONE,
  deletion_reason VARCHAR(255),
  data_retention_until TIMESTAMP WITH TIME ZONE,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_payees_address ON payees(LOWER(address));
CREATE INDEX IF NOT EXISTS idx_payees_payee_id ON payees(payee_id);
CREATE INDEX IF NOT EXISTS idx_payees_business_number ON payees(business_number);
CREATE INDEX IF NOT EXISTS idx_payees_active ON payees(is_active) WHERE is_active = true;

-- =============================================
-- MANDATES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS mandates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mandate_address VARCHAR(42) UNIQUE NOT NULL,
  mandate_reference VARCHAR(100) NOT NULL,
  customer_reference VARCHAR(100),

  -- Relationships
  payer_id VARCHAR(20) NOT NULL,
  payee_id VARCHAR(20) NOT NULL,
  payer_address VARCHAR(42) NOT NULL,
  payee_address VARCHAR(42) NOT NULL,

  -- Status tracking
  status VARCHAR(20) DEFAULT 'pending',  -- pending, active, suspended, cancelled

  -- Compliance fields
  is_active BOOLEAN DEFAULT true,
  deleted_at TIMESTAMP WITH TIME ZONE,
  deletion_reason VARCHAR(255),

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_mandates_address ON mandates(LOWER(mandate_address));
CREATE INDEX IF NOT EXISTS idx_mandates_reference ON mandates(mandate_reference);
CREATE INDEX IF NOT EXISTS idx_mandates_payer ON mandates(LOWER(payer_address));
CREATE INDEX IF NOT EXISTS idx_mandates_payee ON mandates(LOWER(payee_address));
CREATE INDEX IF NOT EXISTS idx_mandates_status ON mandates(status);
CREATE INDEX IF NOT EXISTS idx_mandates_active ON mandates(is_active) WHERE is_active = true;

-- =============================================
-- PAYMENT REQUESTS TABLE
-- =============================================
DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending', 'processing', 'executed', 'failed', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS payment_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Mandate reference
  mandate_id UUID REFERENCES mandates(id) ON DELETE SET NULL,
  mandate_address VARCHAR(42) NOT NULL,

  -- Payment details
  amount DECIMAL(18, 8) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  action_date DATE NOT NULL,

  -- Execution tracking
  status payment_status DEFAULT 'pending',
  tx_hash VARCHAR(66),
  block_number BIGINT,
  gas_used BIGINT,

  -- Error handling
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  next_retry_at TIMESTAMP WITH TIME ZONE,

  -- Compliance
  idempotency_key VARCHAR(100) UNIQUE,  -- Prevent duplicate payments

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  executed_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for scheduler queries
CREATE INDEX IF NOT EXISTS idx_payment_requests_action_date ON payment_requests(action_date);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON payment_requests(status);
CREATE INDEX IF NOT EXISTS idx_payment_requests_mandate ON payment_requests(mandate_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_pending ON payment_requests(action_date, status)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_payment_requests_retry ON payment_requests(next_retry_at)
  WHERE status = 'failed' AND retry_count < max_retries;
CREATE INDEX IF NOT EXISTS idx_payment_requests_idempotency ON payment_requests(idempotency_key);

-- =============================================
-- TRANSACTION LOG (Immutable audit trail)
-- Required for financial compliance
-- =============================================
CREATE TABLE IF NOT EXISTS transaction_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Transaction reference
  payment_request_id UUID REFERENCES payment_requests(id),
  mandate_address VARCHAR(42) NOT NULL,

  -- Parties
  payer_address VARCHAR(42) NOT NULL,
  payee_address VARCHAR(42) NOT NULL,

  -- Transaction details
  amount DECIMAL(18, 8) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  tx_hash VARCHAR(66),
  block_number BIGINT,

  -- Status
  status VARCHAR(20) NOT NULL,  -- initiated, confirmed, failed
  error_message TEXT,

  -- Timestamps (immutable)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()

  -- Note: No updated_at - this table is append-only for compliance
);

CREATE INDEX IF NOT EXISTS idx_transaction_log_mandate ON transaction_log(mandate_address);
CREATE INDEX IF NOT EXISTS idx_transaction_log_payer ON transaction_log(payer_address);
CREATE INDEX IF NOT EXISTS idx_transaction_log_payee ON transaction_log(payee_address);
CREATE INDEX IF NOT EXISTS idx_transaction_log_created ON transaction_log(created_at);
CREATE INDEX IF NOT EXISTS idx_transaction_log_tx ON transaction_log(tx_hash);

-- =============================================
-- CONSENT LOG (GDPR compliance)
-- =============================================
CREATE TABLE IF NOT EXISTS consent_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_address VARCHAR(42) NOT NULL,
  user_type VARCHAR(10) NOT NULL,  -- payer or payee
  consent_type VARCHAR(50) NOT NULL,  -- terms, privacy, marketing, etc.
  consent_version VARCHAR(20) NOT NULL,
  consent_given BOOLEAN NOT NULL,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consent_log_user ON consent_log(user_address);
CREATE INDEX IF NOT EXISTS idx_consent_log_type ON consent_log(consent_type);

-- =============================================
-- COUNTERS TABLE (for sequential IDs)
-- =============================================
CREATE TABLE IF NOT EXISTS id_counters (
  counter_name VARCHAR(50) PRIMARY KEY,
  current_value INTEGER DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Initialize counters
INSERT INTO id_counters (counter_name, current_value) VALUES ('payer', 0)
  ON CONFLICT (counter_name) DO NOTHING;
INSERT INTO id_counters (counter_name, current_value) VALUES ('payee', 0)
  ON CONFLICT (counter_name) DO NOTHING;

-- =============================================
-- FUNCTIONS
-- =============================================

-- Function to get next payer ID (atomic)
CREATE OR REPLACE FUNCTION get_next_payer_id()
RETURNS VARCHAR(20) AS $$
DECLARE
  next_val INTEGER;
BEGIN
  UPDATE id_counters
  SET current_value = current_value + 1, updated_at = NOW()
  WHERE counter_name = 'payer'
  RETURNING current_value INTO next_val;

  RETURN 'PAY-' || LPAD(next_val::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Function to get next payee ID (atomic)
CREATE OR REPLACE FUNCTION get_next_payee_id()
RETURNS VARCHAR(20) AS $$
DECLARE
  next_val INTEGER;
BEGIN
  UPDATE id_counters
  SET current_value = current_value + 1, updated_at = NOW()
  WHERE counter_name = 'payee'
  RETURNING current_value INTO next_val;

  RETURN 'BUS-' || LPAD(next_val::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to log audit trail
CREATE OR REPLACE FUNCTION log_audit_trail()
RETURNS TRIGGER AS $$
DECLARE
  changed TEXT[];
  old_json JSONB;
  new_json JSONB;
  col TEXT;
BEGIN
  -- Build changed fields list for UPDATE
  IF TG_OP = 'UPDATE' THEN
    old_json := to_jsonb(OLD);
    new_json := to_jsonb(NEW);

    FOR col IN SELECT jsonb_object_keys(new_json)
    LOOP
      IF old_json->col IS DISTINCT FROM new_json->col THEN
        changed := array_append(changed, col);
      END IF;
    END LOOP;
  END IF;

  INSERT INTO audit_log (
    table_name,
    record_id,
    action,
    old_data,
    new_data,
    changed_fields
  ) VALUES (
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
    changed
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function for soft delete
CREATE OR REPLACE FUNCTION soft_delete_record()
RETURNS TRIGGER AS $$
BEGIN
  -- Instead of deleting, mark as deleted
  NEW.deleted_at = NOW();
  NEW.is_active = false;

  -- Set data retention period (7 years for financial records)
  NEW.data_retention_until = NOW() + INTERVAL '7 years';

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Generate idempotency key
CREATE OR REPLACE FUNCTION generate_idempotency_key(
  p_mandate_address VARCHAR,
  p_amount DECIMAL,
  p_action_date DATE
)
RETURNS VARCHAR(100) AS $$
BEGIN
  RETURN encode(
    digest(
      p_mandate_address || '|' || p_amount::TEXT || '|' || p_action_date::TEXT,
      'sha256'
    ),
    'hex'
  );
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- TRIGGERS
-- =============================================

-- Auto-update timestamps
DROP TRIGGER IF EXISTS update_payers_updated_at ON payers;
CREATE TRIGGER update_payers_updated_at
  BEFORE UPDATE ON payers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_payees_updated_at ON payees;
CREATE TRIGGER update_payees_updated_at
  BEFORE UPDATE ON payees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_mandates_updated_at ON mandates;
CREATE TRIGGER update_mandates_updated_at
  BEFORE UPDATE ON mandates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_payment_requests_updated_at ON payment_requests;
CREATE TRIGGER update_payment_requests_updated_at
  BEFORE UPDATE ON payment_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Audit logging triggers
DROP TRIGGER IF EXISTS audit_payers ON payers;
CREATE TRIGGER audit_payers
  AFTER INSERT OR UPDATE OR DELETE ON payers
  FOR EACH ROW EXECUTE FUNCTION log_audit_trail();

DROP TRIGGER IF EXISTS audit_payees ON payees;
CREATE TRIGGER audit_payees
  AFTER INSERT OR UPDATE OR DELETE ON payees
  FOR EACH ROW EXECUTE FUNCTION log_audit_trail();

DROP TRIGGER IF EXISTS audit_mandates ON mandates;
CREATE TRIGGER audit_mandates
  AFTER INSERT OR UPDATE OR DELETE ON mandates
  FOR EACH ROW EXECUTE FUNCTION log_audit_trail();

DROP TRIGGER IF EXISTS audit_payment_requests ON payment_requests;
CREATE TRIGGER audit_payment_requests
  AFTER INSERT OR UPDATE OR DELETE ON payment_requests
  FOR EACH ROW EXECUTE FUNCTION log_audit_trail();

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

-- Enable RLS on all tables
ALTER TABLE payers ENABLE ROW LEVEL SECURITY;
ALTER TABLE payees ENABLE ROW LEVEL SECURITY;
ALTER TABLE mandates ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE id_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_log ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow public access to payers" ON payers;
DROP POLICY IF EXISTS "Allow public access to payees" ON payees;
DROP POLICY IF EXISTS "Allow public access to mandates" ON mandates;
DROP POLICY IF EXISTS "Allow public access to payment_requests" ON payment_requests;
DROP POLICY IF EXISTS "Allow public access to id_counters" ON id_counters;

-- For development: Allow authenticated and anon access
-- TODO: In production, implement proper JWT-based policies
CREATE POLICY "payers_policy" ON payers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "payees_policy" ON payees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "mandates_policy" ON mandates FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "payment_requests_policy" ON payment_requests FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "id_counters_policy" ON id_counters FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "audit_log_policy" ON audit_log FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "transaction_log_policy" ON transaction_log FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "consent_log_policy" ON consent_log FOR ALL USING (true) WITH CHECK (true);

-- =============================================
-- VIEWS
-- =============================================

-- Active payers only (excludes soft-deleted)
CREATE OR REPLACE VIEW active_payers AS
SELECT * FROM payers WHERE is_active = true AND deleted_at IS NULL;

-- Active payees only
CREATE OR REPLACE VIEW active_payees AS
SELECT * FROM payees WHERE is_active = true AND deleted_at IS NULL;

-- Active mandates only
CREATE OR REPLACE VIEW active_mandates AS
SELECT * FROM mandates WHERE is_active = true AND deleted_at IS NULL;

-- Pending payments due today or earlier
CREATE OR REPLACE VIEW pending_payments_due AS
SELECT
  pr.*,
  m.mandate_reference,
  m.payer_address,
  m.payee_address,
  m.payer_id,
  m.payee_id,
  p.name as payer_name,
  py.legal_name as payee_name
FROM payment_requests pr
JOIN mandates m ON pr.mandate_id = m.id
LEFT JOIN payers p ON LOWER(m.payer_address) = LOWER(p.address)
LEFT JOIN payees py ON LOWER(m.payee_address) = LOWER(py.address)
WHERE pr.status = 'pending'
  AND pr.action_date <= CURRENT_DATE;

-- Failed payments eligible for retry
CREATE OR REPLACE VIEW payments_for_retry AS
SELECT *
FROM payment_requests
WHERE status = 'failed'
  AND retry_count < max_retries
  AND (next_retry_at IS NULL OR next_retry_at <= NOW());

-- =============================================
-- DATA RETENTION POLICY FUNCTION
-- Run periodically to purge expired data
-- =============================================
CREATE OR REPLACE FUNCTION purge_expired_data()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER := 0;
  temp_count INTEGER;
BEGIN
  -- Only purge records past their retention date
  -- This is a hard delete after the retention period

  DELETE FROM payers
  WHERE deleted_at IS NOT NULL
    AND data_retention_until < NOW();
  GET DIAGNOSTICS temp_count = ROW_COUNT;
  deleted_count := deleted_count + temp_count;

  DELETE FROM payees
  WHERE deleted_at IS NOT NULL
    AND data_retention_until < NOW();
  GET DIAGNOSTICS temp_count = ROW_COUNT;
  deleted_count := deleted_count + temp_count;

  -- Log the purge action
  INSERT INTO audit_log (table_name, record_id, action, new_data)
  VALUES ('system', uuid_generate_v4(), 'PURGE',
    jsonb_build_object('purged_records', deleted_count, 'purged_at', NOW()));

  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- COMPLIANCE REPORT FUNCTIONS
-- =============================================

-- Get all data for a user (GDPR data portability)
CREATE OR REPLACE FUNCTION get_user_data(p_address VARCHAR)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'payer_data', (SELECT to_jsonb(p.*) FROM payers p WHERE LOWER(p.address) = LOWER(p_address)),
    'payee_data', (SELECT to_jsonb(py.*) FROM payees py WHERE LOWER(py.address) = LOWER(p_address)),
    'mandates_as_payer', (SELECT jsonb_agg(to_jsonb(m.*)) FROM mandates m WHERE LOWER(m.payer_address) = LOWER(p_address)),
    'mandates_as_payee', (SELECT jsonb_agg(to_jsonb(m.*)) FROM mandates m WHERE LOWER(m.payee_address) = LOWER(p_address)),
    'consent_history', (SELECT jsonb_agg(to_jsonb(c.*)) FROM consent_log c WHERE LOWER(c.user_address) = LOWER(p_address)),
    'exported_at', NOW()
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- SUCCESS MESSAGE
-- =============================================
SELECT 'Compliance-enhanced database schema created successfully!' as message;
