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
    maxAmount?: string;
    currency?: string;
    frequency?: string;
    startDate?: string;
    endDate?: string;
    changes?: string[];
  };
}

// Generate HTML email template with professional PayDori branding
function generateEmailHTML(type: EmailRequest['type'], data: EmailRequest['data']): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const mandateUrl = `${baseUrl}/mandates/${data.mandateAddress}`;

  // Brand colors matching website theme
  const brandNavy = '#1a2634';
  const brandNavyLight = '#243447';
  const brandCream = '#e8e4d9';
  const brandCreamDark = '#c4bfb2';

  // Logo SVG (three connected circles with cent symbols)
  const logoSvg = `
    <svg width="120" height="40" viewBox="0 0 120 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="16" stroke="${brandCream}" stroke-width="2" fill="none"/>
      <circle cx="48" cy="20" r="16" stroke="${brandCream}" stroke-width="2" fill="none"/>
      <circle cx="76" cy="20" r="16" stroke="${brandCream}" stroke-width="2" fill="none"/>
      <text x="20" y="26" text-anchor="middle" fill="${brandCream}" font-size="16" font-weight="bold">¢</text>
      <text x="48" y="26" text-anchor="middle" fill="${brandCream}" font-size="16" font-weight="bold">¢</text>
      <text x="76" y="26" text-anchor="middle" fill="${brandCream}" font-size="16" font-weight="bold">¢</text>
    </svg>
  `;

  const styles = `
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: ${brandCream}; background: ${brandNavy}; margin: 0; padding: 0; }
    .wrapper { background: ${brandNavy}; padding: 40px 20px; }
    .container { max-width: 600px; margin: 0 auto; background: ${brandNavyLight}; border-radius: 16px; overflow: hidden; border: 1px solid rgba(232, 228, 217, 0.15); }
    .header { background: ${brandNavy}; padding: 40px 30px; text-align: center; border-bottom: 1px solid rgba(232, 228, 217, 0.1); }
    .header h1 { color: ${brandCream}; margin: 15px 0 5px 0; font-size: 24px; font-weight: 600; }
    .header .tagline { color: rgba(232, 228, 217, 0.7); font-size: 12px; margin: 0; }
    .content { padding: 40px 30px; color: ${brandCream}; }
    .content p { margin: 0 0 16px 0; color: rgba(232, 228, 217, 0.9); }
    .details { background: rgba(26, 38, 52, 0.6); padding: 24px; border-radius: 12px; margin: 24px 0; border: 1px solid rgba(232, 228, 217, 0.1); }
    .details-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid rgba(232, 228, 217, 0.1); }
    .details-row:last-child { border-bottom: none; }
    .details-label { color: rgba(232, 228, 217, 0.6); font-size: 13px; }
    .details-value { font-weight: 600; color: ${brandCream}; font-size: 14px; }
    .btn { display: inline-block; background: ${brandCream}; color: ${brandNavy}; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
    .btn:hover { background: ${brandCreamDark}; }
    .footer { text-align: center; padding: 30px; color: rgba(232, 228, 217, 0.5); font-size: 12px; border-top: 1px solid rgba(232, 228, 217, 0.1); }
    .footer a { color: ${brandCream}; text-decoration: none; }
    .warning { background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.3); padding: 16px; border-radius: 8px; margin: 20px 0; color: #fbbf24; }
    .warning strong { color: #fcd34d; }
    .changes-list { background: rgba(251, 146, 60, 0.1); border: 1px solid rgba(251, 146, 60, 0.3); padding: 16px; border-radius: 8px; margin: 20px 0; }
    .changes-list strong { color: #fb923c; }
    .changes-list ul { margin: 12px 0 0 20px; padding: 0; color: rgba(232, 228, 217, 0.8); }
    .changes-list li { margin: 6px 0; }
    .highlight { color: ${brandCream}; font-weight: 600; }
  `;

  let content = '';
  let subject = '';

  switch (type) {
    case 'mandate_created':
      subject = `New Direct Debit Mandate - ${data.mandateReference}`;
      content = `
        <p>Hello${data.payerName ? ` <span class="highlight">${data.payerName}</span>` : ''},</p>
        <p>A new direct debit mandate has been created for your account by <span class="highlight">${data.payeeName || 'a business'}</span>.</p>
        <p>Please review and authorize this mandate to enable recurring payments.</p>

        <div class="details">
          <div class="details-row">
            <span class="details-label">Reference</span>
            <span class="details-value">${data.mandateReference}</span>
          </div>
          ${data.amount ? `
          <div class="details-row">
            <span class="details-label">Amount</span>
            <span class="details-value">${data.amount} ${data.currency || ''}</span>
          </div>
          ` : ''}
          ${data.maxAmount ? `
          <div class="details-row">
            <span class="details-label">Maximum Amount</span>
            <span class="details-value">${data.maxAmount} ${data.currency || ''}</span>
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
          ${data.endDate ? `
          <div class="details-row">
            <span class="details-label">End Date</span>
            <span class="details-value">${data.endDate}</span>
          </div>
          ` : ''}
          ${data.payeeName ? `
          <div class="details-row">
            <span class="details-label">Payee</span>
            <span class="details-value">${data.payeeName}</span>
          </div>
          ` : ''}
        </div>

        <div class="warning">
          <strong>⚡ Action Required:</strong> This mandate requires your authorization before any payments can be collected.
        </div>

        <p style="text-align: center;">
          <a href="${mandateUrl}" class="btn">Review & Authorize Mandate</a>
        </p>
      `;
      break;

    case 'mandate_updated':
      subject = `Mandate Updated - ${data.mandateReference}`;
      content = `
        <p>Hello${data.payerName ? ` <span class="highlight">${data.payerName}</span>` : ''},</p>
        <p>The direct debit mandate <span class="highlight">${data.mandateReference}</span> has been updated by <span class="highlight">${data.payeeName || 'the business'}</span>.</p>

        ${data.changes && data.changes.length > 0 ? `
        <div class="changes-list">
          <strong>📝 Changes made:</strong>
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
            <span class="details-value">${data.amount} ${data.currency || ''}</span>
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
        <p>Hello${data.payerName ? ` <span class="highlight">${data.payerName}</span>` : ''},</p>
        <p>The direct debit mandate <span class="highlight">${data.mandateReference}</span> has been amended by <span class="highlight">${data.payeeName || 'the business'}</span> and requires your re-authorization.</p>

        ${data.changes && data.changes.length > 0 ? `
        <div class="changes-list">
          <strong>📝 Changes made:</strong>
          <ul>
            ${data.changes.map(change => `<li>${change}</li>`).join('')}
          </ul>
        </div>
        ` : ''}

        <div class="warning">
          <strong>⚡ Action Required:</strong> Please review the changes and re-authorize this mandate to continue payments.
        </div>

        <div class="details">
          <div class="details-row">
            <span class="details-label">Reference</span>
            <span class="details-value">${data.mandateReference}</span>
          </div>
          ${data.amount ? `
          <div class="details-row">
            <span class="details-label">New Amount</span>
            <span class="details-value">${data.amount} ${data.currency || ''}</span>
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
      <div class="wrapper">
        <div class="container">
          <div class="header">
            ${logoSvg}
            <h1>PayDori</h1>
            <p class="tagline">Onchain payments made easy</p>
          </div>
          <div class="content">
            ${content}
          </div>
          <div class="footer">
            <p>This is an automated message from <a href="https://paydori.com">PayDori</a>.</p>
            <p>If you did not expect this email, please contact the sender.</p>
            <p style="margin-top: 15px; font-size: 11px;">© ${new Date().getFullYear()} PayDori. All rights reserved.</p>
          </div>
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
${data.maxAmount ? `Maximum Amount: ${data.maxAmount} ${data.currency || 'USD'}` : ''}
${data.frequency ? `Frequency: ${data.frequency}` : ''}
${data.startDate ? `Start Date: ${data.startDate}` : ''}
${data.endDate ? `End Date: ${data.endDate}` : ''}

ACTION REQUIRED: This mandate requires your authorization before any payments can be collected.

Review & Authorize: ${mandateUrl}

---
PayDori
      `.trim();

    case 'mandate_updated':
      return `
Mandate Updated - ${data.mandateReference}

Hello${data.payerName ? ` ${data.payerName}` : ''},

The direct debit mandate ${data.mandateReference} has been updated by ${data.payeeName || 'the business'}.

${data.changes && data.changes.length > 0 ? `Changes made:\n${data.changes.map(c => `- ${c}`).join('\n')}` : ''}

View Details: ${mandateUrl}

---
PayDori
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
PayDori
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
    const fromEmail = process.env.EMAIL_FROM || 'PayDori <onboarding@resend.dev>';
    console.log('[Email API] Sending email:', { from: fromEmail, to, subject: emailSubject, type });

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject: emailSubject,
        html: htmlContent,
        text: textContent,
      }),
    });

    const responseText = await response.text();
    console.log('[Email API] Resend response:', { status: response.status, body: responseText });

    if (!response.ok) {
      console.error('[Email API] Resend API error:', responseText);
      return NextResponse.json(
        { error: 'Failed to send email', details: responseText },
        { status: 500 }
      );
    }

    // Parse the response text as JSON
    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { id: 'unknown' };
    }

    console.log('[Email API] Email sent successfully:', { messageId: result.id, to });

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
