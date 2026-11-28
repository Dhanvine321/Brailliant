import type { ReactNode } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { Heading, type HeadingLevel } from "./Heading";

export function LoadingState({ label = "Loading…", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-3 py-10 text-slate-600 ${className}`}>
      <Loader2 className="size-6 animate-spin text-accent-600" aria-hidden />
      <span className="text-base">{label}</span>
    </div>
  );
}

export function ErrorState({
  title = "This part didn't load",
  message,
  onRetry,
  headingLevel = 3,
  className = "",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  headingLevel?: HeadingLevel;
  className?: string;
}) {
  return (
    <div role="alert" className={`rounded-2xl border border-red-200 bg-red-50 p-6 ${className}`}>
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden />
        <div className="min-w-0 flex-1">
          <Heading level={headingLevel} className="text-lg font-bold text-red-900">
            {title}
          </Heading>
          <p className="mt-1 text-red-900">{message}</p>
          {onRetry && (
            <Button className="mt-4" onClick={onRetry} icon={<RefreshCw className="size-4" aria-hidden />}>
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  headingLevel = 3,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  headingLevel?: HeadingLevel;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center ${className}`}>
      {icon && <div className="mb-3 text-accent-600" aria-hidden>{icon}</div>}
      <Heading level={headingLevel} className="text-lg font-bold text-slate-900">
        {title}
      </Heading>
      {children && <div className="mt-1 max-w-md text-slate-600">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
