import { Boxes, CircleAlert, Pencil, Tag } from 'lucide-react';
import type { InvoiceItem } from '../types/invoice';
import {
  calculateProfitMargin,
  calculateUnitPrice,
  getItemCostForProfit,
  getItemSellingPriceForProfit,
  getPriceAfterDiscount
} from '../utils/calculations';
import { formatCurrency, formatPercent, unitLabel } from '../utils/format';

interface ProductCardProps {
  item: InvoiceItem;
  onEdit?: () => void;
}

function PriceDisplay({ item, value }: { item: InvoiceItem; value?: number }): JSX.Element {
  if (value === undefined) return <span className="text-muted">غير محدد</span>;

  if (item.unit !== 'carton') {
    return <span className="number-ltr">{formatCurrency(value)}</span>;
  }

  const piecePrice = calculateUnitPrice(value, item.piecesPerCarton);
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="number-ltr whitespace-nowrap">
        {formatCurrency(value)} <span className="text-muted">/</span> {piecePrice === undefined ? '—' : formatCurrency(piecePrice)}
      </span>
      <span className="text-[0.59rem] font-bold text-muted">كرتونة / قطعة</span>
    </span>
  );
}

export function ProductCard({ item, onEdit }: ProductCardProps): JSX.Element {
  const afterDiscount = getPriceAfterDiscount(item);
  const margin = calculateProfitMargin(getItemCostForProfit(item), getItemSellingPriceForProfit(item));
  const needsUnitReview = item.unit === 'unknown' || (item.unit === 'carton' && !item.piecesPerCarton);

  return (
    <article className="surface overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-ink/20 bg-[#f6ecd9] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-[0.95rem] font-extrabold leading-6 text-ink">{item.name || 'صنف يحتاج مراجعة الاسم'}</h3>
            {item.sku ? <span className="badge text-muted"><Tag size={11} aria-hidden="true" /><span dir="ltr">{item.sku}</span></span> : null}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className={`badge ${needsUnitReview ? 'text-[#8a5a13]' : 'text-forest'}`}>
              {needsUnitReview ? <CircleAlert size={12} aria-hidden="true" /> : <Boxes size={12} aria-hidden="true" />}
              {needsUnitReview ? 'مراجعة الوحدة' : unitLabel(item.unit)}
              {item.unit === 'carton' && item.piecesPerCarton ? ` • ${item.piecesPerCarton} قطعة` : ''}
            </span>
            {item.quantity && item.quantity !== 1 ? <span className="badge text-muted">الكمية: <b className="number-ltr">{item.quantity}</b></span> : null}
          </div>
        </div>
        {onEdit ? (
          <button type="button" className="icon-button focus-ring h-9 w-9 shrink-0 !rounded-lg" aria-label={`تعديل ${item.name}`} onClick={onEdit}>
            <Pencil size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <dl className="px-4 py-1">
        <div className="metric-row">
          <dt className="metric-label">قبل الخصم</dt>
          <dd className="metric-value"><PriceDisplay item={item} value={item.priceBeforeDiscount} /></dd>
        </div>
        <div className="metric-row">
          <dt className="metric-label">بعد الخصم</dt>
          <dd className="metric-value"><PriceDisplay item={item} value={afterDiscount} /></dd>
        </div>
        <div className="metric-row">
          <dt className="metric-label">سعر البيع</dt>
          <dd className="metric-value"><PriceDisplay item={item} value={item.sellingPrice} /></dd>
        </div>
        <div className="metric-row">
          <dt className="metric-label">هامش الربح</dt>
          <dd className={`metric-value ${margin !== undefined && margin < 0 ? 'text-loss' : ''}`}>
            {margin === undefined ? (
              <span className="text-muted">{needsUnitReview ? 'حدّد الوحدة أولًا' : 'أدخل سعر البيع'}</span>
            ) : margin < 0 ? (
              <span className="inline-flex items-center gap-1.5"><CircleAlert size={15} aria-hidden="true" /> خسارة <span className="number-ltr">{formatPercent(margin)}</span></span>
            ) : (
              <span className="number-ltr">{formatPercent(margin)}</span>
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
