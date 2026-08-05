/**
 * Official product catalog for invoice validation.
 * Only items matching these names are accepted by the backend.
 */

export interface CatalogItem {
  name: string;
  piecesPerCarton: number;
  isNew: boolean;
}

export const OFFICIAL_CATALOG: CatalogItem[] = [
  { name: 'سمن 55 جم', piecesPerCarton: 36, isNew: false },
  { name: 'سمن 350 جم', piecesPerCarton: 12, isNew: false },
  { name: 'سمن 700 كجم', piecesPerCarton: 6, isNew: false },
  { name: 'سمن 1 ك صافي', piecesPerCarton: 6, isNew: false },
  { name: 'سمن 1.5 كجم', piecesPerCarton: 4, isNew: false },
  { name: 'سمن 2 ك صافي', piecesPerCarton: 4, isNew: false },
  { name: 'سمن 2.5 كجم', piecesPerCarton: 4, isNew: false },
  { name: 'سمن 4.25 كجم', piecesPerCarton: 1, isNew: false },
  { name: 'سمن 11 كجم', piecesPerCarton: 1, isNew: false },
  { name: 'ذرة سبراي 200 ملي', piecesPerCarton: 12, isNew: true },
  { name: 'زيت ذرة 700 مللي', piecesPerCarton: 6, isNew: true },
  { name: 'ذرة 1 لتر', piecesPerCarton: 6, isNew: true },
  { name: 'زيت ذرة 1.6 لتر', piecesPerCarton: 6, isNew: true },
  { name: 'زيت ذرة 2.2 لتر', piecesPerCarton: 4, isNew: true },
  { name: 'زيت ذرة 3.5 لتر', piecesPerCarton: 4, isNew: true },
  { name: 'عباد سبراي 200 ملي', piecesPerCarton: 12, isNew: true },
  { name: 'زيت عباد 700 مللي', piecesPerCarton: 6, isNew: true },
  { name: 'عباد 1 لتر', piecesPerCarton: 6, isNew: true },
  { name: 'زيت عباد 1.6 لتر', piecesPerCarton: 6, isNew: true },
  { name: 'زيت عباد 2.2 لتر', piecesPerCarton: 4, isNew: true },
  { name: 'زيت عباد 5 لتر', piecesPerCarton: 2, isNew: true },
  { name: 'زيت عباد 10 لتر', piecesPerCarton: 1, isNew: true },
  { name: 'زيت الممتاز 700 مللي', piecesPerCarton: 12, isNew: false },
  { name: 'زيت الممتاز 1 لتر', piecesPerCarton: 12, isNew: false },
  { name: 'زيت الممتاز 2.5 لتر', piecesPerCarton: 4, isNew: false },
  { name: 'زيت الممتاز 4.5 لتر', piecesPerCarton: 4, isNew: true },
];

/**
 * Normalize Arabic text for fuzzy matching.
 * Handles common OCR variations and orthographic differences.
 */
function normalizeForMatch(text: string): string {
  return (
    text
      .trim()
      .replace(/\s+/g, ' ')
      // Normalize Arabic alef variants
      .replace(/[أإآ]/g, 'ا')
      // Normalize taa marbuta to haa
      .replace(/ة/g, 'ه')
      // Normalize alef maqsura to yaa
      .replace(/ى/g, 'ي')
      // Normalize short forms
      .replace(/\bملي\b/g, 'مللي')
      .toLowerCase()
  );
}

export interface CatalogMatchResult {
  matched: boolean;
  catalogItem?: CatalogItem;
  warning?: string;
}

/**
 * Match an item name against the official catalog.
 * Uses normalized string comparison with token-overlap fallback.
 */
export function matchCatalogItem(inputName: string): CatalogMatchResult {
  if (!inputName || !inputName.trim()) {
    return { matched: false, warning: 'اسم الصنف فارغ.' };
  }

  const normalizedInput = normalizeForMatch(inputName);

  // 1. Exact match after normalization
  const exact = OFFICIAL_CATALOG.find(
    (item) => normalizeForMatch(item.name) === normalizedInput,
  );
  if (exact) return { matched: true, catalogItem: exact };

  // 2. One contains the other (after normalization)
  const contains = OFFICIAL_CATALOG.find((item) => {
    const n = normalizeForMatch(item.name);
    return normalizedInput.includes(n) || n.includes(normalizedInput);
  });
  if (contains) return { matched: true, catalogItem: contains };

  // 3. Token-overlap scoring (threshold ≥ 0.7)
  const inputTokens = new Set(
    normalizedInput.split(/\s+/).filter(Boolean),
  );
  let bestMatch: CatalogItem | undefined;
  let bestScore = 0;

  for (const item of OFFICIAL_CATALOG) {
    const catalogTokens = new Set(
      normalizeForMatch(item.name).split(/\s+/).filter(Boolean),
    );
    let overlap = 0;
    for (const token of inputTokens) {
      if (catalogTokens.has(token)) overlap++;
    }
    const score = overlap / Math.max(inputTokens.size, catalogTokens.size);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = item;
    }
  }

  if (bestScore >= 0.7 && bestMatch) {
    return { matched: true, catalogItem: bestMatch };
  }

  return {
    matched: false,
    warning: `الصنف "${inputName}" غير موجود في القائمة الرسمية.`,
  };
}

/**
 * Validate that a quantity is a non-negative integer.
 * Decimal or non-finite values produce a warning.
 */
export function validateQuantity(
  quantity: number,
): { value?: number; warning?: string } {
  if (!Number.isFinite(quantity)) {
    return { warning: `الكمية "${quantity}" غير صالحة.` };
  }
  if (!Number.isInteger(quantity)) {
    return { warning: `الكمية "${quantity}" عشرية؛ يُشترط عدد صحيح فقط.` };
  }
  if (quantity < 0) {
    return { warning: `الكمية "${quantity}" سالبة.` };
  }
  return { value: quantity };
}

/**
 * Build a formatted catalog string for inclusion in the Gemini prompt.
 */
export function formatCatalogForPrompt(): string {
  return OFFICIAL_CATALOG.map((item, i) => {
    const newTag = item.isNew ? ' جديد' : '';
    return `${i + 1}. ${item.name} (${item.piecesPerCarton} قطعة/كرتونة)${newTag}`;
  }).join('\n');
}
