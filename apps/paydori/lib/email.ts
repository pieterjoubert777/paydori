// Email notification utilities for mandate events

interface MandateEmailData {
  mandateReference: string;
  mandateAddress: string;
  payeeName?: string;
  payeeEmail?: string;
  payerName?: string;
  payerEmail?: string;
  amount?: string;
  maxAmount?: string;
  currency?: string;
  frequency?: string;
  startDate?: string;
  endDate?: string;
  changes?: string[];
}

type EmailType = 'mandate_created' | 'mandate_updated' | 'mandate_requires_reauth';

/**
 * Send a mandate notification email
 */
export async function sendMandateEmail(
  type: EmailType,
  to: string,
  data: MandateEmailData
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch('/api/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        type,
        data,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Email send failed:', result);
      return { success: false, error: result.error || 'Failed to send email' };
    }

    console.log('Email sent successfully:', result);
    return { success: true };
  } catch (error: any) {
    console.error('Email send error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send notification when a new mandate is created
 */
export async function notifyMandateCreated(
  payerEmail: string,
  data: {
    mandateReference: string;
    mandateAddress: string;
    payeeName?: string;
    payerName?: string;
    amount: string;
    maxAmount?: string;
    currency: string;
    frequency: string;
    startDate: string;
    endDate?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  if (!payerEmail) {
    console.warn('No payer email provided for mandate creation notification');
    return { success: false, error: 'No payer email provided' };
  }

  return sendMandateEmail('mandate_created', payerEmail, data);
}

/**
 * Send notification when a pending mandate is updated
 */
export async function notifyMandateUpdated(
  payerEmail: string,
  data: {
    mandateReference: string;
    mandateAddress: string;
    payeeName?: string;
    payerName?: string;
    changes: string[];
    amount?: string;
    currency?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  if (!payerEmail) {
    console.warn('No payer email provided for mandate update notification');
    return { success: false, error: 'No payer email provided' };
  }

  return sendMandateEmail('mandate_updated', payerEmail, data);
}

/**
 * Send notification when an active mandate is amended (requires re-authorization)
 */
export async function notifyMandateRequiresReauth(
  payerEmail: string,
  data: {
    mandateReference: string;
    mandateAddress: string;
    payeeName?: string;
    payerName?: string;
    changes: string[];
    amount?: string;
    currency?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  if (!payerEmail) {
    console.warn('No payer email provided for mandate re-auth notification');
    return { success: false, error: 'No payer email provided' };
  }

  return sendMandateEmail('mandate_requires_reauth', payerEmail, data);
}

/**
 * Format frequency for email display
 */
export function formatFrequencyForEmail(periodUnit: number, periodType: number): string {
  const periodTypes = ['day', 'week', 'month', 'year'];
  const typeName = periodTypes[periodType] || 'period';

  if (periodUnit === 1) {
    return periodType === 2 ? 'Monthly' : periodType === 3 ? 'Yearly' : periodType === 1 ? 'Weekly' : 'Daily';
  }

  return `Every ${periodUnit} ${typeName}${periodUnit > 1 ? 's' : ''}`;
}
