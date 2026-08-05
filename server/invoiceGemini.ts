import { GoogleGenAI } from '@google/genai';
import {
  matchCatalogItem,
  validateQuantity,
  formatCatalogForPrompt,
} from './catalog';

interface GeminiItem {
  name?: string;
  sku?: string;
  quantity?: number;
  unit?: string;
  piecesPerCarton?: number;
  priceBeforeDiscount?: number;
  discountAmount?: number;
  discountPerUnit?: number;
  priceAfterDiscount?: number;
  sellingPrice?: number;
  sellingPriceBasis?: string;
  taxAmount?: number;
  lineTotal?: number;
}

interface GeminiResponse {
  invoiceNumber?: string;
  invoiceDate?: string;
  supplier?: string;
  items?: GeminiItem[];
  totals?: {
    totalBeforeDiscount?: number;
    totalDiscount?: number;
    totalAfterDiscount?: number;
  };
  warnings?: string[];
  extractedText?: string;
}

export interface InvoiceAnalysisResult {
  invoiceNumber?: string;
  invoiceDate?: string;
  supplier?: string;
  items: Array<{
    name: string;
    sku?: string;
    quantity?: number;
    unit: string;
    piecesPerCarton?: number;
    priceBeforeDiscount?: number;
    discountAmount?: number;
    discountPerUnit?: number;
    priceAfterDiscount?: number;
    sellingPrice?: number;
    sellingPriceBasis?: string;
    taxAmount?: number;
    lineTotal?: number;
  }>;
  totals?: {
    totalBeforeDiscount?: number;
    totalDiscount?: number;
    totalAfterDiscount?: number;
  };
  warnings: string[];
  extractedText?: string;
  confidence?: number;
  provider: string;
}

const ANALYSIS_PROMPT = `أنت محلل فواتير محترف. قم بتحليل صورة الفاتورة المرفقة واستخرج البيانات بتنسيق JSON فقط.

قائمة الأصناف الرسمية المعتمدة (يجب مطابقة اسم الصنف لأحد هذه الأسماء بالضبط):
${formatCatalogForPrompt()}

قواعد صارمة يجب اتباعها:
1. كل صنف يجب أن يطابق اسمًا من القائمة الرسمية أعلاه. إذا لم يتطابق الاسم، لا تضم الصنف في items بل أضف warning يوضح أن الصنف غير معتمد.
2. الكميات (quantity) يجب أن تكون أعدادًا صحيحة (Integer) فقط. إذا كانت الكمية عشرية مثل 18.0055، لا تقبلها بل أضف warning.
3. discountAmount هو إجمالي خصم السطر بالكامل (ليس خصم الوحدة).
4. لا تخصم discountAmount من sellingPrice. سعر البيع مستقل عن الخصم.
5. لا تخترع أصنافًا أو أسعارًا غير موجودة فعلاً في الفاتورة.
6. إذا لم تستطع قراءة قيمة بثقة، اتركها فارغة ولا تخمنها.

أعد JSON بالهيكل التالي فقط (بدون أي نص خارجه):
{
  "invoiceNumber": "رقم الفاتورة",
  "invoiceDate": "تاريخ الفاتورة بصيغة YYYY-MM-DD",
  "supplier": "اسم المورد",
  "items": [
    {
      "name": "اسم الصنف من القائمة الرسمية",
      "sku": "رقم الصنف إن وُجد",
      "quantity": "عدد صحيح فقط",
      "unit": "carton أو piece",
      "piecesPerCarton": "عدد القطع في الكرتونة",
      "priceBeforeDiscount": "سعر الوحدة قبل الخصم",
      "discountAmount": "إجمالي خصم السطر",
      "discountPerUnit": "خصم الوحدة إن وُجد",
      "priceAfterDiscount": "سعر الوحدة بعد الخصم",
      "sellingPrice": "سعر البيع",
      "sellingPriceBasis": "أساس سعر البيع (carton أو piece)",
      "taxAmount": "مبلغ الضريبة للسطر",
      "lineTotal": "إجمالي السطر"
    }
  ],
  "totals": {
    "totalBeforeDiscount": "الإجمالي قبل الخصم",
    "totalDiscount": "إجمالي الخصم",
    "totalAfterDiscount": "الإجمالي بعد الخصم"
  },
  "warnings": [],
  "extractedText": "النص المستخرج من الفاتورة إن أمكن"
}`;

