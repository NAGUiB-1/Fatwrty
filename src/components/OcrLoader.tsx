import { LoaderCircle, ScanLine, Sparkles } from 'lucide-react';
import type { OcrProgress } from '../types/invoice';

const stageCopy: Record<OcrProgress['stage'], string> = {
  reading: 'جاري قراءة الفاتورة…',
  extracting: 'جاري استخراج الأصناف والأسعار…',
  preparing: 'جاري تجهيز التحليل…'
};

export function OcrLoader({ progress }: { progress: OcrProgress | null }): JSX.Element {
  const stage = progress?.stage ?? 'reading';
  const percentage = progress?.progress ? Math.min(100, Math.max(5, Math.round(progress.progress * 100))) : undefined;

  return (
    <div className="surface-dark overflow-hidden p-5" role="status" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cream/60 bg-forest text-cream">
          {stage === 'preparing' ? <Sparkles size={20} aria-hidden="true" /> : stage === 'extracting' ? <ScanLine size={20} aria-hidden="true" /> : <LoaderCircle className="animate-spin" size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">{stageCopy[stage]}</p>
          <p className="mt-1 text-[0.7rem] font-medium leading-5 text-cream/80">تتم معالجة الصورة التي اخترتها الآن، ثم ستظهر لك شاشة المراجعة.</p>
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full border border-cream/30 bg-forest">
        <div
          className={`h-full rounded-full bg-gold transition-all duration-300 ${percentage === undefined ? 'w-2/5 animate-pulse' : ''}`}
          style={percentage === undefined ? undefined : { width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
