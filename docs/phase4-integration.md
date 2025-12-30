# Phase 4: Integration & Advanced Features (Weeks 7-8)

## Overview

Phase 4 adds the integration layer: REST API for payees, file upload for batch operations, and administrative features.

---

## Goals

- Build REST API for mandate and payment operations
- Implement file upload (CSV/XML/JSON) for batch payment requests
- Create reporting and analytics dashboard
- Add administrative features

---

## API Architecture

### Base URL
```
https://api.cryptodebitorder.com/v1
```

### Authentication
- API Key in header: `X-API-Key: <key>`
- Wallet signature for sensitive operations

---

## API Endpoints

### Mandates

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/mandates` | Create mandate |
| GET | `/mandates/:id` | Get mandate details |
| PUT | `/mandates/:id` | Amend mandate |
| DELETE | `/mandates/:id` | Cancel mandate |
| POST | `/mandates/:id/suspend` | Suspend mandate |
| POST | `/mandates/:id/reactivate` | Reactivate mandate |
| GET | `/mandates?payee=0x...` | List payee's mandates |
| GET | `/mandates?payer=0x...` | List payer's mandates |

### Payments

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/payments` | Submit payment request |
| POST | `/payments/batch` | Batch submit (file upload) |
| GET | `/payments/:id` | Get payment status |
| GET | `/payments/queue` | View queued payments |
| DELETE | `/payments/:id` | Cancel queued payment |
| GET | `/payments?mandate=0x...` | List mandate's payments |

### Files

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/files/upload` | Upload batch file |
| GET | `/files/:id/status` | Check processing status |
| GET | `/files/:id/results` | Get processing results |

---

## Task 4.1: REST API Implementation

### Create Mandate Endpoint

```typescript
// api/v1/mandates/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey, getPayeeFromKey } from '@/lib/auth';
import { createMandate } from '@/lib/blockchain';

