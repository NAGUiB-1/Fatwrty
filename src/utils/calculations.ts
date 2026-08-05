import type {
  CalculatedInvoiceTotals,
  CalculatedProfitTotals,
  InvoiceItem,
  InvoiceRecord
} from '../types/invoice';

const isValidAmount = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value) && value >= 0;

const safeQuantity = (item: InvoiceItem): number =>
  isValidAmount(item.quantity) && item.quantity > 0 ? item.quantity : 1;

/** Calculates a single piece cost from a carton amount and its actual piece count. */
export function calculateUnitPrice(cartonPrice?: number, piecesPerCarton?: number): number | undefined {
  if (!isValidAmount(cartonPrice) || !piecesPerCarton || piecesPerCarton <= 0) return undefined;
  return cartonPrice / piecesPerCarton;
}

/** Uses the stated discount where available, otherwise derives it from two prices. */
export function calculateDiscount(
  priceBeforeDiscount?: number,
  priceAfterDiscount?: number,
  statedDiscount?: number
): number | undefined {
  if (isValidAmount(statedDiscount)) return statedDiscount;
  if (isValidAmount(priceBeforeDiscount) && isValidAmount(priceAfterDiscount)) {
    return Math.max(0, priceBeforeDiscount - priceAfterDiscount);
  }
  return undefined;
}

export function getPriceAfterDiscount(item: InvoiceItem): number | undefined {
  if (isValidAmount(item.priceAfterDiscount)) return item.priceAfterDiscount;
  if (isValidAmount(item.priceBeforeDiscount) && isValidAmount(item.discountAmount)) {
    return Math.max(0, item.priceBeforeDiscount - item.discountAmount);
  }
  return undefined;
}

/** Profit amount, evaluated on a matching unit (piece for cartons). */
export function calculateProfit(costAfterDiscount?: number, sellingPrice?: number): number | undefined {
  if (!isValidAmount(costAfterDiscount) || !isValidAmount(sellingPrice)) return undefined;
  return sellingPrice - costAfterDiscount;
}

/** ((sale - cost) / sale) * 100. Negative results indicate a loss. */
export function calculateProfitMargin(costAfterDiscount?: number, sellingPrice?: number): number | undefined {
  if (!isValidAmount(costAfterDiscount) || !isValidAmount(sellingPrice) || sellingPrice <= 0) return undefined;
  return ((sellingPrice - costAfterDiscount) / sellingPrice) * 100;
}

export function getItemCostForProfit(item: InvoiceItem): number | undefined {
  // Unknown means exactly that: never turn it into a piece or a carton silently.
  if (item.unit === 'unknown') return undefined;
  const afterDiscount = getPriceAfterDiscount(item);
  if (item.unit === 'carton') {
    return calculateUnitPrice(afterDiscount, item.piecesPerCarton);
  }
  return afterDiscount;
}

export function getItemSellingPriceForProfit(item: InvoiceItem): number | undefined {
  if (item.unit === 'unknown') return undefined;
  if (item.unit === 'carton') {
    return calculateUnitPrice(item.sellingPrice, item.piecesPerCarton);
  }
  return item.sellingPrice;
}

export function getLinePrice(item: InvoiceItem, price?: number): number | undefined {
  if (!isValidAmount(price)) return undefined;
  return price * safeQuantity(item);
}

export function calculateInvoiceTotals(invoice: Pick<InvoiceRecord, 'items' | 'totals'>): CalculatedInvoiceTotals {
  const derivedBefore = invoice.items.reduce((sum, item) => sum + (getLinePrice(item, item.priceBeforeDiscount) ?? 0), 0);
  const derivedAfter = invoice.items.reduce((sum, item) => sum + (getLinePrice(item, getPriceAfterDiscount(item)) ?? 0), 0);
  const derivedDiscount = Math.max(0, derivedBefore - derivedAfter);
  const hasCalculatedValues = invoice.items.some(
    (item) => isValidAmount(item.priceBeforeDiscount) || isValidAmount(getPriceAfterDiscount(item))
  );

  const reportedBefore = invoice.totals?.totalBeforeDiscount;
  const reportedDiscount = invoice.totals?.totalDiscount;
  const reportedAfter = invoice.totals?.totalAfterDiscount;

  const beforeDiscount = isValidAmount(reportedBefore)
    ? reportedBefore
    : hasCalculatedValues
      ? derivedBefore
      : undefined;

  const afterDiscount = isValidAmount(reportedAfter)
    ? reportedAfter
    : beforeDiscount !== undefined && isValidAmount(reportedDiscount)
      ? Math.max(0, beforeDiscount - reportedDiscount)
      : hasCalculatedValues
        ? derivedAfter
        : undefined;

  const discount = isValidAmount(reportedDiscount)
    ? reportedDiscount
    : beforeDiscount !== undefined && afterDiscount !== undefined
      ? Math.max(0, beforeDiscount - afterDiscount)
      : hasCalculatedValues
        ? derivedDiscount
        : undefined;

  return {
    beforeDiscount,
    discount,
    afterDiscount,
    isEstimated: !isValidAmount(reportedBefore) || !isValidAmount(reportedAfter)
  };
}

export function calculateProfitTotals(items: InvoiceItem[]): CalculatedProfitTotals {
  let costAfterDiscount = 0;
  let sellingTotal = 0;
  let hasMissingCost = false;
  let hasMissingSellingPrice = false;

  items.forEach((item) => {
    const quantity = safeQuantity(item);
    const cost = getPriceAfterDiscount(item);
    if (isValidAmount(cost)) costAfterDiscount += cost * quantity;
    else hasMissingCost = true;

    // The purchase total is still useful, but a sale/profit aggregate must not
    // silently pick a basis for an unreviewed unit or an incomplete carton.
    if (item.unit === 'unknown' || (item.unit === 'carton' && !item.piecesPerCarton)) {
      hasMissingSellingPrice = true;
      return;
    }

    if (isValidAmount(item.sellingPrice)) sellingTotal += item.sellingPrice * quantity;
    else hasMissingSellingPrice = true;
  });

  const completeCost = !hasMissingCost && items.length > 0;
  const completeSelling = !hasMissingSellingPrice && items.length > 0;
  const profit = completeCost && completeSelling ? sellingTotal - costAfterDiscount : undefined;
  const averageMargin = profit !== undefined && sellingTotal > 0 ? (profit / sellingTotal) * 100 : undefined;

  return {
    costAfterDiscount: completeCost ? costAfterDiscount : undefined,
    sellingTotal: completeSelling ? sellingTotal : undefined,
    profit,
    averageMargin,
    hasMissingCost,
    hasMissingSellingPrice
  };
}
