import { ArrowLeft, ClipboardCheck, FileText, Plus, Save, ScanText, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { PageTop } from '../components/PageTop';
import { ReviewItemEditor } from '../components/ReviewItemEditor';
import { StatusNotice } from '../components/StatusNotice';
import { useInvoiceWorkspace } from '../hooks/useInvoiceWorkspace';
import type { ExtractedTotals, InvoiceItem } from '../types/invoice';
import { createId } from '../utils/id';

function toOptionalNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function ReviewPage(): JSX.Element {
  const navigate = useNavigate();
  const { currentInvoice, updateInvoice, saveCurrentInvoice } = useInvoiceWorkspace();
  const [notice, setNotice] = useState<string | null>(null);

  if (!currentInvoice) return <Navigate to="/" replace />;

  const updateItem = (id: string, nextItem: InvoiceItem) => {
    updateInvoice((invoice) => ({ ...invoice, items: invoice.items.map((item) => (item.id === id ? nextItem : item)) }));
  };

  const removeItem = (id: string) => {
    updateInvoice((invoice) => ({ ...invoice, items: invoice.items.filter((item) => item.id !== id) }));
  };

  const addItem = () => {
    updateInvoice((invoice) => ({
      ...invoice,
      items: [
        ...invoice.items,
        { id: createId('manual-item'), name: '', quantity: 1, unit: 'unknown' }
      ]
    }));
  };

  const updateTotals = (key: keyof ExtractedTotals, value: number | undefined) => {
    updateInvoice((invoice) => ({ ...invoice, totals: { ...invoice.totals, [key]: value } }));
  };

  const saveChanges = async () => {
    updateInvoice({ status: 'review' });
    await saveCurrentInvoice();
    setNotice('تم حفظ تعديلاتك محليًا على هذا الجهاز.');
  };

  const showAnalysis = async () => {
    updateInvoice({ status: 'analysis' });
    await saveCurrentInvoice();
    navigate('/analysis');
  };

  const warnings = currentInvoice.ocrWarnings ?? [];

  return (
    <main className="page-frame">
      <PageTop
        backTo="/preview"
        eyebrow="الخطوة الثانية"
        title="مراجعة الفاتورة"
        action={<span className="badge text-forest"><ClipboardCheck size={13} aria-hidden="true" /> قبل الحساب</span>}
      />

      <section className="surface overflow-hidden">
        <div className="border-b-[1.5px] border-ink bg-ink px-4 py-3 text-paper">
          <div className="flex items-center gap-2">
            <FileText size={18} aria-hidden="true" />
            <h2 className="text-[0.9rem] font-extrabold">بيانات الفاتورة</h2>
          </div>
          <p className="mt-1 text-[0.66rem] font-semibold text-cream/80">هذه البيانات قرأناها من الصورة؛ صحح ما يلزم قبل حفظ التحليل.</p>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <label>
            <span className="field-label">رقم الفاتورة</span>
            <input className="field-control number-ltr" dir="ltr" value={currentInvoice.invoiceNumber ?? ''} onChange={(event) => updateInvoice({ invoiceNumber: event.target.value || undefined })} placeholder="إن وُجد" />
          </label>
          <label>
            <span className="field-label">تاريخ الفاتورة</span>
            <input className="field-control number-ltr" dir="ltr" type="date" value={currentInvoice.invoiceDate ?? ''} onChange={(event) => updateInvoice({ invoiceDate: event.target.value || undefined })} />
          </label>
          <label className="sm:col-span-2">
            <span className="field-label">اسم المورد</span>
            <input className="field-control" value={currentInvoice.supplier ?? ''} onChange={(event) => updateInvoice({ supplier: event.target.value || undefined })} placeholder="مثال: اسم الشركة أو المورد" />
          </label>
        </div>
      </section>

      <div className="mt-4 space-y-2">
        {warnings.map((warning, index) => <StatusNotice key={`${warning}-${index}`} tone="warning">{warning}</StatusNotice>)}
        {currentInvoice.ocrProvider ? (
          <StatusNotice tone="info">
            تمت القراءة عبر <b dir="ltr">{currentInvoice.ocrProvider}</b>{currentInvoice.ocrConfidence !== undefined ? <>، بثقة نصية تقريبية <b className="number-ltr">{Math.round(currentInvoice.ocrConfidence)}%</b></> : null}. المراجعة اليدوية جزء أساسي من النتيجة.
          </StatusNotice>
        ) : null}
      </div>

      <section className="mt-7" aria-labelledby="items-review-heading">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="section-kicker"><ScanText size={14} aria-hidden="true" /> أصناف مستخرجة</p>
            <h2 id="items-review-heading" className="mt-1 text-[1.15rem] font-extrabold">راجع الأسعار والوحدات</h2>
          </div>
          <span className="badge text-muted">{currentInvoice.items.length} {currentInvoice.items.length === 1 ? 'صنف' : 'أصناف'}</span>
        </div>

        {currentInvoice.items.length === 0 ? (
          <div className="surface-soft p-5 text-center">
            <ScanText className="mx-auto text-gold" size={29} strokeWidth={1.8} aria-hidden="true" />
            <h3 className="mt-3 text-[0.9rem] font-extrabold">لم نجد صنفًا يمكن الوثوق به</h3>
            <p className="mx-auto mt-2 max-w-sm text-[0.68rem] font-semibold leading-5 text-muted">الصورة هي نقطة البداية دائمًا. أضف الصنف كما يظهر في الفاتورة بدل أن نملأ نتيجة تخمينية.</p>
          </div>
        ) : null}

        <div className="space-y-5">
          {currentInvoice.items.map((item, index) => (
            <ReviewItemEditor key={item.id} item={item} index={index} onChange={(nextItem) => updateItem(item.id, nextItem)} onRemove={() => removeItem(item.id)} />
          ))}
        </div>

        <button type="button" className="action-secondary focus-ring mt-4 w-full" onClick={addItem}>
          <Plus size={19} strokeWidth={2.3} aria-hidden="true" /> إضافة صنف للمراجعة
        </button>
      </section>

      <details className="surface mt-6 overflow-hidden">
        <summary className="focus-ring cursor-pointer list-none px-4 py-3.5 text-[0.8rem] font-extrabold">
          <span className="flex items-center gap-2"><Sparkles className="text-gold" size={17} aria-hidden="true" /> تدقيق إجماليات الفاتورة (اختياري)</span>
        </summary>
        <div className="grid gap-3 border-t border-ink/15 p-4 sm:grid-cols-3">
          <label>
            <span className="field-label">الإجمالي قبل الخصم</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" value={currentInvoice.totals?.totalBeforeDiscount ?? ''} onChange={(event) => updateTotals('totalBeforeDiscount', toOptionalNumber(event.target.value))} placeholder="من الفاتورة" />
          </label>
          <label>
            <span className="field-label">الخصومات</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" value={currentInvoice.totals?.totalDiscount ?? ''} onChange={(event) => updateTotals('totalDiscount', toOptionalNumber(event.target.value))} placeholder="من الفاتورة" />
          </label>
          <label>
            <span className="field-label">الإجمالي بعد الخصم</span>
            <input className="field-control number-ltr" type="number" min="0" step="any" value={currentInvoice.totals?.totalAfterDiscount ?? ''} onChange={(event) => updateTotals('totalAfterDiscount', toOptionalNumber(event.target.value))} placeholder="من الفاتورة" />
          </label>
        </div>
      </details>

      {currentInvoice.extractedText ? (
        <details className="surface mt-4 overflow-hidden">
          <summary className="focus-ring cursor-pointer list-none px-4 py-3.5 text-[0.8rem] font-extrabold">عرض النص المقروء من الصورة</summary>
          <pre dir="auto" className="max-h-56 overflow-auto border-t border-ink/15 bg-[#f6ecd9] p-4 whitespace-pre-wrap break-words text-[0.65rem] font-semibold leading-6 text-muted">{currentInvoice.extractedText}</pre>
        </details>
      ) : null}

      {notice ? <StatusNotice tone="success" className="mt-5">{notice}</StatusNotice> : null}

      <div className="sticky bottom-3 z-10 mt-7 grid grid-cols-2 gap-3 rounded-2xl border-[1.5px] border-ink bg-paper/95 p-3 shadow-hard backdrop-blur">
        <button type="button" className="action-secondary focus-ring" onClick={() => void saveChanges()}>
          <Save size={18} aria-hidden="true" /> حفظ التعديلات
        </button>
        <button type="button" className="action-primary focus-ring" onClick={() => void showAnalysis()}>
          عرض التحليل <ArrowLeft size={17} aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
