import { useEffect, type ReactNode } from "react";

/** Page <h1>. Focusable (tabIndex -1) so route changes can move screen reader focus here. */
export function PageHeader({
  title,
  description,
  actions,
  docTitle,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Browser tab title, without the app name. */
  docTitle: string;
}) {
  useEffect(() => {
    document.title = `${docTitle} · Braille Blocks`;
  }, [docTitle]);

  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 tabIndex={-1} data-page-heading className="text-[2.25rem] leading-tight font-bold tracking-[-0.015em] text-slate-900">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-[65ch] text-lg text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </header>
  );
}
