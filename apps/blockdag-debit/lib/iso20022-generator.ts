import { XMLBuilder } from 'fast-xml-parser';
import { MandateStatus, PaymentStatus } from './web3-directdebit';

/**
 * Generate ISO 20022 PAIN.012 - Mandate Acceptance Report
 * This is sent as a response to a PAIN.009 (Mandate Initiation Request)
 */
export function generatePAIN012(params: {
  mandateReference: string;
  originalMessageId: string;
  creditorSchemeId: string;
  creditorName: string;
  debtorName: string;
  acceptanceResult: 'ACCEPTED' | 'REJECTED';
  rejectionReason?: string;
  creationDateTime?: Date;
}): string {
  const {
    mandateReference,
    originalMessageId,
    creditorSchemeId,
    creditorName,
    debtorName,
    acceptanceResult,
    rejectionReason,
    creationDateTime = new Date(),
  } = params;

  const messageId = `PAIN012-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const document = {
    Document: {
      '@_xmlns': 'urn:iso:std:iso:20022:tech:xsd:pain.012.001.04',
      MndtAccptnRpt: {
        GrpHdr: {
          MsgId: messageId,
          CreDtTm: creationDateTime.toISOString(),
        },
        UndrlygAccptncDtls: {
          OrgnlMsgInf: {
            MsgId: originalMessageId,
            MsgNmId: 'pain.009.001.08',
          },
          AccptncRslt: {
            Accptd: acceptanceResult === 'ACCEPTED',
            RjctRsn: acceptanceResult === 'REJECTED' ? {
              Rsn: {
                Prtry: rejectionReason || 'Mandate rejected',
              },
            } : undefined,
          },
          OrgnlMndt: {
            MndtId: mandateReference,
            MndtReqId: originalMessageId,
            Cdtr: {
              Nm: creditorName,
              SchmeId: {
                Id: creditorSchemeId,
              },
            },
            Dbtr: {
              Nm: debtorName,
            },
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
  });

  const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
  return xmlHeader + builder.build(document);
}

/**
 * Generate ISO 20022 PACS.002 - Payment Status Report
 * This provides status updates on payment processing
 */
export function generatePACS002(params: {
  originalEndToEndId: string;
  originalMessageId: string;
  transactionStatus: 'ACCP' | 'RJCT' | 'PDNG' | 'ACTC'; // Accepted, Rejected, Pending, Accepted Technical
  statusReason?: string;
  statusReasonCode?: string;
  amount?: string;
  currency?: string;
  creditorName?: string;
  debtorName?: string;
  creationDateTime?: Date;
}): string {
  const {
    originalEndToEndId,
    originalMessageId,
    transactionStatus,
    statusReason,
    statusReasonCode,
    amount,
    currency = 'EUR',
    creditorName,
    debtorName,
    creationDateTime = new Date(),
  } = params;

  const messageId = `PACS002-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const document = {
    Document: {
      '@_xmlns': 'urn:iso:std:iso:20022:tech:xsd:pacs.002.001.10',
      FIToFIPmtStsRpt: {
        GrpHdr: {
          MsgId: messageId,
          CreDtTm: creationDateTime.toISOString(),
        },
        TxInfAndSts: {
          OrgnlInstrId: originalMessageId,
          OrgnlEndToEndId: originalEndToEndId,
          TxSts: transactionStatus,
          StsRsnInf: statusReason || statusReasonCode ? {
            Rsn: {
              Cd: statusReasonCode,
              Prtry: statusReason,
            },
          } : undefined,
          OrgnlTxRef: amount ? {
            Amt: {
              InstdAmt: {
                '@_Ccy': currency,
                '#text': amount,
              },
            },
            Cdtr: creditorName ? {
              Nm: creditorName,
            } : undefined,
            Dbtr: debtorName ? {
              Nm: debtorName,
            } : undefined,
          } : undefined,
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
 * Map mandate status to ISO 20022 acceptance result
 */
export function mapMandateStatusToAcceptance(status: MandateStatus): 'ACCEPTED' | 'REJECTED' {
  switch (status) {
    case MandateStatus.ACTIVE:
    case MandateStatus.PENDING:
      return 'ACCEPTED';
    case MandateStatus.CANCELLED:
    case MandateStatus.SUSPENDED:
    default:
      return 'REJECTED';
  }
}

/**
 * Map payment status to ISO 20022 transaction status code
 */
export function mapPaymentStatusToPACS002(status: PaymentStatus): 'ACCP' | 'RJCT' | 'PDNG' | 'ACTC' {
  switch (status) {
    case PaymentStatus.EXECUTED:
      return 'ACCP'; // Accepted
    case PaymentStatus.FAILED:
    case PaymentStatus.CANCELLED:
    case PaymentStatus.RETURNED:
      return 'RJCT'; // Rejected
    case PaymentStatus.PENDING:
    default:
      return 'PDNG'; // Pending
  }
}

/**
 * Generate mandate acceptance report from blockchain event data
 */
export function generateMandateAcceptanceFromEvent(eventData: {
  mandateReference: string;
  payer: string;
  payee: string;
  payeeName: string;
  creditorSchemeId: string;
  status: MandateStatus;
}): string {
  const acceptanceResult = mapMandateStatusToAcceptance(eventData.status);

  return generatePAIN012({
    mandateReference: eventData.mandateReference,
    originalMessageId: `ORIG-${eventData.mandateReference}`,
    creditorSchemeId: eventData.creditorSchemeId,
    creditorName: eventData.payeeName,
    debtorName: `Payer ${eventData.payer.slice(0, 8)}`,
    acceptanceResult,
    rejectionReason: acceptanceResult === 'REJECTED' ? 'Mandate not activated' : undefined,
  });
}

/**
 * Generate payment status report from blockchain event data
 */
export function generatePaymentStatusFromEvent(eventData: {
  endToEndId: string;
  paymentId: string;
  amount: string;
  status: PaymentStatus;
  creditorName?: string;
  debtorName?: string;
}): string {
  const transactionStatus = mapPaymentStatusToPACS002(eventData.status);

  let statusReason: string | undefined;
  let statusReasonCode: string | undefined;

  if (eventData.status === PaymentStatus.FAILED) {
    statusReasonCode = 'AM04'; // Insufficient funds or mandate issue
    statusReason = 'Payment execution failed';
  } else if (eventData.status === PaymentStatus.CANCELLED) {
    statusReasonCode = 'CUST'; // Cancelled by customer
    statusReason = 'Payment cancelled';
  } else if (eventData.status === PaymentStatus.RETURNED) {
    statusReasonCode = 'AC04'; // Account closed or invalid
    statusReason = 'Payment returned';
  }

  return generatePACS002({
    originalEndToEndId: eventData.endToEndId,
    originalMessageId: `PMT-${eventData.paymentId}`,
    transactionStatus,
    statusReason,
    statusReasonCode,
    amount: eventData.amount,
    currency: 'TOKENS',
    creditorName: eventData.creditorName,
    debtorName: eventData.debtorName,
  });
}

/**
 * Download XML content as a file
 */
export function downloadXML(xmlContent: string, filename: string) {
  const blob = new Blob([xmlContent], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate and download PAIN.012 for a mandate
 */
export function downloadMandateAcceptanceReport(
  mandateReference: string,
  payer: string,
  payee: string,
  payeeName: string,
  creditorSchemeId: string,
  status: MandateStatus
) {
  const xml = generateMandateAcceptanceFromEvent({
    mandateReference,
    payer,
    payee,
    payeeName,
    creditorSchemeId,
    status,
  });

  const filename = `PAIN012_${mandateReference}_${new Date().toISOString().split('T')[0]}.xml`;
  downloadXML(xml, filename);
}

/**
 * Generate and download PACS.002 for a payment
 */
export function downloadPaymentStatusReport(
  endToEndId: string,
  paymentId: string,
  amount: string,
  status: PaymentStatus,
  creditorName?: string,
  debtorName?: string
) {
  const xml = generatePaymentStatusFromEvent({
    endToEndId,
    paymentId,
    amount,
    status,
    creditorName,
    debtorName,
  });

  const filename = `PACS002_${endToEndId}_${new Date().toISOString().split('T')[0]}.xml`;
  downloadXML(xml, filename);
}
