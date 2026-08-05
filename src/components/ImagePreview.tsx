import { FileImage, RotateCcw } from 'lucide-react';

interface ImagePreviewProps {
  source: string;
  fileName?: string;
  onReplace?: () => void;
}

export function ImagePreview({ source, fileName, onReplace }: ImagePreviewProps): JSX.Element {
  return (
    <section className="surface overflow-hidden" aria-label="معاينة صورة الفاتورة">
      <div className="flex items-center justify-between gap-3 border-b-[1.5px] border-ink bg-cream px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileImage className="shrink-0 text-gold" size={19} strokeWidth={2.25} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[0.76rem] font-extrabold">معاينة الفاتورة</p>
            <p className="truncate text-[0.64rem] font-semibold text-muted" dir="ltr">{fileName || 'invoice-image'}</p>
          </div>
        </div>
        {onReplace ? (
          <button type="button" className="action-quiet focus-ring min-h-0 shrink-0 !rounded-lg !px-2.5 !py-1.5 !text-[0.7rem]" onClick={onReplace}>
            <RotateCcw size={14} aria-hidden="true" />
            تغيير
          </button>
        ) : null}
      </div>
      <div className="bg-[#d9cfbc] p-3">
        <img src={source} alt="صورة الفاتورة المختارة" className="max-h-[48svh] w-full rounded-xl border-[1.5px] border-ink bg-paper object-contain" />
      </div>
    </section>
  );
}
