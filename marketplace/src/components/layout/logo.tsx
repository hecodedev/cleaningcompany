import Link from "next/link";
import { brand } from "@/config/brand";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill="var(--color-brand-600)" />
      <path d="M20 8c-5.5 0-10 4.3-10 9.8C10 25 20 33 20 33s10-8 10-15.2C30 12.3 25.5 8 20 8Z" fill="white" />
      <path d="m15.5 18 3.2 3.2 5.8-6" fill="none" stroke="var(--color-brand-600)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-xl font-extrabold tracking-tight">
      <LogoMark />
      <span className="text-[15px] leading-tight md:text-base">{brand.name}</span>
    </Link>
  );
}
