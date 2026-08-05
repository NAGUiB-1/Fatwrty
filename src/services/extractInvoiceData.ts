import type { ExtractedTotals, InvoiceItem, OcrResult, UnitType } from '../types/invoice';
import { calculateDiscount } from '../utils/calculations';
import { createId } from '../utils/id';

const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
const persianDigits = '۰۱۲۳۴۵۶۷۸۹';

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[۰۱۲۳۴۵۶۷۸۹]/g, (digit) => String(persianDigits.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

function normalizeText(value: string): string {
  return normalizeDigits(value)
    .replace(/\u200f|\u200e/g, '')
    .replace(/\r/g, '')
    .replace(/[|¦]/g, ' | ')
    .replace(/\t/g, ' ');
}

function parseNumericToken(rawValue: string): number | undefined {
  let raw = rawValue.replace(/\s/g, '');
  if (!raw) return undefined;

  if (raw.includes(',') && raw.includes('.')) {
    // The final separator is generally the decimal separator in invoice values.
    if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
      raw = raw.replace(/\./g, '').replace(',', '.');
    } else {
      raw = raw.replace(/,/g, '');
    }
  } else if (raw.includes(',')) {
    const parts = raw.split(',');
    raw = parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2
      ? `${parts[0]}.${parts[1]}`
      : parts.join('');
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

interface NumericMatch {
  value: number;
  start: number;
  end: number;
}

function numberMatches(line: string): NumericMatch[] {
  const matches = line.matchAll(/-?(?:\d{1,3}(?:[,.]\d{3})+|\d+)(?:[.,]\d+)?/g);
  return [...matches]
    .map((match) => {
      const value = parseNumericToken(match[0]);
      if (value === undefined || match.index === undefined) return undefined;
      return { value, start: match.index, end: match.index + match[0].length };
    })
    .filter((match): match is NumericMatch => Boolean(match));
}

function isIntegerLike(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function detectUnit(line: string): { unit: UnitType; piecesPerCarton?: number; pieceNumberStart?: number } {
  const lower = line.toLowerCase();
  const cartonSignal = /(?:كرتون(?:ة|ه)?|كرتونة|كرتونه|carton|ctn\.?|case\b|cases\b|كرت\b)/i.test(lower);
  const pieceMatch = /(?:^|\s)(\d{1,4})\s*(?:قطعة|قطع|حبة|حبات|pcs?\.?|pieces?\.?|pc\.?)/i.exec(lower);
  const pieceSignal = /(?:قطعة|قطع|حبة|حبات|pcs?\.?|pieces?\.?|pc\.?)/i.test(lower);

  if (cartonSignal) {
    const pieces = pieceMatch ? Number(pieceMatch[1]) : undefined;
    return {
      unit: 'carton',
      piecesPerCarton: pieces && pieces > 0 ? pieces : undefined,
      pieceNumberStart: pieceMatch?.index === undefined ? undefined : pieceMatch.index + pieceMatch[0].indexOf(pieceMatch[1])
    };
  }

  if (pieceSignal) return { unit: 'piece' };
  return { unit: 'unknown' };
}

function isSummaryLine(line: string): boolean {
  return /(?:الإجمالي|الاجمالي|اجمالي|المجموع|خصم|الخصم|صافي|صافى|total|subtotal|discount|net\s*total|tax|ضريبة|vat)/i.test(line);
}

function isHeaderLine(line: string): boolean {
  return /(?:الصنف|البيان|الكمية|سعر\s*(?:الوحدة|البيع|الصنف)|item(?:\s*name)?|description|qty|quantity|unit\s*price|amount|barcode|باركود|رقم\s*الصنف)/i.test(line);
}

function isMetadataLine(line: string): boolean {
  return /(?:رقم\s*الفاتورة|فاتورة\s*رقم|invoice\s*(?:no\.?|number)?|\bdate\b|التاريخ|تاريخ|هاتف|جوال|tel\.?|mobile|trn|vat\s*(?:no)?|رقم\s*ضريبي)/i.test(line);
}

function extractName(line: string): string {
  return line
    .replace(/-?(?:\d{1,3}(?:[,.]\d{3})+|\d+)(?:[.,]\d+)?/g, ' ')
    .replace(/(?:كرتون(?:ة|ه)?|كرتونة|كرتونه|carton|ctn\.?|case\b|cases\b)/gi, ' ')
    .replace(/(?:قطعة|قطع|حبة|حبات|pcs?\.?|pieces?\.?|pc\.?)/gi, ' ')
    .replace(/(?:code|sku|كود|صنف)\s*[:#-]?/gi, ' ')
    .replace(/[|:/\\_—–-]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractSku(line: string): string | undefined {
  const match = /(?:sku|code|item\s*(?:no|number)?|كود(?:\s*الصنف)?|رقم\s*الصنف)\s*[:#-]?\s*([a-z0-9-]{3,})/i.exec(line);
  return match?.[1];
}

function inferItem(line: string): InvoiceItem | undefined {
  if (isSummaryLine(line) || isHeaderLine(line) || isMetadataLine(line)) return undefined;

  const unitDetails = detectUnit(line);
  const name = extractName(line);
  if (name.length < 2 || !/[A-Za-z\u0600-\u06FF]/.test(name)) return undefined;

  let numbers = numberMatches(line);
  if (numbers.length < 2) return undefined;

  // A "24 PCS" declaration belongs to the carton definition, not the price column.
  if (unitDetails.pieceNumberStart !== undefined) {
    numbers = numbers.filter((number) => number.start !== unitDetails.pieceNumberStart);
  }

  // Ignore clearly labelled item codes when estimating a price column.
  const skuMatch = /(?:sku|code|item\s*(?:no|number)?|كود(?:\s*الصنف)?|رقم\s*الصنف)\s*[:#-]?\s*([a-z0-9-]{3,})/i.exec(line);
  if (skuMatch?.index !== undefined) {
    const codeStart = skuMatch.index + skuMatch[0].lastIndexOf(skuMatch[1]);
    numbers = numbers.filter((number) => number.start !== codeStart);
  }

  if (numbers.length < 2) return undefined;

  let quantity: number | undefined;
  // Quantity normally appears before three or more financial columns. Avoid treating
  // a low product price as a quantity unless the row contains a unit signal.
  if (
    numbers.length >= 4 &&
    isIntegerLike(numbers[0].value) &&
    numbers[0].value > 0 &&
    (unitDetails.unit !== 'unknown' || numbers[0].value <= 100)
  ) {
    quantity = numbers.shift()?.value;
  }

  if (numbers.length < 2) return undefined;

  const values = numbers.map((number) => number.value);
  let priceBeforeDiscount: number | undefined;
  let priceAfterDiscount: number | undefined;
  let discountAmount: number | undefined;
  let lineTotal: number | undefined;

  if (values.length >= 4) {
    priceBeforeDiscount = values[values.length - 4];
    discountAmount = values[values.length - 3];
    priceAfterDiscount = values[values.length - 2];
    lineTotal = values[values.length - 1];
  } else if (values.length === 3) {
    priceBeforeDiscount = values[0];
    priceAfterDiscount = values[1];
    lineTotal = values[2];
  } else {
    priceBeforeDiscount = values[0];
    priceAfterDiscount = values[1];
  }

  // A percentage token in the inferred discount slot is not an invoice currency value.
  if (discountAmount !== undefined && /%|٪/.test(line)) {
    discountAmount = calculateDiscount(priceBeforeDiscount, priceAfterDiscount);
  }

  return {
    id: createId('ocr-item'),
    name,
    sku: extractSku(line),
    quantity,
    unit: unitDetails.unit,
    piecesPerCarton: unitDetails.piecesPerCarton,
    priceBeforeDiscount,
    discountAmount: calculateDiscount(priceBeforeDiscount, priceAfterDiscount, discountAmount),
    priceAfterDiscount,
    lineTotal,
    ocrLine: line
  };
}

function inferSplitItem(nameLine: string, valueLine: string): InvoiceItem | undefined {
  if (
    isSummaryLine(nameLine) || isHeaderLine(nameLine) || isMetadataLine(nameLine) ||
    isSummaryLine(valueLine) || isHeaderLine(valueLine) || isMetadataLine(valueLine)
  ) {
    return undefined;
  }

  const nameUnit = detectUnit(nameLine);
  const valueUnit = detectUnit(valueLine);
  const unitDetails = nameUnit.unit !== 'unknown' ? nameUnit : valueUnit;

  const name = extractName(nameLine);
  if (name.length < 2 || !/[A-Za-z\u0600-\u06FF]/.test(name)) return undefined;

  let numbers = numberMatches(valueLine);
  if (numbers.length < 2) return undefined;

  // A "24 PCS" declaration belongs to the carton definition, not the price column.
  if (unitDetails.pieceNumberStart !== undefined) {
    const valUnit = detectUnit(valueLine);
    if (valUnit.pieceNumberStart !== undefined) {
      numbers = numbers.filter((number) => number.start !== valUnit.pieceNumberStart);
    }
  }

  // Ignore clearly labelled item codes when estimating a price column.
  const skuMatch = /(?:sku|code|item\s*(?:no|number)?|كود(?:\s*الصنف)?|رقم\s*الصنف)\s*[:#-]?\s*([a-z0-9-]{3,})/i.exec(valueLine);
  if (skuMatch?.index !== undefined) {
    const codeStart = skuMatch.index + skuMatch[0].lastIndexOf(skuMatch[1]);
    numbers = numbers.filter((number) => number.start !== codeStart);
  }

  if (numbers.length < 2) return undefined;

  let quantity: number | undefined;
  // Quantity normally appears before three or more financial columns. Avoid treating
  // a low product price as a quantity unless the row contains a unit signal.
  if (
    numbers.length >= 4 &&
    isIntegerLike(numbers[0].value) &&
    numbers[0].value > 0 &&
    (unitDetails.unit !== 'unknown' || numbers[0].value <= 100)
  ) {
    quantity = numbers.shift()?.value;
  }

  if (numbers.length < 2) return undefined;

  const values = numbers.map((number) => number.value);
  let priceBeforeDiscount: number | undefined;
  let priceAfterDiscount: number | undefined;
  let discountAmount: number | undefined;
  let lineTotal: number | undefined;

  if (values.length >= 4) {
    priceBeforeDiscount = values[values.length - 4];
    discountAmount = values[values.length - 3];
    priceAfterDiscount = values[values.length - 2];
    lineTotal = values[values.length - 1];
  } else if (values.length === 3) {
    priceBeforeDiscount = values[0];
    priceAfterDiscount = values[1];
    lineTotal = values[2];
  } else {
    priceBeforeDiscount = values[0];
    priceAfterDiscount = values[1];
  }

  // A percentage token in the inferred discount slot is not an invoice currency value.
  if (discountAmount !== undefined && (/%|٪/.test(valueLine) || /%|٪/.test(nameLine))) {
    discountAmount = calculateDiscount(priceBeforeDiscount, priceAfterDiscount);
  }

  return {
    id: createId('ocr-item'),
    name,
    sku: extractSku(nameLine) || extractSku(valueLine),
    quantity,
    unit: unitDetails.unit,
    piecesPerCarton: unitDetails.piecesPerCarton,
    priceBeforeDiscount,
    discountAmount: calculateDiscount(priceBeforeDiscount, priceAfterDiscount, discountAmount),
    priceAfterDiscount,
    lineTotal,
    ocrLine: `${nameLine} \n ${valueLine}`
  };
}

function extractInvoiceNumber(text: string): string | undefined {
  const match = /(?:رقم\s*(?:الفاتورة)?|فاتورة\s*رقم|invoice\s*(?:no\.?|number)?|inv\.?\s*(?:no\.)?)\s*[:#\-]?\s*([a-z0-9][a-z0-9\-/]+)/i.exec(text);
  return match?.[1];
}

function normalizeDate(raw: string): string {
  const parts = raw.split(/[./-]/).map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return raw;
  const [first, second, third] = parts;
  const year = first > 1900 ? first : third > 1900 ? third : undefined;
  if (!year) return raw;
  const month = first > 1900 ? second : second;
  const day = first > 1900 ? third : first;
  if (month < 1 || month > 12 || day < 1 || day > 31) return raw;
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function extractInvoiceDate(text: string): string | undefined {
  const labeled = /(?:التاريخ|تاريخ|date)\s*[:\-]?\s*(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})/i.exec(text);
  const generic = /\b(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})\b/.exec(text);
  const raw = labeled?.[1] ?? generic?.[1];
  return raw ? normalizeDate(raw) : undefined;
}

function extractSupplier(lines: string[]): string | undefined {
  const labeled = lines.find((line) => /(?:المورد|اسم\s*المورد|supplier|vendor|شركة)/i.test(line));
  if (labeled) {
    const value = labeled
      .replace(/.*?(?:المورد|اسم\s*المورد|supplier|vendor|شركة)\s*[:\-]?/i, '')
      .trim();
    if (value.length >= 2 && !/\d{3,}/.test(value)) return value;
  }

  // A conservative fallback: an early text-only title tends to be the supplier name.
  return lines.slice(0, 6).find((line) => {
    const stripped = line.trim();
    return (
      stripped.length >= 3 &&
      !isHeaderLine(stripped) &&
      !isSummaryLine(stripped) &&
      !/(?:فاتورة|invoice|تاريخ|date|رقم)/i.test(stripped) &&
      numberMatches(stripped).length === 0
    );
  });
}

function lastNumber(line: string): number | undefined {
  const numbers = numberMatches(line);
  return numbers[numbers.length - 1]?.value;
}

function extractTotals(lines: string[]): ExtractedTotals | undefined {
  let totalBeforeDiscount: number | undefined;
  let totalDiscount: number | undefined;
  let totalAfterDiscount: number | undefined;

  lines.forEach((line) => {
    const amount = lastNumber(line);
    if (amount === undefined) return;
    const lower = line.toLowerCase();

    if (/(?:خصم|discount)/i.test(lower)) {
      totalDiscount ??= amount;
      return;
    }
    if (/(?:قبل\s*(?:الخصم)?|subtotal|sub\s*total|gross\s*total)/i.test(lower)) {
      totalBeforeDiscount ??= amount;
      return;
    }
    if (/(?:بعد\s*(?:الخصم)?|صافي|صافى|net\s*total|grand\s*total)/i.test(lower)) {
      totalAfterDiscount = amount;
      return;
    }
    if (/(?:الإجمالي|الاجمالي|اجمالي|total)/i.test(lower)) {
      totalAfterDiscount ??= amount;
    }
  });

  if (totalBeforeDiscount === undefined && totalAfterDiscount !== undefined && totalDiscount !== undefined) {
    totalBeforeDiscount = totalAfterDiscount + totalDiscount;
  }
  if (totalAfterDiscount === undefined && totalBeforeDiscount !== undefined && totalDiscount !== undefined) {
    totalAfterDiscount = Math.max(0, totalBeforeDiscount - totalDiscount);
  }

  if (totalBeforeDiscount === undefined && totalDiscount === undefined && totalAfterDiscount === undefined) {
    return undefined;
  }
  return { totalBeforeDiscount, totalDiscount, totalAfterDiscount };
}

/**
 * Turns raw OCR text into only the fields the parser can infer. It deliberately
 * never fabricates products or prices: uncertain values stay empty for review.
 */
export function extractInvoiceData(text: string): Pick<OcrResult, 'invoiceNumber' | 'invoiceDate' | 'supplier' | 'items' | 'totals' | 'warnings'> {
  const normalized = normalizeText(text);
  const lines = normalized
    .split('\n')
    .map((line) => line.replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);

  const items: InvoiceItem[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const item = inferItem(line);
    if (item) {
      items.push(item);
      continue;
    }

    if (i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      if (
        !isSummaryLine(line) && !isHeaderLine(line) && !isMetadataLine(line) &&
        !isSummaryLine(nextLine) && !isHeaderLine(nextLine) && !isMetadataLine(nextLine)
      ) {
        let combinedItem = inferSplitItem(line, nextLine);
        if (!combinedItem) {
          combinedItem = inferSplitItem(nextLine, line);
        }
        if (combinedItem) {
          items.push(combinedItem);
          i++; // Skip the next line as it is now processed as part of this item
          continue;
        }
      }
    }
  }
  const warnings: string[] = [];

  if (items.length === 0) {
    warnings.push('لم نستطع استخراج أصناف موثوقة. راجع النص وأضف الأصناف من شاشة المراجعة.');
  }
  if (items.some((item) => item.unit === 'unknown')) {
    warnings.push('هناك أصناف لم تُحدّد وحدتها بثقة؛ لن نفترض أنها كرتونة.');
  }
  if (items.some((item) => item.unit === 'carton' && !item.piecesPerCarton)) {
    warnings.push('أدخل عدد القطع داخل الكرتونة لعرض سعر القطعة وحساب الهامش بدقة.');
  }

  return {
    invoiceNumber: extractInvoiceNumber(normalized),
    invoiceDate: extractInvoiceDate(normalized),
    supplier: extractSupplier(lines),
    items,
    totals: extractTotals(lines),
    warnings
  };
}
