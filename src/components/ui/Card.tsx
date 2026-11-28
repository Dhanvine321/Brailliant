import { useId, type ReactNode } from "react";

/** A rounded white card. With a title it becomes a labelled <section> with an <h2>. */
export function Card({
  title,
  description,
  actions,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const id = useId();
  const Tag = title ? "section" : "div";
  return (
    <Tag
      aria-labelledby={title ? id : undefined}
      className={`rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-6">
          <div className="min-w-0">
            {title && (
              <h2 id={id} className="text-xl font-bold text-slate-900">
                {title}
              </h2>
            )}
            {description && <p className="mt-1 text-slate-600">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={`p-6 ${bodyClassName}`}>{children}</div>
    </Tag>
  );
}
