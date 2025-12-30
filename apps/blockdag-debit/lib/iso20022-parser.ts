import { XMLParser } from 'fast-xml-parser';
import { TransactionType } from './web3-directdebit';

// ISO 20022 PAIN.009 - Mandate Initiation Request
export interface PAIN009MandateData {
  mandateReference: string;
  creditorSchemeId: string;
  creditorName: string;
  creditorAddress?: string;
  debtorName: string;
  debtorAddress?: string;
  debtorAccount?: string;
  maxAmount?: string;
  recurringAmount?: string;
  startDate?: Date;
  endDate?: Date;
  frequency?: string; // ISO 8601 duration or custom
  txType: TransactionType;
  mac?: string; // For TT3/TT4
  endToEndId?: string;
}

// ISO 20022 PAIN.010 - Mandate Amendment Request
export interface PAIN010AmendmentData {
  mandateReference: string;
  originalMandateId: string;
  amendmentReason: string;
  maxAmount?: string;
  frequency?: string;
  endDate?: Date;
}

// ISO 20022 PAIN.011 - Mandate Cancellation Request
export interface PAIN011CancellationData {
  mandateReference: string;
  cancellationReason: string;
  reasonCode?: string; // AC01, AC04, etc.
}

// ISO 20022 PACS.003 - Direct Debit
export interface PACS003PaymentData {
  endToEndId: string;
  mandateReference: string;
  amount: string;
  currency: string;
  executionDate?: Date;
  creditorName: string;
  creditorAccount?: string;
  debtorName: string;
  debtorAccount?: string;
  remittanceInfo?: string;
}

// ISO 20022 PACS.004 - Payment Return
export interface PACS004ReturnData {
  originalEndToEndId: string;
  returnId: string;
  amount: string;
  returnReason: string;
  returnReasonCode: string; // AC01, AC04, AM04, MD01, MD06, MD07, etc.
}

// ISO 20022 CAMT.055 - Payment Cancellation Request
export interface CAMT055CancellationData {
  originalEndToEndId: string;
  cancellationReason: string;
  reasonCode?: string;
}

/**
 * Parse ISO 20022 PAIN.009 - Mandate Initiation Request
 */
export function parsePAIN009(xmlContent: string): PAIN009MandateData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);

  // Navigate to mandate information
  const document = result.Document || result['Document'];
  const mndtInitnReq = document?.MndtInitnReq || document?.['pain.009.001.08'];

  if (!mndtInitnReq) {
    throw new Error('Invalid PAIN.009 format: Missing MndtInitnReq element');
  }

  const mandate = mndtInitnReq.UndrlygMndt?.[0] || mndtInitnReq.Mndt?.[0];

  if (!mandate) {
    throw new Error('Invalid PAIN.009 format: Missing mandate data');
  }

  // Extract mandate details
  const mndtId = mandate.MndtId || mandate.Id;
  const creditor = mandate.Cdtr || mandate.Creditor;
  const debtor = mandate.Dbtr || mandate.Debtor;
  const occurrence = mandate.Ocrncs || mandate.Occurrence;

  // Determine transaction type based on mandate type and frequency
  let txType = TransactionType.TT1_SinglePayment;
  const seqTp = occurrence?.SeqTp || 'OOFF';
  const frqcy = occurrence?.Frqcy;

  if (seqTp === 'RCUR' || frqcy) {
    // Recurring
    const hasMAC = !!mandate.MaxAmt?.MAC;
    if (hasMAC) {
      txType = TransactionType.TT3_RecurringVariable;
    } else if (mandate.Instdmt?.Amt) {
      txType = TransactionType.TT2_RecurringFixed;
    } else {
      txType = TransactionType.TT3_RecurringVariable;
    }
  }

  // Parse dates
  const parseDate = (dateStr?: string): Date | undefined => {
    if (!dateStr) return undefined;
    return new Date(dateStr);
  };

  // Parse frequency (ISO 8601 duration to seconds)
  const parseFrequency = (freq?: string): string => {
    if (!freq) return '0';

    // Handle ISO 8601 durations like P1M, P1W, P1D
    if (freq.startsWith('P')) {
      if (freq.includes('D')) {
        const days = parseInt(freq.match(/(\d+)D/)?.[1] || '0');
        return (days * 86400).toString();
      } else if (freq.includes('W')) {
        const weeks = parseInt(freq.match(/(\d+)W/)?.[1] || '0');
        return (weeks * 604800).toString();
      } else if (freq.includes('M')) {
        const months = parseInt(freq.match(/(\d+)M/)?.[1] || '0');
        return (months * 2592000).toString(); // Approximate 30 days
      } else if (freq.includes('Y')) {
        const years = parseInt(freq.match(/(\d+)Y/)?.[1] || '0');
        return (years * 31536000).toString();
      }
    }

    // If it's already a number (seconds), return it
    if (!isNaN(parseInt(freq))) {
      return freq;
    }

    return '0';
  };

  return {
    mandateReference: mndtId || `MNDT-${Date.now()}`,
    creditorSchemeId: creditor?.SchmeId?.Id || creditor?.Id || '',
    creditorName: creditor?.Nm || '',
    creditorAddress: creditor?.PstlAdr?.AdrLine?.join(', '),
    debtorName: debtor?.Nm || '',
    debtorAddress: debtor?.PstlAdr?.AdrLine?.join(', '),
    debtorAccount: debtor?.AcctId?.IBAN || debtor?.AcctId?.Othr?.Id,
    maxAmount: mandate.MaxAmt?.value || mandate.MaxAmt?.Amt?.value,
    recurringAmount: mandate.Instdmt?.Amt?.value,
    startDate: parseDate(occurrence?.FrstColltnDt || occurrence?.StartDate),
    endDate: parseDate(occurrence?.FnlColltnDt || occurrence?.EndDate),
    frequency: parseFrequency(occurrence?.Frqcy),
    txType,
    mac: mandate.MaxAmt?.MAC,
    endToEndId: mandate.EndToEndId,
  };
}

