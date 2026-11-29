import { MinusIcon, PlusIcon } from "@phosphor-icons/react"

export function QtyStepper({ qty, max, onChange, disabled, label }: { qty: number; max: number; onChange: (n: number) => void; disabled?: boolean; label: string }) {
  const btn =
    "grid size-10 place-items-center rounded-full transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.96] disabled:text-ink-3 disabled:active:scale-100"
  return (
    <div className="inline-flex h-11 items-center rounded-full bg-card shadow-[inset_0_0_0_1px_var(--color-line)]" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" className={btn} aria-label="Decrease quantity" disabled={disabled || qty <= 1} onClick={() => onChange(qty - 1)}>
        <MinusIcon size={14} />
      </button>
      <span className="w-7 text-center text-[0.9375rem] tabular-nums" aria-live="polite">{qty}</span>
      <button type="button" className={btn} aria-label="Increase quantity" disabled={disabled || qty >= max} onClick={() => onChange(qty + 1)}>
        <PlusIcon size={14} />
      </button>
    </div>
  )
}
