import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';

type NoticeTone = 'warning' | 'info' | 'success' | 'error';

const toneStyles: Record<NoticeTone, { wrapper: string; Icon: typeof Info }> = {
  warning: { wrapper: 'border-gold bg-[#fff8e9] text-[#70490e]', Icon: TriangleAlert },
  info: { wrapper: 'border-forest bg-[#edf4ef] text-forest', Icon: Info },
  success: { wrapper: 'border-forest bg-[#edf4ef] text-forest', Icon: CircleCheck },
  error: { wrapper: 'border-loss bg-[#fff1ef] text-[#8b342d]', Icon: CircleAlert }
};

export function StatusNotice({ tone = 'info', children, className = '' }: { tone?: NoticeTone; children: ReactNode; className?: string }): JSX.Element {
  const { wrapper, Icon } = toneStyles[tone];
  return (
    <div className={`flex items-start gap-2 rounded-xl border-[1.5px] px-3 py-2.5 text-[0.73rem] font-semibold leading-6 ${wrapper} ${className}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon className="mt-0.5 shrink-0" size={16} strokeWidth={2.3} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