/**
 * Parse ISO 20022 PAIN.010 - Mandate Amendment Request
 */
export function parsePAIN010(xmlContent: string): PAIN010AmendmentData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);
  const document = result.Document || result['Document'];
  const mndtAmdmntReq = document?.MndtAmdmntReq || document?.['pain.010.001.07'];

  if (!mndtAmdmntReq) {
    throw new Error('Invalid PAIN.010 format: Missing MndtAmdmntReq element');
  }

  const amendment = mndtAmdmntReq.UndrlygMndtDtls?.[0];

  if (!amendment) {
    throw new Error('Invalid PAIN.010 format: Missing amendment data');
  }

  const parseDate = (dateStr?: string): Date | undefined => {
    if (!dateStr) return undefined;
    return new Date(dateStr);
  };

  const parseFrequency = (freq?: string): string => {
    if (!freq) return '0';
    if (freq.startsWith('P')) {
      if (freq.includes('D')) {
        const days = parseInt(freq.match(/(\d+)D/)?.[1] || '0');
        return (days * 86400).toString();
      } else if (freq.includes('W')) {
        const weeks = parseInt(freq.match(/(\d+)W/)?.[1] || '0');
        return (weeks * 604800).toString();
      } else if (freq.includes('M')) {
        const months = parseInt(freq.match(/(\d+)M/)?.[1] || '0');
        return (months * 2592000).toString();
      }
    }
    return freq;
  };

  return {
    mandateReference: amendment.OrgnlMndtId || amendment.MndtId,
    originalMandateId: amendment.OrgnlMndtId,
    amendmentReason: amendment.AmdmntRsn?.Rsn || 'Amendment requested',
    maxAmount: amendment.Mndt?.MaxAmt?.value,
    frequency: parseFrequency(amendment.Mndt?.Ocrncs?.Frqcy),
    endDate: parseDate(amendment.Mndt?.Ocrncs?.FnlColltnDt),
  };
}

/**
 * Parse ISO 20022 PAIN.011 - Mandate Cancellation Request
 */
export function parsePAIN011(xmlContent: string): PAIN011CancellationData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);
  const document = result.Document || result['Document'];
  const mndtCxlReq = document?.MndtCxlReq || document?.['pain.011.001.04'];

  if (!mndtCxlReq) {
    throw new Error('Invalid PAIN.011 format: Missing MndtCxlReq element');
  }

  const cancellation = mndtCxlReq.UndrlygMndtDtls?.[0];

  if (!cancellation) {
    throw new Error('Invalid PAIN.011 format: Missing cancellation data');
  }

  return {
    mandateReference: cancellation.MndtId,
    cancellationReason: cancellation.CxlRsn?.Rsn || 'Cancellation requested',
    reasonCode: cancellation.CxlRsn?.RsnCd,
  };
}

/**
 * Parse ISO 20022 PACS.003 - Direct Debit (Payment Request)
 */
