import { NextRequest, NextResponse } from 'next/server';

// Email sending API route
// Supports sending mandate notification emails

interface EmailRequest {
  to: string;
  subject: string;
  type: 'mandate_created' | 'mandate_updated' | 'mandate_requires_reauth';
  data: {
    mandateReference: string;
    mandateAddress: string;
    payeeName?: string;
    payeeEmail?: string;
    payerName?: string;
    amount?: string;
    currency?: string;
    frequency?: string;
    startDate?: string;
    changes?: string[];
  };
}

// Generate HTML email template
function generateEmailHTML(type: EmailRequest['type'], data: EmailRequest['data']): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const mandateUrl = `${baseUrl}/mandates/${data.mandateAddress}`;

  const styles = `
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #1a2634, #243447); padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
    .header h1 { color: white; margin: 0; font-size: 24px; }
    .content { background: #f9fafb; padding: 30px; border-radius: 0 0 12px 12px; }
    .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e5e7eb; }
    .details-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
    .details-row:last-child { border-bottom: none; }
    .details-label { color: #6b7280; font-size: 14px; }
    .details-value { font-weight: 600; color: #111827; }
    .btn { display: inline-block; background: linear-gradient(135deg, #1a2634, #243447); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; }
    .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 8px; margin: 15px 0; }
    .changes-list { background: #fff7ed; border: 1px solid #fb923c; padding: 15px; border-radius: 8px; margin: 15px 0; }
    .changes-list ul { margin: 10px 0 0 20px; padding: 0; }
  `;

  let content = '';
  let subject = '';

  switch (type) {
    case 'mandate_created':
      subject = `New Direct Debit Mandate - ${data.mandateReference}`;
      content = `
        <p>Hello${data.payerName ? ` ${data.payerName}` : ''},</p>
        <p>A new direct debit mandate has been created for your account by <strong>${data.payeeName || 'a business'}</strong>.</p>
        <p>Please review and authorize this mandate to enable recurring payments.</p>

        <div class="details">
          <div class="details-row">
            <span class="details-label">Reference</span>
            <span class="details-value">${data.mandateReference}</span>
          </div>
          ${data.amount ? `
          <div class="details-row">
            <span class="details-label">Amount</span>
            <span class="details-value">${data.amount} ${data.currency || 'USD'}</span>
          </div>
          ` : ''}
          ${data.frequency ? `
          <div class="details-row">
            <span class="details-label">Frequency</span>
            <span class="details-value">${data.frequency}</span>
          </div>
          ` : ''}
          ${data.startDate ? `
          <div class="details-row">
            <span class="details-label">Start Date</span>
            <span class="details-value">${data.startDate}</span>
          </div>
          ` : ''}
        </div>

        <div class="warning">
          <strong>Action Required:</strong> This mandate requires your authorization before any payments can be collected.
        </div>

        <p style="text-align: center;">
          <a href="${mandateUrl}" class="btn">Review & Authorize Mandate</a>
        </p>
      `;
      break;

    case 'mandate_updated':
      subject = `Mandate Updated - ${data.mandateReference}`;
      content = `
        <p>Hello${data.payerName ? ` ${data.payerName}` : ''},</p>
        <p>The direct debit mandate <strong>${data.mandateReference}</strong> has been updated by <strong>${data.payeeName || 'the business'}</strong>.</p>

        ${data.changes && data.changes.length > 0 ? `
        <div class="changes-list">
          <strong>Changes made:</strong>
          <ul>
            ${data.changes.map(change => `<li>${change}</li>`).join('')}
          </ul>
        </div>
        ` : ''}

        <div class="details">
          <div class="details-row">
            <span class="details-label">Reference</span>
            <span class="details-value">${data.mandateReference}</span>
          </div>
          ${data.amount ? `
          <div class="details-row">
            <span class="details-label">New Amount</span>
            <span class="details-value">${data.amount} ${data.currency || 'USD'}</span>
          </div>
          ` : ''}
        </div>

        <p style="text-align: center;">
          <a href="${mandateUrl}" class="btn">View Mandate Details</a>
        </p>
      `;
      break;

    case 'mandate_requires_reauth':
      subject = `Re-authorization Required - ${data.mandateReference}`;
      content = `
        <p>Hello${data.payerName ? ` ${data.payerName}` : ''},</p>
        <p>The direct debit mandate <strong>${data.mandateReference}</strong> has been amended by <strong>${data.payeeName || 'the business'}</strong> and requires your re-authorization.</p>

        ${data.changes && data.changes.length > 0 ? `
        <div class="changes-list">
          <strong>Changes made:</strong>
          <ul>
            ${data.changes.map(change => `<li>${change}</li>`).join('')}
          </ul>
        </div>
        ` : ''}

        <div class="warning">
          <strong>Action Required:</strong> Please review the changes and re-authorize this mandate to continue payments.
        </div>

        <div class="details">
          <div class="details-row">
            <span class="details-label">Reference</span>
            <span class="details-value">${data.mandateReference}</span>
          </div>
          ${data.amount ? `
          <div class="details-row">
            <span class="details-label">New Amount</span>
            <span class="details-value">${data.amount} ${data.currency || 'USD'}</span>
          </div>
          ` : ''}
        </div>

        <p style="text-align: center;">
          <a href="${mandateUrl}" class="btn">Review & Re-Authorize</a>
        </p>
      `;
      break;
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
      <style>${styles}</style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Web3 Direct Debit</h1>
        </div>
        <div class="content">
          ${content}
        </div>
        <div class="footer">
          <p>This is an automated message from the Web3 Direct Debit platform.</p>
          <p>If you did not expect this email, please contact the sender.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

// Generate plain text version
function generateEmailText(type: EmailRequest['type'], data: EmailRequest['data']): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const mandateUrl = `${baseUrl}/mandates/${data.mandateAddress}`;

  switch (type) {
    case 'mandate_created':
      return `
New Direct Debit Mandate - ${data.mandateReference}

Hello${data.payerName ? ` ${data.payerName}` : ''},

A new direct debit mandate has been created for your account by ${data.payeeName || 'a business'}.

Reference: ${data.mandateReference}
${data.amount ? `Amount: ${data.amount} ${data.currency || 'USD'}` : ''}
${data.frequency ? `Frequency: ${data.frequency}` : ''}
${data.startDate ? `Start Date: ${data.startDate}` : ''}

ACTION REQUIRED: This mandate requires your authorization before any payments can be collected.

Review & Authorize: ${mandateUrl}

---
Web3 Direct Debit
      `.trim();

    case 'mandate_updated':
      return `
Mandate Updated - ${data.mandateReference}

Hello${data.payerName ? ` ${data.payerName}` : ''},

The direct debit mandate ${data.mandateReference} has been updated by ${data.payeeName || 'the business'}.

${data.changes && data.changes.length > 0 ? `Changes made:\n${data.changes.map(c => `- ${c}`).join('\n')}` : ''}

View Details: ${mandateUrl}

---
Web3 Direct Debit
      `.trim();

    case 'mandate_requires_reauth':
      return `
Re-authorization Required - ${data.mandateReference}

Hello${data.payerName ? ` ${data.payerName}` : ''},

The direct debit mandate ${data.mandateReference} has been amended and requires your re-authorization.

${data.changes && data.changes.length > 0 ? `Changes made:\n${data.changes.map(c => `- ${c}`).join('\n')}` : ''}

ACTION REQUIRED: Please review the changes and re-authorize this mandate.

Review & Re-Authorize: ${mandateUrl}

---
Web3 Direct Debit
      `.trim();

    default:
      return '';
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: EmailRequest = await request.json();
    const { to, subject, type, data } = body;

    if (!to || !type || !data.mandateReference || !data.mandateAddress) {
      return NextResponse.json(
        { error: 'Missing required fields: to, type, data.mandateReference, data.mandateAddress' },
        { status: 400 }
      );
    }

    // Check for Resend API key
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!resendApiKey) {
      console.warn('RESEND_API_KEY not configured - email will be logged but not sent');
      console.log('Email would be sent to:', to);
      console.log('Subject:', subject || `Mandate Notification - ${data.mandateReference}`);
      console.log('Type:', type);
      console.log('Data:', JSON.stringify(data, null, 2));

      // Return success but indicate email wasn't actually sent
      return NextResponse.json({
        success: true,
        simulated: true,
        message: 'Email logged (RESEND_API_KEY not configured)',
        to,
        type,
      });
    }

    // Generate email content
    const htmlContent = generateEmailHTML(type, data);
    const textContent = generateEmailText(type, data);
    const emailSubject = subject || `Mandate Notification - ${data.mandateReference}`;

    // Send email via Resend
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Web3 Direct Debit <noreply@resend.dev>',
        to: [to],
        subject: emailSubject,
        html: htmlContent,
        text: textContent,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Resend API error:', error);
      return NextResponse.json(
        { error: 'Failed to send email', details: error },
        { status: 500 }
      );
    }

    const result = await response.json();

    return NextResponse.json({
      success: true,
      messageId: result.id,
      to,
      type,
    });

  } catch (error: any) {
    console.error('Email API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error.message },
      { status: 500 }
    );
  }
}
