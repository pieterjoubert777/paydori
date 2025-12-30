import { XMLBuilder } from 'fast-xml-parser';
import { TransactionType } from './web3-directdebit';
import { downloadXML } from './iso20022-generator';

/**
 * Export a mandate as ISO 20022 PAIN.009 XML
 */
export function exportMandateAsPAIN009(params: {
  mandateReference: string;
  creditorSchemeId: string;
  creditorName: string;
  creditorAddress?: string;
  debtorName: string;
  debtorAddress?: string;
  maxAmount: string;
  recurringAmount?: string;
  startDate: Date;
  endDate?: Date;
  frequency?: number;
  txType: TransactionType;
  mac?: string;
}): string {
  const {
    mandateReference,
    creditorSchemeId,
    creditorName,
    creditorAddress,
    debtorName,
    debtorAddress,
    maxAmount,
    recurringAmount,
    startDate,
    endDate,
    frequency,
    txType,
    mac,
  } = params;

  const messageId = `PAIN009-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Determine sequence type based on transaction type
  let seqTp = 'OOFF'; // One-off
  if (txType === TransactionType.TT2_RecurringFixed ||
      txType === TransactionType.TT3_RecurringVariable ||
      txType === TransactionType.TT4_CollectionAuthenticated) {
    seqTp = 'RCUR'; // Recurring
  }

  // Convert frequency to ISO 8601 duration
  const getFrequencyISO = (freqSeconds?: number): string | undefined => {
    if (!freqSeconds) return undefined;

    const days = Math.floor(freqSeconds / 86400);
    if (days === 1) return 'P1D';
    if (days === 7) return 'P1W';
    if (days === 30) return 'P1M';
    if (days === 365) return 'P1Y';
    return `P${days}D`;
  };

  const document = {
    Document: {
      '@_xmlns': 'urn:iso:std:iso:20022:tech:xsd:pain.009.001.08',
      MndtInitnReq: {
        GrpHdr: {
          MsgId: messageId,
          CreDtTm: new Date().toISOString(),
        },
        Mndt: {
          MndtId: mandateReference,
          MndtReqId: messageId,
          Tp: {
            SvcLvl: {
              Cd: 'SEPA',
            },
          },
          Ocrncs: {
            SeqTp: seqTp,
            Frqcy: getFrequencyISO(frequency),
            FrstColltnDt: startDate.toISOString().split('T')[0],
            FnlColltnDt: endDate ? endDate.toISOString().split('T')[0] : undefined,
          },
          MaxAmt: {
            '@_Ccy': 'EUR',
            '#text': maxAmount,
            ...(mac && { MAC: mac }),
          },
          ...(recurringAmount && {
            Instdmt: {
              Amt: {
                '@_Ccy': 'EUR',
                '#text': recurringAmount,
              },
            },
          }),
          Cdtr: {
            Nm: creditorName,
            ...(creditorAddress && {
              PstlAdr: {
                AdrLine: creditorAddress,
              },
            }),
            SchmeId: {
              Id: creditorSchemeId,
            },
          },
          Dbtr: {
            Nm: debtorName,
            ...(debtorAddress && {
              PstlAdr: {
                AdrLine: debtorAddress,
              },
            }),
          },
        },
      },
    },
  };

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    format: true,
    indentBy: '  ',
    suppressEmptyNode: true,
    cdataPropName: '#text',
  });

  const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
  return xmlHeader + builder.build(document);
}

/**
 * Export a payment as ISO 20022 PACS.003 XML
 */
export function exportPaymentAsPACS003(params: {
  endToEndId: string;
  mandateReference: string;
  amount: string;
  currency?: string;
  executionDate: Date;
  creditorName: string;
  debtorName: string;
  remittanceInfo?: string;
}): string {
  const {
    endToEndId,
    mandateReference,
    amount,
    currency = 'EUR',
    executionDate,
    creditorName,
    debtorName,
    remittanceInfo,
  } = params;

  const messageId = `PACS003-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const document = {
    Document: {
      '@_xmlns': 'urn:iso:std:iso:20022:tech:xsd:pacs.003.001.08',
      FIToFICstmrDrctDbt: {
        GrpHdr: {
          MsgId: messageId,
          CreDtTm: new Date().toISOString(),
          NbOfTxs: '1',
          CtrlSum: amount,
        },
        DrctDbtTxInf: {
          PmtId: {
            EndToEndId: endToEndId,
          },
          InstdAmt: {
            '@_Ccy': currency,
            '#text': amount,
          },
          DrctDbtTx: {
            MndtRltdInf: {
              MndtId: mandateReference,
            },
          },
          ReqdColltnDt: executionDate.toISOString().split('T')[0],
          Cdtr: {
            Nm: creditorName,
          },
          Dbtr: {
            Nm: debtorName,
          },
          ...(remittanceInfo && {
            RmtInf: {
              Ustrd: remittanceInfo,
            },
          }),
        },
      },
    },
  };

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    format: true,
    indentBy: '  ',
    suppressEmptyNode: true,
    cdataPropName: '#text',
  });

  const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
  return xmlHeader + builder.build(document);
}

/**
 * Download mandate as PAIN.009 XML file
 */
export function downloadMandateXML(
  mandateReference: string,
  creditorSchemeId: string,
  creditorName: string,
  debtorName: string,
  maxAmount: string,
  startDate: Date,
  txType: TransactionType,
  endDate?: Date,
  frequency?: number,
  recurringAmount?: string,
  mac?: string
) {
  const xml = exportMandateAsPAIN009({
    mandateReference,
    creditorSchemeId,
    creditorName,
    debtorName,
    maxAmount,
    startDate,
    endDate,
    frequency,
    txType,
    recurringAmount,
    mac,
  });

  const filename = `PAIN009_${mandateReference}_${new Date().toISOString().split('T')[0]}.xml`;
  downloadXML(xml, filename);
}

/**
 * Download payment as PACS.003 XML file
 */
export function downloadPaymentXML(
  endToEndId: string,
  mandateReference: string,
  amount: string,
  executionDate: Date,
  creditorName: string,
  debtorName: string,
  remittanceInfo?: string
) {
  const xml = exportPaymentAsPACS003({
    endToEndId,
    mandateReference,
    amount,
    executionDate,
    creditorName,
    debtorName,
    remittanceInfo,
  });

  const filename = `PACS003_${endToEndId}_${new Date().toISOString().split('T')[0]}.xml`;
  downloadXML(xml, filename);
}

/**
 * Export mandates to CSV
 */
export function exportMandatesToCSV(mandates: Array<{
  address: string;
  reference: string;
  payer: string;
  payee: string;
  maxAmount: string;
  status: string;
  createdAt: string;
}>): string {
  const headers = ['Address', 'Reference', 'Payer', 'Payee', 'Max Amount', 'Status', 'Created At'];
  const rows = mandates.map(m => [
    m.address,
    m.reference,
    m.payer,
    m.payee,
    m.maxAmount,
    m.status,
    m.createdAt,
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(',')),
  ].join('\n');

  return csvContent;
}

/**
 * Download CSV file
 */
export function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
