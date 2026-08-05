import { Camera, ImagePlus, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { StatusNotice } from './StatusNotice';

interface InvoiceUploadCardProps {
  onFileSelected: (file: File) => Promise<void> | void;
  disabled?: boolean;
}

function isSupportedImage(file: File): boolean {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

export function InvoiceUploadCard({ onFileSelected, disabled = false }: InvoiceUploadCardProps): JSX.Element {
  const browseRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isSupportedImage(file)) {
      setError('اختر صورة فاتورة بصيغة مدعومة.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('حجم الصورة كبير. اختر صورة أقل من 15 ميجابايت.');
      return;
    }
    setError(null);
    try {
      await onFileSelected(file);
    } catch {
      setError('تعذر تجهيز الصورة. حاول اختيار صورة أخرى.');
    }
  };

  return (
    <section className="surface overflow-hidden" aria-labelledby="upload-title">
      <div className="border-b-[1.5px] border-ink bg-ink px-5 py-5 text-paper">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cream/60 bg-forest text-cream">
            <ImagePlus size={23} strokeWidth={2.15} aria-hidden="true" />
          </span>
          <div>
            <p className="section-kicker !text-sand">الخطوة الأولى</p>
            <h2 id="upload-title" className="mt-1 text-lg font-extrabold">أضف صورة الفاتورة</h2>
            <p className="mt-1 text-[0.73rem] font-medium leading-5 text-cream/85">صورة واضحة ومسطّحة تساعدنا على قراءة الأسعار بدقة أكبر.</p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            className="action-secondary focus-ring w-full"
            onClick={() => browseRef.current?.click()}
            disabled={disabled}
          >
            <ImagePlus size={19} strokeWidth={2.2} aria-hidden="true" />
            <span dir="ltr">Browse Photos</span>
          </button>
          <button
            type="button"
            className="action-primary focus-ring w-full"
            onClick={() => cameraRef.current?.click()}
            disabled={disabled}
          >
            <Camera size={19} strokeWidth={2.2} aria-hidden="true" />
            <span dir="ltr">Take Photo</span>
          </button>
        </div>
        <input ref={browseRef} className="hidden" type="file" accept="image/*" onChange={handleChange} />
        <input ref={cameraRef} className="hidden" type="file" accept="image/*" capture="environment" onChange={handleChange} />

        {error ? <StatusNotice tone="error" className="mt-4">{error}</StatusNotice> : null}

        <div className="mt-5 flex items-start gap-2 border-t border-ink/15 pt-4 text-[0.7rem] leading-5 text-muted">
          <ShieldCheck className="mt-0.5 shrink-0 text-gold" size={16} strokeWidth={2.2} aria-hidden="true" />
          <p>تُحفظ الفواتير على جهازك. راجع الأرقام دائمًا قبل الاعتماد على أي تحليل مالي.</p>
        </div>
      </div>
    </section>
  );
}
