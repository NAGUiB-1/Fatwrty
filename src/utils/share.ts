import type { InvoiceItem, InvoiceRecord } from '../types/invoice';
import { calculateInvoiceTotals, calculateProfitMargin, getItemCostForProfit, getItemSellingPriceForProfit, getPriceAfterDiscount } from './calculations';
import { formatCurrency, formatPercent } from './format';

function itemPriceText(item: InvoiceItem, value?: number): string {
  if (value === undefined) return 'غير محدد';
  if (item.unit !== 'carton') return formatCurrency(value);
  if (!item.piecesPerCarton) return `${formatCurrency(value)} / أدخل عدد القطع`;
  return `${formatCurrency(value)} / ${formatCurrency(value / item.piecesPerCarton)}`;
}

export function buildInvoiceAnalysisText(invoice: InvoiceRecord): string {
  const totals = calculateInvoiceTotals(invoice);
  const lines = ['تحليل الفاتورة'];
  if (invoice.invoiceNumber) lines.push(`رقم الفاتورة: ${invoice.invoiceNumber}`);
  if (invoice.supplier) lines.push(`المورد: ${invoice.supplier}`);
  lines.push('');

  invoice.items.forEach((item) => {
    const margin = calculateProfitMargin(getItemCostForProfit(item), getItemSellingPriceForProfit(item));
    lines.push(`الصنف: ${item.name || 'صنف يحتاج مراجعة'}`);
    lines.push(`قبل الخصم: ${itemPriceText(item, item.priceBeforeDiscount)}`);
    lines.push(`بعد الخصم: ${itemPriceText(item, getPriceAfterDiscount(item))}`);
    lines.push(`سعر البيع: ${itemPriceText(item, item.sellingPrice)}`);
    lines.push(`الهامش: ${margin === undefined ? 'غير محدد' : margin < 0 ? `خسارة ${formatPercent(margin)}` : formatPercent(margin)}`);
    lines.push('----------------');
  });

  lines.push(`الإجمالي قبل الخصم: ${formatCurrency(totals.beforeDiscount)}`);
  lines.push(`الخصومات: ${formatCurrency(totals.discount)}`);
  lines.push(`الإجمالي بعد الخصم: ${formatCurrency(totals.afterDiscount)}`);
  return lines.join('\n');
}

export async function copyAnalysisText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const didCopy = document.execCommand('copy');
  textarea.remove();
  if (!didCopy) throw new Error('تعذر نسخ التحليل على هذا المتصفح.');
}

export async function shareAnalysisText(text: string): Promise<boolean> {
  if (!navigator.share) return false;
  await navigator.share({ title: 'تحليل فاتورتي', text });
  return true;
}
