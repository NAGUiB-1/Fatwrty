import { ArrowLeft, ClipboardPenLine, ScanLine } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ImagePreview } from '../components/ImagePreview';
import { OcrLoader } from '../components/OcrLoader';
import { PageTop } from '../components/PageTop';
import { StatusNotice } from '../components/StatusNotice';
import { useInvoiceWorkspace } from '../hooks/useInvoiceWorkspace';

export function PreviewPage(): JSX.Element {
  const navigate = useNavigate();
  const { currentInvoice, ocrState, analyzeCurrentInvoice, updateInvoice, clearOcrError } = useInvoiceWorkspace();

  if (!currentInvoice?.sourceImage) return <Navigate to="/" replace />;

  const startAnalysis = async () => {
    const invoice = await analyzeCurrentInvoice();
    if (invoice) navigate('/review');
  };

  const continueManually = () => {
    clearOcrError();
    updateInvoice({ status: 'review', ocrWarnings: ['لم يكتمل OCR. راجع وأدخل البيانات يدويًا قبل العرض.'] });
    navigate('/review');
  };

  return (
    <main className="page-frame">
      <PageTop backTo="/" eyebrow="قبل القراءة" title="تحليل صورة الفاتورة" />

      <ImagePreview source={currentInvoice.sourceImage} fileName={currentInvoice.sourceFileName} onReplace={() => navigate('/')} />

      <div className="mt-5">
        {ocrState.isProcessing ? <OcrLoader progress={ocrState.progress} /> : null}

        {ocrState.error ? (
          <div className="space-y-3">
            <StatusNotice tone="error">{ocrState.error}</StatusNotice>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="action-secondary focus-ring" onClick={() => void startAnalysis()}>
                <ScanLine size={18} aria-hidden="true" /> إعادة المحاولة
              </button>
              <button type="button" className="action-primary focus-ring" onClick={continueManually}>
                <ClipboardPenLine size={18} aria-hidden="true" /> مراجعة يدويًا
              </button>
            </div>
          </div>
        ) : null}

        {!ocrState.isProcessing && !ocrState.error ? (
          <>
            <button type="button" className="action-primary focus-ring w-full" onClick={() => void startAnalysis()}>
              <ScanLine size={20} strokeWidth={2.25} aria-hidden="true" />
              تحليل الفاتورة
              <ArrowLeft size={17} strokeWidth={2.3} aria-hidden="true" />
            </button>
            <p className="mt-3 text-center text-[0.67rem] font-semibold leading-5 text-muted">سنقرأ الصورة الآن، ثم نطلب منك مراجعة الأصناف والأسعار قبل إظهار التحليل.</p>
          </>
        ) : null}
      </div>

      <section className="surface-soft mt-7 p-4">
        <p className="text-[0.75rem] font-extrabold">نصيحة لقراءة أدق</p>
        <ul className="mt-2 space-y-1.5 pr-4 text-[0.68rem] font-semibold leading-5 text-muted marker:text-gold">
          <li>اجعل كامل الفاتورة داخل الصورة وفي إضاءة جيدة.</li>
          <li>تجنب الظلال والانعكاس على أعمدة الأسعار.</li>
          <li>لا تقلق إن أخطأ OCR؛ ستراجع كل حقل في الخطوة التالية.</li>
        </ul>
      </section>
    </main>
  );
}
