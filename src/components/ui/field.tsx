import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react"
import { CaretDownIcon } from "@phosphor-icons/react"
import { cn } from "./cn"

const control =
  "h-11 w-full rounded-xl bg-card px-3.5 text-[0.9375rem] text-ink shadow-[inset_0_0_0_1px_var(--color-line)] placeholder:text-ink-3 " +
  "transition-[box-shadow] duration-150 ease-[var(--ease-out)] hover:shadow-[inset_0_0_0_1px_var(--color-ink-3)] " +
  "focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-clay)]"

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "h-auto min-h-24 resize-y py-3 leading-relaxed", className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn("relative inline-block", className)}>
      <select className={cn(control, "appearance-none pr-9 cursor-pointer")} {...rest}>
        {children}
      </select>
      <CaretDownIcon size={14} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2" />
    </span>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink-3">{hint}</span> : null}
    </label>
  )
}
