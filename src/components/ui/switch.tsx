import { cn } from "./cn"

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 ease-[var(--ease-out)] disabled:opacity-50",
        checked ? "bg-moss" : "bg-paper-3",
        "after:absolute after:-inset-2 after:content-['']",
      )}
    >
      <span className={cn("size-5 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-150 ease-[var(--ease-out)]", checked ? "translate-x-6" : "translate-x-1")} />
    </button>
  )
}