export function parsePACS003(xmlContent: string): PACS003PaymentData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);
  const document = result.Document || result['Document'];
  const fiToFICstmrDrctDbt = document?.FIToFICstmrDrctDbt || document?.['pacs.003.001.08'];

  if (!fiToFICstmrDrctDbt) {
    throw new Error('Invalid PACS.003 format: Missing FIToFICstmrDrctDbt element');
  }

  const drctDbtTxInf = fiToFICstmrDrctDbt.DrctDbtTxInf?.[0];

  if (!drctDbtTxInf) {
    throw new Error('Invalid PACS.003 format: Missing transaction data');
  }

  const parseDate = (dateStr?: string): Date | undefined => {
    if (!dateStr) return undefined;
    return new Date(dateStr);
  };

  return {
    endToEndId: drctDbtTxInf.PmtId?.EndToEndId || `E2E-${Date.now()}`,
    mandateReference: drctDbtTxInf.DrctDbtTx?.MndtRltdInf?.MndtId,
    amount: drctDbtTxInf.InstdAmt?.value || '0',
    currency: drctDbtTxInf.InstdAmt?.['@_Ccy'] || 'EUR',
    executionDate: parseDate(drctDbtTxInf.ReqdColltnDt),
    creditorName: drctDbtTxInf.Cdtr?.Nm,
    creditorAccount: drctDbtTxInf.CdtrAcct?.Id?.IBAN || drctDbtTxInf.CdtrAcct?.Id?.Othr?.Id,
    debtorName: drctDbtTxInf.Dbtr?.Nm,
    debtorAccount: drctDbtTxInf.DbtrAcct?.Id?.IBAN || drctDbtTxInf.DbtrAcct?.Id?.Othr?.Id,
    remittanceInfo: drctDbtTxInf.RmtInf?.Ustrd || drctDbtTxInf.RmtInf?.Strd?.CdtrRefInf?.Ref,
  };
}

/**
 * Parse ISO 20022 PACS.004 - Payment Return
 */
export function parsePACS004(xmlContent: string): PACS004ReturnData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);
  const document = result.Document || result['Document'];
  const pmtRtr = document?.PmtRtr || document?.['pacs.004.001.09'];

  if (!pmtRtr) {
    throw new Error('Invalid PACS.004 format: Missing PmtRtr element');
  }

  const txInf = pmtRtr.TxInf?.[0];

  if (!txInf) {
    throw new Error('Invalid PACS.004 format: Missing transaction data');
  }

  return {
    originalEndToEndId: txInf.OrgnlEndToEndId,
    returnId: txInf.RtrId || `RTN-${Date.now()}`,
    amount: txInf.RtrdInstdAmt?.value || '0',
    returnReason: txInf.RtrRsnInf?.Rsn?.Prtry || txInf.RtrRsnInf?.AddtlInf,
    returnReasonCode: txInf.RtrRsnInf?.Rsn?.Cd || 'AM04',
  };
}

/**
 * Parse ISO 20022 CAMT.055 - Payment Cancellation Request
 */
export function parseCAMT055(xmlContent: string): CAMT055CancellationData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  const result = parser.parse(xmlContent);
  const document = result.Document || result['Document'];
  const cstmrPmtCxlReq = document?.CstmrPmtCxlReq || document?.['camt.055.001.08'];

  if (!cstmrPmtCxlReq) {
    throw new Error('Invalid CAMT.055 format: Missing CstmrPmtCxlReq element');
  }

  const txInf = cstmrPmtCxlReq.Undrlyg?.TxInf?.[0];

  if (!txInf) {
    throw new Error('Invalid CAMT.055 format: Missing transaction data');
  }

  return {
    originalEndToEndId: txInf.OrgnlEndToEndId,
    cancellationReason: txInf.CxlRsnInf?.Rsn?.Prtry || 'Cancellation requested',
    reasonCode: txInf.CxlRsnInf?.Rsn?.Cd,
  };
}

/**
 * Detect ISO 20022 message type from XML content
 */
export function detectMessageType(xmlContent: string): string | null {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  try {
    const result = parser.parse(xmlContent);
    const document = result.Document || result['Document'];

    if (!document) return null;

    // Check for different message types
    if (document.MndtInitnReq || document['pain.009.001.08']) return 'PAIN.009';
    if (document.MndtAmdmntReq || document['pain.010.001.07']) return 'PAIN.010';
    if (document.MndtCxlReq || document['pain.011.001.04']) return 'PAIN.011';
    if (document.FIToFICstmrDrctDbt || document['pacs.003.001.08']) return 'PACS.003';
    if (document.PmtRtr || document['pacs.004.001.09']) return 'PACS.004';
    if (document.CstmrPmtCxlReq || document['camt.055.001.08']) return 'CAMT.055';

    return null;
  } catch (error) {
    console.error('Error detecting message type:', error);
    return null;
  }
}