/**
 * Encode an ArrayBuffer as a base-64 string without using Node.js Buffer.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const lookup =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let base64 = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const byte1 = bytes[i]!;
    const byte2 = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const byte3 = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    base64 += lookup[(byte1 >> 2) & 0x3f];
    base64 += lookup[((byte1 << 4) | (byte2 >> 4)) & 0x3f];
    base64 +=
      i + 1 < bytes.length
        ? lookup[((byte2 << 2) | (byte3 >> 6)) & 0x3f]
        : '=';
    base64 += i + 2 < bytes.length ? lookup[byte3 & 0x3f] : '=';
  }
  return base64;
}

/**
 * Analyze an invoice image using Google Gemini.
 * Validates each item against the official catalog and enforces integer quantities.
 */
export async function analyzeInvoiceImage(
  imageBuffer: ArrayBuffer,
  mimeType: string,
): Promise<InvoiceAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  const ai = new GoogleGenAI({ apiKey });
  const base64Image = arrayBufferToBase64(imageBuffer);

  const response = await ai.models.generateContent({
    model: modelName,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: base64Image } },
          { text: ANALYSIS_PROMPT },
        ],
      },
    ],
    config: { responseMimeType: 'application/json' },
  });

  const rawText = response.text ?? '';
  if (!rawText.trim()) {
    return {
      items: [],
      warnings: ['لم يُرجع Gemini أي بيانات.'],
      provider: 'gemini',
    };
  }

  let parsed: GeminiResponse;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      items: [],
      warnings: ['فشل تحليل استجابة Gemini كـ JSON.'],
      extractedText: rawText,
      provider: 'gemini',
    };
  }

  const warnings: string[] = [...(parsed.warnings ?? [])];
  const validatedItems: InvoiceAnalysisResult['items'] = [];

  for (const item of parsed.items ?? []) {
    // Validate name against catalog
    const match = matchCatalogItem(item.name ?? '');
    if (!match.matched) {
      warnings.push(match.warning ?? `الصنف "${item.name}" غير معتمد.`);
      continue;
    }

    // Validate quantity is integer
    let validQuantity: number | undefined;
    if (item.quantity !== undefined && item.quantity !== null) {
      const qResult = validateQuantity(item.quantity);
      if (qResult.warning) {
        warnings.push(qResult.warning);
        continue;
      }
      validQuantity = qResult.value;
    }

    validatedItems.push({
      name: match.catalogItem!.name,
      sku: item.sku || undefined,
      quantity: validQuantity,
      unit: item.unit || 'carton',
      piecesPerCarton:
        item.piecesPerCarton ?? match.catalogItem!.piecesPerCarton,
      priceBeforeDiscount: item.priceBeforeDiscount,
      discountAmount: item.discountAmount,
      discountPerUnit: item.discountPerUnit,
      priceAfterDiscount: item.priceAfterDiscount,
      sellingPrice: item.sellingPrice,
      sellingPriceBasis: item.sellingPriceBasis,
      taxAmount: item.taxAmount,
      lineTotal: item.lineTotal,
    });
  }

  return {
    invoiceNumber: parsed.invoiceNumber,
    invoiceDate: parsed.invoiceDate,
    supplier: parsed.supplier,
    items: validatedItems,
    totals: parsed.totals,
    warnings,
    extractedText: parsed.extractedText,
    confidence: 0.9,
    provider: 'gemini',
  };
}
