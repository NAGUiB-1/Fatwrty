import { Boxes, CircleAlert, Trash2 } from 'lucide-react';
import type { InvoiceItem, UnitType } from '../types/invoice';

interface ReviewItemEditorProps {
  item: InvoiceItem;
  index: number;
  onChange: (item: InvoiceItem) => void;
  onRemove: () => void;
}

function numericValue(value?: number): string {
  return value === undefined || Number.isNaN(value) ? '' : String(value);
}

function readNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const normalized = value
    .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/٬/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function ReviewItemEditor({ item, index, onChange, onRemove }: ReviewItemEditorProps): JSX.Element {
  const change = <K extends keyof InvoiceItem>(key: K, value: InvoiceItem[K]) => onChange({ ...item, [key]: value });
  const unknownUnit = item.unit === 'unknown';

  return (
    <article className={`overflow-hidden rounded-2xl border-[1.5px] bg-paper ${unknownUnit ? 'border-gold shadow-hard-gold' : 'border-ink shadow-hard'}`}>
      <div className={`flex items-center justify-between gap-3 border-b-[1.5px] px-4 py-3 ${unknownUnit ? 'border-gold bg-[#fff8e9]' : 'border-ink bg-cream'}`}>
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-ink bg-paper text-[0.7rem] font-extrabold">{index + 1}</span>
          <div>
            <p className="text-[0.78rem] font-extrabold">مراجعة الصنف</p>
            {unknownUnit ? <p className="mt-0.5 flex items-center gap-1 text-[0.62rem] font-bold text-[#8a5a13]"><CircleAlert size={12} aria-hidden="true" /> يلزم تحديد الوحدة</p> : null}
          </div>
        </div>
        <button type="button" className="icon-button focus-ring h-8 w-8 !rounded-lg border-loss !bg-[#fff5f2] text-loss" onClick={onRemove} aria-label="حذف الصنف">
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_0.72fr]">
          <label>
            <span className="field-label">اسم الصنف</span>
            <input className="field-control" value={item.name} onChange={(event) => change('name', event.target.value)} placeholder="مثال: ذرة كريستال" />
          </label>
          <label>
            <span className="field-label">رقم الصنف / الكود</span>
            <input className="field-control" dir="ltr" value={item.sku ?? ''} onChange={(event) => change('sku', event.target.value || undefined)} placeholder="اختياري" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label>
            <span className="field-label">الكمية</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" inputMode="decimal" value={numericValue(item.quantity)} onChange={(event) => change('quantity', readNumber(event.target.value))} placeholder="1" />
          </label>
          <label>
            <span className="field-label">الوحدة</span>
            <select className="field-control" value={item.unit} onChange={(event) => change('unit', event.target.value as UnitType)}>
              <option value="unknown">مراجعة الوحدة</option>
              <option value="piece">قطعة</option>
              <option value="carton">كرتونة</option>
            </select>
          </label>
          {item.unit === 'carton' ? (
            <label>
              <span className="field-label">قطع / كرتونة</span>
              <input className="field-control number-ltr" type="number" min="1" step="1" inputMode="numeric" value={numericValue(item.piecesPerCarton)} onChange={(event) => change('piecesPerCarton', readNumber(event.target.value))} placeholder="24" />
            </label>
          ) : (
            <div className="hidden sm:block" aria-hidden="true" />
          )}
        </div>

        {item.unit === 'carton' ? (
          <div className="flex items-start gap-2 rounded-xl border border-ink/20 bg-[#f6ecd9] px-3 py-2 text-[0.66rem] font-semibold leading-5 text-muted">
            <Boxes className="mt-0.5 shrink-0 text-gold" size={15} aria-hidden="true" />
            أدخل الأسعار بوحدة الكرتونة. سيحسب التطبيق سعر القطعة تلقائيًا من عدد القطع.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label>
            <span className="field-label">قبل الخصم</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" inputMode="decimal" value={numericValue(item.priceBeforeDiscount)} onChange={(event) => change('priceBeforeDiscount', readNumber(event.target.value))} placeholder="0.00" />
          </label>
          <label>
            <span className="field-label">قيمة الخصم</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" inputMode="decimal" value={numericValue(item.discountAmount)} onChange={(event) => change('discountAmount', readNumber(event.target.value))} placeholder="0.00" />
          </label>
          <label>
            <span className="field-label">بعد الخصم</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" inputMode="decimal" value={numericValue(item.priceAfterDiscount)} onChange={(event) => change('priceAfterDiscount', readNumber(event.target.value))} placeholder="0.00" />
          </label>
          <label>
            <span className="field-label">سعر البيع</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" inputMode="decimal" value={numericValue(item.sellingPrice)} onChange={(event) => change('sellingPrice', readNumber(event.target.value))} placeholder="أدخله أنت" />
          </label>
        </div>
      </div>
    </article>
  );
}
