export type UnitType = 'piece' | 'carton' | 'unknown';

export type InvoiceStatus = 'preview' | 'review' | 'analysis';

export interface InvoiceItem {
  id: string;
  /** The supplier's item code when it could be read. */
  sku?: string;
  name: string;
  quantity?: number;
  unit: UnitType;
  /** Required to show carton / individual-piece prices safely. */
  piecesPerCarton?: number;
  /** Purchase price for one displayed unit, before discount. */
  priceBeforeDiscount?: number;
  /** Absolute discount for one displayed unit. */
  discountAmount?: number;
  /** Discount per single unit (when different from line discount). */
  discountPerUnit?: number;
  /** Purchase price for one displayed unit, after discount. */
  priceAfterDiscount?: number;
  /** OCR-provided line total, retained as a reference only. */
  lineTotal?: number;
  /** Merchant-entered selling price for the same displayed unit. */
  sellingPrice?: number;
  /** Basis for selling price: 'carton' or 'piece'. */
  sellingPriceBasis?: string;
  /** Tax amount for this line item. */
  taxAmount?: number;
  ocrLine?: string;
  confidence?: number;
}

export interface ExtractedTotals {
  totalBeforeDiscount?: number;
  totalDiscount?: number;
  totalAfterDiscount?: number;
}

export interface InvoiceRecord {
  id: string;
  status: InvoiceStatus;
  createdAt: string;
  updatedAt: string;
  sourceImage?: string;
  sourceFileName?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  supplier?: string;
  items: InvoiceItem[];
  totals?: ExtractedTotals;
  extractedText?: string;
  ocrConfidence?: number;
  ocrProvider?: string;
  ocrWarnings?: string[];
}

export interface OcrProgress {
  stage: 'reading' | 'extracting' | 'preparing';
  progress?: number;
}

export interface OcrResult {
  invoiceNumber?: string;
  invoiceDate?: string;
  supplier?: string;
  items: InvoiceItem[];
  totals?: ExtractedTotals;
  extractedText: string;
  confidence?: number;
  provider: string;
  warnings: string[];
}

export interface CalculatedInvoiceTotals {
  beforeDiscount?: number;
  discount?: number;
  afterDiscount?: number;
  isEstimated: boolean;
}

export interface CalculatedProfitTotals {
  costAfterDiscount?: number;
  sellingTotal?: number;
  profit?: number;
  averageMargin?: number;
  hasMissingCost: boolean;
  hasMissingSellingPrice: boolean;
}
