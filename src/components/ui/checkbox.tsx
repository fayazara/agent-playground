import type { InputHTMLAttributes, ReactNode } from "react"
import { CheckIcon } from "@phosphor-icons/react"
import { cn } from "./cn"

export function Checkbox({ children, className, ...rest }: { children: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children">) {
  return (
    <label className={cn("group relative flex min-h-10 cursor-pointer items-center gap-3 text-[0.9375rem]", className)}>
      <input type="checkbox" className="peer sr-only" {...rest} />
      <span className="grid size-5 shrink-0 place-items-center rounded-md bg-card text-transparent shadow-[inset_0_0_0_1px_var(--color-ink-3)] transition-[background-color,box-shadow,color] duration-150 ease-[var(--ease-out)] peer-checked:bg-ink peer-checked:text-paper peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-clay">
        <CheckIcon size={13} weight="bold" />
      </span>
      <span>{children}</span>
    </label>
  )
}
