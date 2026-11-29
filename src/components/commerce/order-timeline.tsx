import { CheckIcon } from "@phosphor-icons/react"
import { cn } from "@/components/ui/cn"
import { Badge } from "@/components/ui/badge"

const STEPS = [
  { id: "paid", label: "Paid", note: "Your payment was received." },
  { id: "processing", label: "Processing", note: "We're packing your order by hand." },
  { id: "shipped", label: "Shipped", note: "On its way to you with the carrier." },
  { id: "delivered", label: "Delivered", note: "Delivered. We hope you love it." },
] as const

export function statusTone(status: string): "moss" | "clay" | "neutral" | "ink" {
  if (status === "delivered") return "moss"
  if (status === "cancelled" || status === "refunded") return "neutral"
  if (status === "shipped") return "ink"
  return "clay"
}
export function statusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>
}

export function OrderTimeline({ status }: { status: string }) {
  const current = STEPS.findIndex((s) => s.id === status)
  return (
    <ol className="relative space-y-0">
      {STEPS.map((s, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
            {i < STEPS.length - 1 ? (
              <span aria-hidden className={cn("absolute top-8 bottom-0 left-[0.9375rem] w-px", done ? "bg-moss" : "bg-line")} />
            ) : null}
            <span
              aria-hidden
              className={cn(
                "relative z-10 grid size-[1.875rem] shrink-0 place-items-center rounded-full text-xs transition-colors duration-300",
                done && "bg-moss text-white",
                active && "bg-ink text-paper shadow-[0_0_0_4px_var(--color-paper-2)]",
                !done && !active && "bg-card text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)]",
              )}
            >
              {done || (active && s.id === "delivered") ? <CheckIcon size={14} weight="bold" /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("text-[0.9375rem] font-medium", !done && !active && "text-ink-3")}>
                {s.label}
                <span className="sr-only">{active ? " (current step)" : done ? " (complete)" : ""}</span>
              </p>
              {active || done ? <p className="text-sm text-ink-2">{s.note}</p> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