export async function POST(request: NextRequest) {
    // Verify API key
    const apiKey = request.headers.get('X-API-Key');
    if (!apiKey || !verifyApiKey(apiKey)) {
        return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }
    
    const payee = await getPayeeFromKey(apiKey);
    const body = await request.json();
    
    // Validate request
    const validation = validateMandateRequest(body);
    if (!validation.valid) {
        return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }
    
    try {
        // Create mandate on blockchain
        const result = await createMandate({
            payee: payee.walletAddress,
            payer: body.payerAddress,
            mandateType: body.type,
            collectionAmount: body.collectionAmount,
            maxAmount: body.maxAmount,
            baseCurrency: body.baseCurrency,
            allowedCurrencies: body.allowedCurrencies,
            startDate: body.startDate,
            endDate: body.endDate,
            // Recurring params
            paymentDay: body.paymentDay,
            periodUnit: body.periodUnit,
            periodType: body.periodType,
            firstPaymentDate: body.firstPaymentDate,
            firstPaymentAmount: body.firstPaymentAmount,
            // Once-off
            onceOffPaymentDate: body.onceOffPaymentDate
        });
        
        return NextResponse.json({
            success: true,
            mandateId: result.mandateId,
            transactionHash: result.txHash,
            status: 'PENDING'
        }, { status: 201 });
        
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// Validation helper
function validateMandateRequest(body: any) {
    const errors: string[] = [];
    
    if (!body.payerAddress) errors.push('payerAddress is required');
    if (!body.type || !['RECURRING', 'ONCE_OFF'].includes(body.type)) {
        errors.push('type must be RECURRING or ONCE_OFF');
    }
    if (!body.collectionAmount || body.collectionAmount <= 0) {
        errors.push('collectionAmount must be positive');
    }
    if (!body.maxAmount || body.maxAmount < body.collectionAmount) {
        errors.push('maxAmount must be >= collectionAmount');
    }
    if (!body.allowedCurrencies || body.allowedCurrencies.length === 0) {
        errors.push('at least one allowedCurrency required');
    }
    
    return { valid: errors.length === 0, errors };
}
```

### Submit Payment Endpoint

```typescript
// api/v1/payments/route.ts

export async function POST(request: NextRequest) {
    const apiKey = request.headers.get('X-API-Key');
    if (!apiKey || !verifyApiKey(apiKey)) {
        return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }
    
    const payee = await getPayeeFromKey(apiKey);
    const body = await request.json();
    
    // Validate
    if (!body.mandateId) {
        return NextResponse.json({ error: 'mandateId required' }, { status: 400 });
    }
    if (!body.amount || body.amount <= 0) {
        return NextResponse.json({ error: 'amount must be positive' }, { status: 400 });
    }
    if (!body.actionDate) {
        return NextResponse.json({ error: 'actionDate required' }, { status: 400 });
    }
    
    try {
        // Verify mandate belongs to payee
        const mandate = await getMandate(body.mandateId);
        if (mandate.payee.toLowerCase() !== payee.walletAddress.toLowerCase()) {
            return NextResponse.json({ error: 'Mandate not found' }, { status: 404 });
        }
        
        // Validate amount against mandate
        if (body.amount > mandate.maxAmount) {
            return NextResponse.json({ error: 'Amount exceeds mandate maximum' }, { status: 400 });
        }
        
        // Submit payment request
        const result = await submitPaymentRequest({
            mandateId: body.mandateId,
            amount: body.amount,
            actionDate: body.actionDate,
            reference: body.reference || ''
        });
        
        return NextResponse.json({
            success: true,
            requestId: result.requestId,
            transactionHash: result.txHash,
            status: 'QUEUED',
            actionDate: body.actionDate
        }, { status: 201 });
        
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
```

### Files
- `api/v1/mandates/route.ts`
- `api/v1/mandates/[id]/route.ts`
- `api/v1/payments/route.ts`
- `api/v1/payments/[id]/route.ts`
- `api/v1/payments/batch/route.ts`
- `lib/auth.ts`
- `lib/blockchain.ts`

---

## Task 4.2: File Upload for Batch Operations

### Supported Formats

| Format | Content-Type | Use Case |
|--------|--------------|----------|
| CSV | text/csv | Simple batch uploads |
| JSON | application/json | Structured data |
| XML | application/xml | Enterprise integration |

### CSV Format

```csv
mandate_id,amount,action_date,reference
0x123...,100.00,2024-02-15,INV-001
0x456...,250.00,2024-02-15,INV-002
0x789...,75.50,2024-02-20,INV-003
```

### JSON Format

```json
{
  "payments": [
    {
      "mandateId": "0x123...",
      "amount": 100.00,
      "actionDate": "2024-02-15",
      "reference": "INV-001"
    },
    {
      "mandateId": "0x456...",
      "amount": 250.00,
      "actionDate": "2024-02-15",
      "reference": "INV-002"
    }
  ]
}
```

### XML Format

```xml
<?xml version="1.0" encoding="UTF-8"?>
<PaymentBatch>
  <Payment>
    <MandateId>0x123...</MandateId>
    <Amount>100.00</Amount>
    <ActionDate>2024-02-15</ActionDate>
    <Reference>INV-001</Reference>
  </Payment>
  <Payment>
    <MandateId>0x456...</MandateId>
    <Amount>250.00</Amount>
    <ActionDate>2024-02-15</ActionDate>
    <Reference>INV-002</Reference>
  </Payment>
</PaymentBatch>
```

### File Upload Endpoint

```typescript
// api/v1/files/upload/route.ts

import { parse as parseCSV } from 'csv-parse/sync';
import { XMLParser } from 'fast-xml-parser';

export async function POST(request: NextRequest) {
    const apiKey = request.headers.get('X-API-Key');
    if (!apiKey || !verifyApiKey(apiKey)) {
        return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }
    
    const payee = await getPayeeFromKey(apiKey);
    const contentType = request.headers.get('Content-Type') || '';
    const body = await request.text();
    
    let payments: PaymentRequest[];
    
    try {
        // Parse based on content type
        if (contentType.includes('csv')) {
            payments = parseCSVPayments(body);
        } else if (contentType.includes('json')) {
            payments = parseJSONPayments(body);
        } else if (contentType.includes('xml')) {
            payments = parseXMLPayments(body);
        } else {
            return NextResponse.json({ error: 'Unsupported format' }, { status: 400 });
        }
        
        // Validate all payments
        const validationResults = await validateBatch(payments, payee.walletAddress);
        
        if (validationResults.errors.length > 0) {
            return NextResponse.json({
                success: false,
                totalRecords: payments.length,
                validRecords: validationResults.valid.length,
                errors: validationResults.errors
            }, { status: 400 });
        }
        
        // Create batch job
        const batchId = generateBatchId();
        await createBatchJob(batchId, payments, payee.walletAddress);
        
        // Process async
        processBatchAsync(batchId);
        
        return NextResponse.json({
            success: true,
            batchId,
            totalRecords: payments.length,
            status: 'PROCESSING',
            statusUrl: `/api/v1/files/${batchId}/status`
        }, { status: 202 });
        
    } catch (error) {
        return NextResponse.json({ error: 'Failed to parse file' }, { status: 400 });
    }
}

// CSV Parser
function parseCSVPayments(content: string): PaymentRequest[] {
    const records = parseCSV(content, {
        columns: true,
        skip_empty_lines: true
    });
    
    return records.map(r => ({
        mandateId: r.mandate_id,
        amount: parseFloat(r.amount),
        actionDate: r.action_date,
        reference: r.reference || ''
    }));
}

// JSON Parser
function parseJSONPayments(content: string): PaymentRequest[] {
    const data = JSON.parse(content);
    return data.payments.map(p => ({
        mandateId: p.mandateId,
        amount: p.amount,
        actionDate: p.actionDate,
        reference: p.reference || ''
    }));
}

// XML Parser
function parseXMLPayments(content: string): PaymentRequest[] {
    const parser = new XMLParser();
    const data = parser.parse(content);
    const payments = Array.isArray(data.PaymentBatch.Payment) 
        ? data.PaymentBatch.Payment 
        : [data.PaymentBatch.Payment];
    
    return payments.map(p => ({
        mandateId: p.MandateId,
        amount: parseFloat(p.Amount),
        actionDate: p.ActionDate,
        reference: p.Reference || ''
    }));
}
```

### Batch Status Endpoint

```typescript
// api/v1/files/[id]/status/route.ts

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    const batch = await getBatchJob(params.id);
    
    if (!batch) {
        return NextResponse.json({ error: 'Batch not found' }, { status: 404 });
    }
    
    return NextResponse.json({
        batchId: batch.id,
        status: batch.status,
        totalRecords: batch.totalRecords,
        processedRecords: batch.processedRecords,
        successfulRecords: batch.successfulRecords,
        failedRecords: batch.failedRecords,
        startedAt: batch.startedAt,
        completedAt: batch.completedAt
    });
}
```

### Files
- `api/v1/files/upload/route.ts`
- `api/v1/files/[id]/status/route.ts`
- `api/v1/files/[id]/results/route.ts`
- `lib/parsers/csv.ts`
- `lib/parsers/json.ts`
- `lib/parsers/xml.ts`
- `lib/batch-processor.ts`

---

## Task 4.3: File Upload UI (Payee)

### Component

```tsx
// app/payee/payments/upload/page.tsx

'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

export default function FileUploadPage() {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [result, setResult] = useState<BatchResult | null>(null);
    
    const onDrop = useCallback((acceptedFiles: File[]) => {
        setFile(acceptedFiles[0]);
        setResult(null);
    }, []);
    
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'text/csv': ['.csv'],
            'application/json': ['.json'],
            'application/xml': ['.xml']
        },
        maxFiles: 1
    });
    
    const handleUpload = async () => {
        if (!file) return;
        
        setUploading(true);
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            const response = await fetch('/api/v1/files/upload', {
                method: 'POST',
                headers: {
                    'Content-Type': file.type
                },
                body: await file.text()
            });
            
            const data = await response.json();
            setResult(data);
            
            // Poll for status if processing
            if (data.status === 'PROCESSING') {
                pollStatus(data.batchId);
            }
        } catch (error) {
            setResult({ success: false, error: 'Upload failed' });
        } finally {
            setUploading(false);
        }
    };
    
    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Batch Payment Upload</h1>
            
            {/* Format Info */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
                <h3 className="font-medium mb-2">Supported Formats</h3>
                <ul className="text-sm space-y-1">
                    <li><strong>CSV:</strong> mandate_id, amount, action_date, reference</li>
                    <li><strong>JSON:</strong> {"{ payments: [...] }"}</li>
                    <li><strong>XML:</strong> {"<PaymentBatch><Payment>...</Payment></PaymentBatch>"}</li>
                </ul>
                <a href="/templates" className="text-blue-600 text-sm mt-2 inline-block">
                    Download Templates →
                </a>
            </div>
            
            {/* Dropzone */}
            <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
                    ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
            >
                <input {...getInputProps()} />
                {file ? (
                    <div>
                        <p className="font-medium">{file.name}</p>
                        <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                    </div>
                ) : isDragActive ? (
                    <p>Drop the file here...</p>
                ) : (
                    <p>Drag & drop a file here, or click to select</p>
                )}
            </div>
            
            {/* Upload Button */}
            {file && !result && (
                <button
                    onClick={handleUpload}
                    disabled={uploading}
                    className="w-full mt-4 p-3 bg-blue-600 text-white rounded-lg disabled:opacity-50"
                >
                    {uploading ? 'Uploading...' : 'Upload & Process'}
                </button>
            )}
            
            {/* Results */}
            {result && (
                <div className={`mt-6 p-4 rounded-lg ${result.success ? 'bg-green-50' : 'bg-red-50'}`}>
                    {result.success ? (
                        <>
                            <h3 className="font-medium text-green-800 mb-2">
                                ✓ Upload Successful
                            </h3>
                            <div className="text-sm space-y-1">
                                <p>Batch ID: {result.batchId}</p>
                                <p>Total Records: {result.totalRecords}</p>
                                <p>Status: {result.status}</p>
                            </div>
                        </>
                    ) : (
                        <>
                            <h3 className="font-medium text-red-800 mb-2">
                                ✗ Upload Failed
                            </h3>
                            <div className="text-sm">
                                {result.errors?.map((e, i) => (
                                    <p key={i}>{e}</p>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
```

### Files
- `app/payee/payments/upload/page.tsx`
- `components/upload/FileDropzone.tsx`
- `components/upload/BatchResults.tsx`

---

## Task 4.4: Payment Executor Service

### Description
Background service that executes due payments.

### Implementation

```typescript
// services/payment-executor.ts

import { ethers } from 'ethers';
import cron from 'node-cron';

class PaymentExecutorService {
    private provider: ethers.Provider;
    private wallet: ethers.Wallet;
    private paymentQueue: ethers.Contract;
    
    constructor() {
        this.provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
        this.wallet = new ethers.Wallet(process.env.EXECUTOR_PRIVATE_KEY!, this.provider);
        this.paymentQueue = new ethers.Contract(
            PAYMENT_QUEUE_ADDRESS,
            PAYMENT_QUEUE_ABI,
            this.wallet
        );
    }
    
    // Run every 5 minutes
    start() {
        cron.schedule('*/5 * * * *', async () => {
            await this.executeDuePayments();
        });
        
        console.log('Payment executor started');
    }
    
    async executeDuePayments() {
        try {
            // Get due payments
            const duePayments = await this.paymentQueue.getDuePayments();
            
            if (duePayments.length === 0) {
                console.log('No due payments');
                return;
            }
            
            console.log(`Found ${duePayments.length} due payments`);
            
            // Execute in batches of 10
            const batchSize = 10;
            for (let i = 0; i < duePayments.length; i += batchSize) {
                const batch = duePayments.slice(i, i + batchSize);
                
                const tx = await this.paymentQueue.executeDuePayments(batch.length);
                await tx.wait();
                
                console.log(`Executed batch ${i / batchSize + 1}, tx: ${tx.hash}`);
            }
            
        } catch (error) {
            console.error('Execution error:', error);
        }
    }
}

// Start service
const executor = new PaymentExecutorService();
executor.start();
```

### Files
- `services/payment-executor.ts`
- `services/oracle-updater.ts` (if using custom oracle)

---

## Task 4.5: Reporting Dashboard

### Payee Analytics

```tsx
// app/payee/analytics/page.tsx

export default function AnalyticsPage() {
    return (
        <div className="max-w-6xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Analytics</h1>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-4 gap-4 mb-8">
                <MetricCard 
                    title="Total Collected (MTD)" 
                    value="$12,345.67" 
                    change="+15%" 
                />
                <MetricCard 
                    title="Active Mandates" 
                    value="156" 
                    change="+8" 
                />
                <MetricCard 
                    title="Success Rate" 
                    value="97.5%" 
                    change="+0.5%" 
                />
                <MetricCard 
                    title="Pending Queue" 
                    value="23" 
                />
            </div>
            
            {/* Charts */}
            <div className="grid grid-cols-2 gap-6 mb-8">
                <div className="p-6 border rounded-lg">
                    <h3 className="font-medium mb-4">Collections Over Time</h3>
                    <CollectionsChart data={collectionsData} />
                </div>
                <div className="p-6 border rounded-lg">
                    <h3 className="font-medium mb-4">Payment Status Distribution</h3>
                    <StatusPieChart data={statusData} />
                </div>
            </div>
            
            {/* Currency Breakdown */}
            <div className="p-6 border rounded-lg mb-8">
                <h3 className="font-medium mb-4">Collections by Currency</h3>
                <CurrencyBreakdownTable data={currencyData} />
            </div>
            
            {/* Recent Activity */}
            <div className="p-6 border rounded-lg">
                <h3 className="font-medium mb-4">Recent Payments</h3>
                <RecentPaymentsTable payments={recentPayments} />
            </div>
        </div>
    );
}
```

### Files
- `app/payee/analytics/page.tsx`
- `components/analytics/MetricCard.tsx`
- `components/analytics/CollectionsChart.tsx`
- `components/analytics/StatusPieChart.tsx`
- `components/analytics/CurrencyBreakdownTable.tsx`

---

## API Documentation

### OpenAPI Spec

```yaml
openapi: 3.0.0
info:
  title: Crypto Debit Order API
  version: 1.0.0
  description: API for managing crypto debit orders

servers:
  - url: https://api.cryptodebitorder.com/v1

security:
  - ApiKeyAuth: []

paths:
  /mandates:
    post:
      summary: Create mandate
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateMandateRequest'
      responses:
        '201':
          description: Mandate created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/MandateResponse'
                
  /payments:
    post:
      summary: Submit payment request
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreatePaymentRequest'
      responses:
        '201':
          description: Payment request submitted
          
  /files/upload:
    post:
      summary: Upload batch file
      requestBody:
        required: true
        content:
          text/csv:
            schema:
              type: string
              format: binary
          application/json:
            schema:
              $ref: '#/components/schemas/BatchPaymentRequest'
          application/xml:
            schema:
              type: string
              format: binary
      responses:
        '202':
          description: Batch accepted for processing

components:
  securitySchemes:
    ApiKeyAuth:
      type: apiKey
      in: header
      name: X-API-Key
      
  schemas:
    CreateMandateRequest:
      type: object
      required:
        - payerAddress
        - type
        - collectionAmount
        - maxAmount
        - baseCurrency
        - allowedCurrencies
        - startDate
        - endDate
      properties:
        payerAddress:
          type: string
        type:
          type: string
          enum: [RECURRING, ONCE_OFF]
        collectionAmount:
          type: number
        maxAmount:
          type: number
        baseCurrency:
          type: string
        allowedCurrencies:
          type: array
          items:
            type: string
        startDate:
          type: string
          format: date
        endDate:
          type: string
          format: date
        paymentDay:
          type: integer
        periodUnit:
          type: integer
        periodType:
          type: string
          enum: [DAY, WEEK, MONTH, YEAR]
```

### Files
- `docs/openapi.yaml`
- `docs/api-guide.md`

---

## Deployment Checklist

### API
- [ ] API endpoints deployed
- [ ] API key management implemented
- [ ] Rate limiting configured
- [ ] CORS configured
- [ ] API documentation published

### File Upload
- [ ] CSV parser tested
- [ ] JSON parser tested
- [ ] XML parser tested
- [ ] Batch processing working
- [ ] Status polling working

### Services
- [ ] Payment executor running
- [ ] Monitoring configured
- [ ] Alerts set up

### UI
- [ ] File upload page working
- [ ] Analytics dashboard working
- [ ] API key management UI

---

## Files Summary

| File | Purpose |
|------|---------|
| `api/v1/mandates/route.ts` | Mandate API endpoints |
| `api/v1/payments/route.ts` | Payment API endpoints |
| `api/v1/files/upload/route.ts` | File upload endpoint |
| `lib/parsers/*.ts` | File format parsers |
| `services/payment-executor.ts` | Background executor |
| `app/payee/payments/upload/page.tsx` | Upload UI |
| `app/payee/analytics/page.tsx` | Analytics dashboard |
| `docs/openapi.yaml` | API specification |

---

## Future Enhancements

- ISO 20022 message support (PAIN.009, PACS.003)
- Webhook notifications for payment events
- Multi-chain support
- Retry logic for failed payments
- Advanced analytics and reporting
