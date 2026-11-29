import type { ReactNode } from "react"
import { PlusIcon } from "@phosphor-icons/react"

export function Accordion({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-line" open={defaultOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-medium select-none [&::-webkit-details-marker]:hidden">
        {title}
        <PlusIcon size={18} className="text-ink-2 transition-transform duration-200 ease-[var(--ease-out)] group-open:rotate-45" />
      </summary>
      <div className="pb-5 leading-relaxed text-ink-2">{children}</div>
    </details>
  )
}
