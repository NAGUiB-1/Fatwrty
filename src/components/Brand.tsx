import { ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandProps {
  subdued?: boolean;
}

export function Brand({ subdued = false }: BrandProps): JSX.Element {
  return (
    <Link
      to="/"
      aria-label="العودة إلى الصفحة الرئيسية"
      className={`focus-ring inline-flex items-center gap-2 rounded-xl ${subdued ? 'text-ink' : 'text-paper'}`}
    >
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-current ${subdued ? 'bg-cream' : 'bg-gold text-ink'}`}>
        <ReceiptText size={21} strokeWidth={2.35} aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <strong className="block text-[1.1rem] font-extrabold">فاتورتي</strong>
        <span className={`block text-[0.6rem] font-bold tracking-[0.15em] ${subdued ? 'text-muted' : 'text-cream'}`}>FATORATY</span>
      </span>
    </Link>
  );
}
