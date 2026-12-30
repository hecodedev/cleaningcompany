import { ChevronDown, CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

export const inputClass =
  "block min-h-12 w-full min-w-0 rounded-2xl border border-line bg-white px-4 text-base text-ink transition placeholder:text-slate-500 hover:border-brand-200 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100 aria-invalid:border-danger aria-invalid:focus:ring-danger-soft";

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}

export function Field({ id, label, hint, error, optional, children }: FieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted">(opcional)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
      <FieldError id={id} error={error} />
    </div>
  );
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {error}
    </p>
  );
}

export function fieldA11y(id: string, error?: string, hint?: boolean) {
  return {
    id,
    name: id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function MoneyInput(props: ComponentProps<"input">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-muted" aria-hidden>R$</span>
      <input inputMode="decimal" autoComplete="off" className={`${inputClass} pl-11!`} {...props} />
    </div>
  );
}

export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea rows={4} className={`${inputClass} resize-y py-3`} {...props} />;
}

export function Select({ className = "", children, ...props }: ComponentProps<"select">) {
  return (
    <div className={`relative ${className}`}>
      <select className={`${inputClass} appearance-none truncate pr-10`} {...props}>{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

export function ErrorSummary({ errors, labels, ref }: { errors: Record<string, string | undefined>; labels: Record<string, string>; ref?: Ref<HTMLDivElement> }) {
  const items = Object.keys(labels).filter((k) => errors[k]);
  if (!items.length) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" className="rounded-2xl border border-red-200 bg-danger-soft p-4 text-danger">
      <p className="flex items-center gap-2 font-bold">
        <CircleAlert className="size-5" aria-hidden />
        {items.length === 1 ? "Revise 1 campo para continuar" : `Revise ${items.length} campos para continuar`}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-9 text-sm">
        {items.map((k) => (
          <li key={k}>
            <a
              href={`#${k}`}
              className="underline underline-offset-2"
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById(k);
                el?.focus();
                el?.scrollIntoView({ block: "center" });
              }}
            >
              {labels[k]}: {errors[k]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
