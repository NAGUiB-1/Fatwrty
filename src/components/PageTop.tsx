import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';

interface PageTopProps {
  title?: string;
  eyebrow?: string;
  backTo?: string;
  action?: ReactNode;
}

export function PageTop({ title, eyebrow, backTo, action }: PageTopProps): JSX.Element {
  return (
    <header className="mb-7">
      <div className="flex items-center justify-between gap-3">
        {backTo ? (
          <Link to={backTo} className="icon-button focus-ring shrink-0" aria-label="رجوع">
            <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        ) : (
          <Brand subdued />
        )}
        {action ? <div className="shrink-0">{action}</div> : <span className="w-10" aria-hidden="true" />}
      </div>
      {title ? (
        <div className="mt-6">
          {eyebrow ? <p className="section-kicker">{eyebrow}</p> : null}
          <h1 className="mt-1 text-[1.65rem] font-extrabold tracking-[-0.035em] text-ink sm:text-3xl">{title}</h1>
        </div>
      ) : null}
    </header>
  );
}
