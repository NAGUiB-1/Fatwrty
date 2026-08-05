import { BadgeDollarSign, Calculator, CircleAlert, ReceiptText } from 'lucide-react';
import type { InvoiceRecord } from '../types/invoice';
import { calculateInvoiceTotals, calculateProfitTotals } from '../utils/calculations';
import { formatCurrency, formatPercent } from '../utils/format';

function SummaryRow({ label, value, emphasized = false }: { label: string; value: string; emphasized?: boolean }): JSX.Element {
  return (
    <div className="metric-row">
      <span className={`metric-label ${emphasized ? '!font-extrabold !text-ink' : ''}`}>{label}</span>
      <strong className={`metric-value number-ltr ${emphasized ? 'text-[0.95rem]' : ''}`}>{value}</strong>
    </div>
  );
}

export function InvoiceSummary({ invoice }: { invoice: InvoiceRecord }): JSX.Element {
  const totals = calculateInvoiceTotals(invoice);
  const profit = calculateProfitTotals(invoice.items);
  const needsPricing = profit.hasMissingSellingPrice || profit.hasMissingCost;

  return (
    <section className="space-y-4" aria-label="ملخص الفاتورة والربح">
      <div className="surface overflow-hidden">
        <div className="flex items-center gap-2 border-b-[1.5px] border-ink bg-ink px-4 py-3 text-paper">
          <ReceiptText size={18} aria-hidden="true" />
          <h2 className="text-[0.93rem] font-extrabold">إجمالي الفاتورة</h2>
          {totals.isEstimated ? <span className="mr-auto badge !border-cream/50 text-[0.6rem] text-cream">محسوب من الأصناف</span> : null}
        </div>
        <div className="px-4 py-1.5">
          <SummaryRow label="الإجمالي قبل الخصم" value={formatCurrency(totals.beforeDiscount)} />
          <SummaryRow label="الخصومات" value={formatCurrency(totals.discount)} />
          <SummaryRow label="الإجمالي بعد الخصم" value={formatCurrency(totals.afterDiscount)} emphasized />
        </div>
        {totals.isEstimated ? (
          <div className="flex gap-2 border-t border-ink/15 bg-[#f6ecd9] px-4 py-2.5 text-[0.66rem] font-semibold leading-5 text-muted">
            <Calculator className="mt-0.5 shrink-0 text-gold" size={15} aria-hidden="true" />
حُسبت إحدى القيم من الأصناف أو من فرق الإجماليات لأنّها لم تكن واضحة في الصورة.
          </div>
        ) : null}
      </div>

      <div className="surface overflow-hidden">
        <div className="flex items-center gap-2 border-b-[1.5px] border-ink bg-cream px-4 py-3">
          <BadgeDollarSign className="text-gold" size={19} aria-hidden="true" />
          <h2 className="text-[0.93rem] font-extrabold text-ink">ملخص الربح</h2>
        </div>
        <div className="px-4 py-1.5">
          <SummaryRow label="إجمالي التكلفة بعد الخصم" value={formatCurrency(profit.costAfterDiscount)} />
          <SummaryRow label="إجمالي سعر البيع" value={formatCurrency(profit.sellingTotal)} />
          <SummaryRow label="إجمالي الربح" value={profit.profit === undefined ? '—' : formatCurrency(profit.profit)} emphasized />
          <SummaryRow label="متوسط هامش الربح" value={formatPercent(profit.averageMargin)} emphasized />
        </div>
        {needsPricing ? (
          <div className="flex gap-2 border-t border-ink/15 bg-[#fff8e9] px-4 py-2.5 text-[0.66rem] font-semibold leading-5 text-[#70490e]">
            <CircleAlert className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
            أدخل أسعار البيع والتكلفة الناقصة وحدّد الوحدات غير الواضحة في المراجعة؛ لا نخمن ربحًا على أساس غير مؤكّد.
          </div>
        ) : null}
      </div>
    </section>
  );
}
