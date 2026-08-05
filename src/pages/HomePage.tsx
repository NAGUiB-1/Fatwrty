import { ArrowLeft, FilePenLine, ScanLine, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { InvoiceHistory } from '../components/InvoiceHistory';
import { InvoiceUploadCard } from '../components/InvoiceUploadCard';
import { useInvoiceWorkspace } from '../hooks/useInvoiceWorkspace';
import type { InvoiceRecord } from '../types/invoice';

export function HomePage(): JSX.Element {
  const navigate = useNavigate();
  const { beginInvoice, currentInvoice, isRestoring, loadInvoice, deleteInvoice } = useInvoiceWorkspace();

  const chooseFile = async (file: File) => {
    await beginInvoice(file);
    navigate('/preview');
  };

  const openInvoice = async (invoice: InvoiceRecord) => {
    await loadInvoice(invoice);
    navigate('/analysis');
  };

  const editInvoice = async (invoice: InvoiceRecord) => {
    await loadInvoice({ ...invoice, status: 'review' });
    navigate('/review');
  };

  const resumeDraft = () => {
    if (!currentInvoice) return;
    navigate(currentInvoice.status === 'preview' ? '/preview' : currentInvoice.status === 'review' ? '/review' : '/analysis');
  };

  return (
    <main className="page-frame">
      <header className="pt-1">
        <Brand subdued />
        <div className="mt-9 max-w-[31rem]">
          <p className="section-kicker"><Sparkles size={14} aria-hidden="true" /> تحليل مشترياتك ببساطة</p>
          <h1 className="mt-2 text-[2rem] font-extrabold leading-[1.25] tracking-[-0.05em] text-ink sm:text-[2.35rem]">حلّل فاتورتك في ثوانٍ</h1>
          <p className="mt-3 max-w-[27rem] text-[0.88rem] font-semibold leading-7 text-muted">حوّل فاتورتك إلى تحليل واضح: التقط الصورة، راجع ما قرأناه، ثم اعرف التكلفة والربح.</p>
        </div>
      </header>

      <div className="mt-8">
        <InvoiceUploadCard onFileSelected={chooseFile} disabled={isRestoring} />
      </div>

      {!isRestoring && currentInvoice ? (
        <section className="surface mt-5 flex items-center justify-between gap-3 p-4" aria-label="متابعة الفاتورة الحالية">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ink bg-cream"><FilePenLine size={18} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[0.77rem] font-extrabold">لديك فاتورة قيد العمل</p>
              <p className="truncate text-[0.64rem] font-semibold text-muted">{currentInvoice.sourceFileName || currentInvoice.invoiceNumber || 'تابع من حيث توقفت'}</p>
            </div>
          </div>
          <button type="button" className="action-primary focus-ring min-h-0 shrink-0 !rounded-lg !px-2.5 !py-2 !text-[0.7rem]" onClick={resumeDraft}>
            متابعة <ArrowLeft size={14} aria-hidden="true" />
          </button>
        </section>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="surface-soft flex gap-2.5 p-3.5">
          <ScanLine className="mt-0.5 shrink-0 text-gold" size={19} strokeWidth={2.2} aria-hidden="true" />
          <p className="text-[0.68rem] font-semibold leading-5 text-muted">نقرأ الصورة عبر خدمة OCR قابلة للاستبدال أو من متصفحك، ولا نعرض فاتورة تجريبية بدلًا من صورتك.</p>
        </div>
        <div className="surface-soft flex gap-2.5 p-3.5">
          <FilePenLine className="mt-0.5 shrink-0 text-gold" size={19} strokeWidth={2.2} aria-hidden="true" />
          <p className="text-[0.68rem] font-semibold leading-5 text-muted">كل رقم قابل للمراجعة والتعديل قبل أن نعتمد حساب هامش الربح.</p>
        </div>
      </div>

      <InvoiceHistory onOpen={(invoice) => void openInvoice(invoice)} onEdit={(invoice) => void editInvoice(invoice)} onDelete={deleteInvoice} />

      <footer className="mt-9 border-t border-ink/15 pt-4 text-center text-[0.62rem] font-semibold text-muted">فاتورتي | Fatoraty — تحليل واضح، ومراجعة مالية بيدك.</footer>
    </main>
  );
}
