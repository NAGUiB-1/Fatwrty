import type { InvoiceItem, OcrProgress, OcrResult, UnitType } from '../types/invoice';
import { createId } from '../utils/id';
import { extractInvoiceData } from './extractInvoiceData';

interface RemoteOcrItem {
  id?: string;
  name?: unknown;
  sku?: unknown;
  quantity?: unknown;
  unit?: unknown;
  piecesPerCarton?: unknown;
  priceBeforeDiscount?: unknown;
  discountAmount?: unknown;
  discountPerUnit?: unknown;
  priceAfterDiscount?: unknown;
  sellingPrice?: unknown;
  sellingPriceBasis?: unknown;
  taxAmount?: unknown;
  lineTotal?: unknown;
  confidence?: unknown;
}

interface RemoteOcrPayload {
  data?: RemoteOcrPayload;
  result?: RemoteOcrPayload;
  text?: unknown;
  extractedText?: unknown;
  invoiceNumber?: unknown;
  invoiceDate?: unknown;
  supplier?: unknown;
  items?: RemoteOcrItem[];
  totals?: {
    totalBeforeDiscount?: unknown;
    totalDiscount?: unknown;
    totalAfterDiscount?: unknown;
  };
  confidence?: unknown;
}

const toStringValue = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const toNumberValue = (value: unknown): number | undefined => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;

  let normalized = value
    .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/٬/g, '');
  if (normalized.includes(',') && normalized.includes('.')) normalized = normalized.replace(/,/g, '');
  else normalized = normalized.replace(',', '.');

  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
};

function normalizeUnit(value: unknown): UnitType {
  const text = String(value ?? '').toLowerCase();
  if (/(?:carton|ctn|case|كرتون|كرتونة|كرتونه)/i.test(text)) return 'carton';
  if (/(?:piece|pcs|pc|قطعة|حبة)/i.test(text)) return 'piece';
  return 'unknown';
}

function normalizeRemoteItem(item: RemoteOcrItem): InvoiceItem | undefined {
  const name = toStringValue(item.name);
  if (!name) return undefined;
  return {
    id: toStringValue(item.id) ?? createId('ocr-item'),
    name,
    sku: toStringValue(item.sku),
    quantity: toNumberValue(item.quantity),
    unit: normalizeUnit(item.unit),
    piecesPerCarton: toNumberValue(item.piecesPerCarton),
    priceBeforeDiscount: toNumberValue(item.priceBeforeDiscount),
    discountAmount: toNumberValue(item.discountAmount),
    discountPerUnit: toNumberValue(item.discountPerUnit),
    priceAfterDiscount: toNumberValue(item.priceAfterDiscount),
    lineTotal: toNumberValue(item.lineTotal),
    sellingPrice: toNumberValue(item.sellingPrice),
    sellingPriceBasis: toStringValue(item.sellingPriceBasis),
    taxAmount: toNumberValue(item.taxAmount),
    confidence: toNumberValue(item.confidence)
  };
}

function normalizeRemotePayload(payload: RemoteOcrPayload): OcrResult {
  const source = payload.data ?? payload.result ?? payload;
  const rawText = toStringValue(source.extractedText) ?? toStringValue(source.text) ?? '';
  const parsed = extractInvoiceData(rawText);
  const remoteItems = Array.isArray(source.items)
    ? source.items.map(normalizeRemoteItem).filter((item): item is InvoiceItem => Boolean(item))
    : [];
  const items = remoteItems.length > 0 ? remoteItems : parsed.items;
  const warnings = [...parsed.warnings];
  if (items.some((item) => item.unit === 'unknown') && !warnings.some((warning) => warning.includes('الوحدة'))) {
    warnings.push('هناك أصناف لم تُحدّد وحدتها بثقة؛ لن نفترض أنها كرتونة.');
  }
  if (items.some((item) => item.unit === 'carton' && !item.piecesPerCarton) && !warnings.some((warning) => warning.includes('عدد القطع'))) {
    warnings.push('أدخل عدد القطع داخل الكرتونة لعرض سعر القطعة وحساب الهامش بدقة.');
  }

  return {
    invoiceNumber: toStringValue(source.invoiceNumber) ?? parsed.invoiceNumber,
    invoiceDate: toStringValue(source.invoiceDate) ?? parsed.invoiceDate,
    supplier: toStringValue(source.supplier) ?? parsed.supplier,
    items,
    totals: {
      totalBeforeDiscount: toNumberValue(source.totals?.totalBeforeDiscount) ?? parsed.totals?.totalBeforeDiscount,
      totalDiscount: toNumberValue(source.totals?.totalDiscount) ?? parsed.totals?.totalDiscount,
      totalAfterDiscount: toNumberValue(source.totals?.totalAfterDiscount) ?? parsed.totals?.totalAfterDiscount
    },
    extractedText: rawText,
    confidence: toNumberValue(source.confidence),
    provider: 'ocr-api',
    warnings: parsed.warnings
  };
}

async function readWithConfiguredApi(file: File, endpoint: string, onProgress?: (progress: OcrProgress) => void): Promise<OcrResult> {
  onProgress?.({ stage: 'reading', progress: 0.1 });
  const body = new FormData();
  body.append('image', file, file.name);

  const response = await fetch(endpoint, {
    method: 'POST',
    body,
    headers: { Accept: 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`تعذر الوصول إلى خدمة قراءة الفواتير (${response.status}).`);
  }

  onProgress?.({ stage: 'extracting', progress: 0.75 });
  const payload = (await response.json()) as RemoteOcrPayload;
  onProgress?.({ stage: 'preparing', progress: 0.95 });
  return normalizeRemotePayload(payload);
}

async function readWithTesseract(file: File, onProgress?: (progress: OcrProgress) => void): Promise<OcrResult> {
  onProgress?.({ stage: 'reading', progress: 0.05 });
  const { createWorker } = await import('tesseract.js');
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;

  try {
    worker = await createWorker('ara+eng', 1, {
      logger: (message) => {
        const progress = typeof message.progress === 'number' ? message.progress : undefined;
        const status = String(message.status ?? '').toLowerCase();
        onProgress?.({
          stage: status.includes('recognizing') ? 'extracting' : 'reading',
          progress
        });
      }
    });
    const { data } = await worker.recognize(file);
    onProgress?.({ stage: 'preparing', progress: 0.98 });
    const parsed = extractInvoiceData(data.text);
    return {
      ...parsed,
      extractedText: data.text,
      confidence: data.confidence,
      provider: 'tesseract.js'
    };
  } finally {
    await worker?.terminate();
  }
}

/**
 * OCR boundary for the application. Set VITE_OCR_API_URL to connect any hosted
 * OCR provider that accepts multipart `image` and returns text and/or structured data.
 * Without it, the app runs genuine browser OCR through Tesseract.js.
 */
export async function analyzeInvoiceImage(file: File, onProgress?: (progress: OcrProgress) => void): Promise<OcrResult> {
  const configuredEndpoint = import.meta.env.VITE_OCR_API_URL?.trim();
  if (configuredEndpoint) return readWithConfiguredApi(file, configuredEndpoint, onProgress);
  return readWithTesseract(file, onProgress);
}
