import type { ReactNode } from "react";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-6">
      <div className="min-w-0 flex-1 basis-40">
        <h1 className="text-2xl font-extrabold md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted md:text-base">{description}</p>}
      </div>
      {action}
    </div>
  );
}
