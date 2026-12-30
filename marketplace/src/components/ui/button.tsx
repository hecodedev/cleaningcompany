import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "white";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 shadow-sm shadow-brand-600/30",
  secondary: "bg-white text-ink border border-line hover:border-brand-200 hover:bg-brand-50",
  soft: "bg-brand-50 text-brand-700 hover:bg-brand-100",
  ghost: "text-muted hover:bg-canvas hover:text-ink",
  danger: "bg-danger-soft text-danger hover:bg-red-100",
  white: "bg-white text-brand-700 hover:bg-brand-50",
};

const sizes: Record<Size, string> = {
  sm: "min-h-10 px-4 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-13 px-6 text-base",
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
}

export function buttonClass({ variant = "primary", size = "md", block }: StyleProps = {}, extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-full text-center font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${block ? "w-full" : ""} ${extra}`;
}

export function Button({ variant, size, block, className, type = "button", ...props }: ComponentProps<"button"> & StyleProps) {
  return <button type={type} className={buttonClass({ variant, size, block }, className)} {...props} />;
}

export function ButtonLink({ variant, size, block, className, ...props }: ComponentProps<typeof Link> & StyleProps) {
  return <Link className={buttonClass({ variant, size, block }, className)} {...props} />;
}

export const iconButtonClass =
  "inline-grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-card transition hover:bg-brand-50 active:scale-95";
