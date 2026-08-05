import { CalendarDays, Clipboard, Copy, FileWarning, Hash, Pencil, Save, Share2, Store } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { InvoiceSummary } from '../components/InvoiceSummary';
import { PageTop } from '../components/PageTop';
import { ProductCard } from '../components/ProductCard';
import { StatusNotice } from '../components/StatusNotice';
import { useInvoiceWorkspace } from '../hooks/useInvoiceWorkspace';
import { formatDate } from '../utils/format';
import { buildInvoiceAnalysisText, copyAnalysisText, shareAnalysisText } from '../utils/share';

export function AnalysisPage(): JSX.Element {
  const navigate = useNavigate();
  const { currentInvoice, updateInvoice, saveCurrentInvoice } = useInvoiceWorkspace();
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!currentInvoice) return <Navigate to="/" replace />;

  const goToReview = () => {
    updateInvoice({ status: 'review' });
    navigate('/review');
  };

  const copy = async () => {
    try {
      await copyAnalysisText(buildInvoiceAnalysisText(currentInvoice));
      setNotice({ tone: 'success', text: 'تم نسخ التحليل بصيغة مرتبة.' });
    } catch {
      setNotice({ tone: 'error', text: 'تعذر نسخ التحليل على هذا الجهاز.' });
    }
  };

  const share = async () => {
    try {
      const didShare = await shareAnalysisText(buildInvoiceAnalysisText(currentInvoice));
      if (!didShare) {
        await copyAnalysisText(buildInvoiceAnalysisText(currentInvoice));
        setNotice({ tone: 'success', text: 'لا تتوفر المشاركة المباشرة هنا؛ تم نسخ التحليل بدلًا منها.' });
      }
    } catch (error) {
      // A dismissed native share sheet should not be treated as a data error.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setNotice({ tone: 'error', text: 'تعذرت مشاركة التحليل الآن.' });
    }
  };

  const save = async () => {
    updateInvoice({ status: 'analysis' });
    await saveCurrentInvoice();
    setNotice({ tone: 'success', text: 'تم حفظ التحليل في الفواتير السابقة على هذا الجهاز.' });
  };

  return (
    <main className="page-frame">
      <PageTop
        backTo="/"
        eyebrow="النتيجة بعد المراجعة"
        title="تحليل الفاتورة"
        action={<button type="button" className="icon-button focus-ring" aria-label="تعديل البيانات" onClick={goToReview}><Pencil size={17} aria-hidden="true" /></button>}
      />

      <section className="surface overflow-hidden" aria-label="بيانات الفاتورة">
        <div className="flex items-center justify-between gap-3 border-b-[1.5px] border-ink bg-ink px-4 py-3 text-paper">
          <p className="text-[0.86rem] font-extrabold">بيانات الفاتورة</p>
          <button type="button" className="focus-ring inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[0.67rem] font-extrabold text-cream hover:bg-forest" onClick={goToReview}>
            <Pencil size={13} aria-hidden="true" /> مراجعة
          </button>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="flex min-w-0 items-center gap-2">
            <Hash className="shrink-0 text-gold" size={17} aria-hidden="true" />
            <div className="min-w-0"><p className="text-[0.6rem] font-bold text-muted">رقم الفاتورة</p><p className="truncate text-[0.77rem] font-extrabold" dir="ltr">{currentInvoice.invoiceNumber || 'غير متاح'}</p></div>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <CalendarDays className="shrink-0 text-gold" size={17} aria-hidden="true" />
            <div className="min-w-0"><p className="text-[0.6rem] font-bold text-muted">التاريخ</p><p className="truncate text-[0.77rem] font-extrabold">{formatDate(currentInvoice.invoiceDate)}</p></div>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Store className="shrink-0 text-gold" size={17} aria-hidden="true" />
            <div className="min-w-0"><p className="text-[0.6rem] font-bold text-muted">المورد</p><p className="truncate text-[0.77rem] font-extrabold">{currentInvoice.supplier || 'غير متاح'}</p></div>
          </div>
        </div>
      </section>

      <section className="mt-7" aria-labelledby="analysis-items-heading">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="section-kicker"><Clipboard size={14} aria-hidden="true" /> النتيجة</p>
            <h2 id="analysis-items-heading" className="mt-1 text-[1.15rem] font-extrabold">الأصناف والأسعار</h2>
          </div>
          <span className="badge text-muted">{currentInvoice.items.length} {currentInvoice.items.length === 1 ? 'صنف' : 'أصناف'}</span>
        </div>

        {currentInvoice.items.length === 0 ? (
          <StatusNotice tone="warning"><span className="inline-flex items-center gap-1"><FileWarning size={15} aria-hidden="true" /> لا توجد أصناف لحسابها. افتح المراجعة وأضف ما يظهر في الفاتورة.</span></StatusNotice>
        ) : (
          <div className="space-y-4">
            {currentInvoice.items.map((item) => <ProductCard key={item.id} item={item} onEdit={goToReview} />)}
          </div>
        )}
      </section>

      <div className="mt-6">
        <InvoiceSummary invoice={currentInvoice} />
      </div>

      {notice ? <StatusNotice tone={notice.tone} className="mt-5">{notice.text}</StatusNotice> : null}

      <section className="surface mt-6 overflow-hidden" aria-label="مشاركة التحليل">
        <div className="border-b-[1.5px] border-ink bg-cream px-4 py-3">
          <h2 className="text-[0.88rem] font-extrabold">استخدم التحليل</h2>
          <p className="mt-1 text-[0.65rem] font-semibold text-muted">النص المشترك يضم الأصناف والإجماليات بصيغة واضحة.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4">
          <button type="button" className="action-secondary focus-ring" onClick={() => void copy()}>
            <Copy size={18} aria-hidden="true" /> نسخ التحليل
          </button>
          <button type="button" className="action-primary focus-ring" onClick={() => void share()}>
            <Share2 size={18} aria-hidden="true" /> مشاركة التحليل
          </button>
        </div>
      </section>

      <button type="button" className="action-quiet focus-ring mt-4 w-full" onClick={() => void save()}>
        <Save size={17} aria-hidden="true" /> حفظ في الفواتير السابقة
      </button>
    </main>
  );
}
