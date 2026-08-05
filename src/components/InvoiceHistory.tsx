import { ClipboardPenLine, FileClock, FolderOpen, Share2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { getSavedInvoices } from '../services/invoiceStorage';
import type { InvoiceRecord } from '../types/invoice';
import { calculateInvoiceTotals } from '../utils/calculations';
import { formatCurrency, formatDate } from '../utils/format';
import { buildInvoiceAnalysisText, copyAnalysisText, shareAnalysisText } from '../utils/share';
import { StatusNotice } from './StatusNotice';

interface InvoiceHistoryProps {
  onOpen: (invoice: InvoiceRecord) => void;
  onEdit: (invoice: InvoiceRecord) => void;
  onDelete: (id: string) => Promise<void>;
}

export function InvoiceHistory({ onOpen, onEdit, onDelete }: InvoiceHistoryProps): JSX.Element {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setInvoices(await getSavedInvoices());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleShare = async (invoice: InvoiceRecord) => {
    try {
      const text = buildInvoiceAnalysisText(invoice);
      const shared = await shareAnalysisText(text);
      if (!shared) {
        await copyAnalysisText(text);
        setNotice('لا يدعم جهازك المشاركة المباشرة، فتم نسخ التحليل.');
      }
    } catch {
      setNotice('تعذرت مشاركة التحليل الآن.');
    }
  };

  const handleDelete = async (invoice: InvoiceRecord) => {
    if (!window.confirm(`حذف ${invoice.invoiceNumber ? `الفاتورة ${invoice.invoiceNumber}` : 'هذه الفاتورة'} من جهازك؟`)) return;
    await onDelete(invoice.id);
    setInvoices((current) => current.filter((item) => item.id !== invoice.id));
    setNotice('تم حذف الفاتورة من التخزين المحلي.');
  };

  return (
    <section className="mt-9" aria-labelledby="history-heading">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileClock className="text-gold" size={20} strokeWidth={2.2} aria-hidden="true" />
          <div>
            <h2 id="history-heading" className="text-[1.05rem] font-extrabold">الفواتير السابقة</h2>
            <p className="text-[0.66rem] font-semibold text-muted">محفوظة محليًا على هذا الجهاز</p>
          </div>
        </div>
        {invoices.length > 0 ? <span className="badge text-muted">{invoices.length}</span> : null}
      </div>

      {notice ? <StatusNotice tone="success" className="mb-3">{notice}</StatusNotice> : null}

      {loading ? (
        <div className="surface flex items-center gap-3 p-4 text-[0.76rem] font-bold text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-ink" aria-hidden="true" />
          جاري فتح الفواتير المحفوظة…
        </div>
      ) : invoices.length === 0 ? (
        <div className="surface-soft flex items-start gap-3 p-4">
          <FolderOpen className="mt-0.5 shrink-0 text-gold" size={21} strokeWidth={2.2} aria-hidden="true" />
          <div>
            <p className="text-[0.8rem] font-extrabold">لا توجد فواتير محفوظة بعد</p>
            <p className="mt-1 text-[0.68rem] font-semibold leading-5 text-muted">بعد مراجعة أول فاتورة وحفظها، ستظهر هنا لتفتحها أو تعدّلها أو تشاركها.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {invoices.map((invoice) => {
            const totals = calculateInvoiceTotals(invoice);
            return (
              <article key={invoice.id} className="surface overflow-hidden">
                <button type="button" className="focus-ring block w-full px-4 pb-2 pt-3 text-right" onClick={() => onOpen(invoice)} aria-label={`فتح ${invoice.invoiceNumber || 'فاتورة محفوظة'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-[0.86rem] font-extrabold">{invoice.invoiceNumber ? `فاتورة #${invoice.invoiceNumber}` : invoice.supplier || 'فاتورة بلا رقم'}</h3>
                      <p className="mt-1 text-[0.65rem] font-semibold text-muted">{formatDate(invoice.invoiceDate || invoice.createdAt)} • {invoice.items.length} {invoice.items.length === 1 ? 'صنف' : 'أصناف'}</p>
                    </div>
                    <strong className="number-ltr shrink-0 text-[0.76rem] font-extrabold text-forest">{formatCurrency(totals.afterDiscount)}</strong>
                  </div>
                </button>
                <div className="grid grid-cols-3 gap-px border-y border-ink/15 bg-ink/15">
                  <div className="bg-paper px-2 py-2 text-center"><p className="text-[0.55rem] font-bold text-muted">قبل الخصم</p><p className="number-ltr mt-0.5 text-[0.64rem] font-extrabold">{formatCurrency(totals.beforeDiscount)}</p></div>
                  <div className="bg-paper px-2 py-2 text-center"><p className="text-[0.55rem] font-bold text-muted">الخصومات</p><p className="number-ltr mt-0.5 text-[0.64rem] font-extrabold">{formatCurrency(totals.discount)}</p></div>
                  <div className="bg-paper px-2 py-2 text-center"><p className="text-[0.55rem] font-bold text-muted">الإجمالي النهائي</p><p className="number-ltr mt-0.5 text-[0.64rem] font-extrabold">{formatCurrency(totals.afterDiscount)}</p></div>
                </div>
                <div className="grid grid-cols-3 bg-[#f6ecd9]">
                  <button type="button" className="focus-ring flex min-h-10 items-center justify-center gap-1 border-l border-ink/15 text-[0.65rem] font-extrabold" onClick={() => onOpen(invoice)}><FolderOpen size={14} aria-hidden="true" /> فتح</button>
                  <button type="button" className="focus-ring flex min-h-10 items-center justify-center gap-1 border-l border-ink/15 text-[0.65rem] font-extrabold" onClick={() => onEdit(invoice)}><ClipboardPenLine size={14} aria-hidden="true" /> تعديل</button>
                  <div className="flex items-center justify-center gap-0.5">
                    <button type="button" className="icon-button focus-ring h-8 w-8 !border-0 !bg-transparent" aria-label="مشاركة" onClick={() => void handleShare(invoice)}><Share2 size={15} aria-hidden="true" /></button>
                    <button type="button" className="icon-button focus-ring h-8 w-8 !border-0 !bg-transparent text-loss" aria-label="حذف" onClick={() => void handleDelete(invoice)}><Trash2 size={15} aria-hidden="true" /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
