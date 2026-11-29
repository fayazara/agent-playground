import { useState, type InputHTMLAttributes, type ReactNode } from "react"
import { useRouter } from "@tanstack/react-router"
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react"
import { Container } from "@/components/ui/container"
import { Input } from "@/components/ui/field"
import { safeRedirect } from "./format"

export function AuthShell({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Container className="grid place-items-center py-12 sm:py-20">
      <div className="w-full max-w-[26rem]">
        <div className="rise-in text-center">
          <h1 className="font-display text-4xl leading-tight sm:text-[2.75rem]">{title}</h1>
          {intro ? <p className="mx-auto mt-3 max-w-sm text-ink-2">{intro}</p> : null}
        </div>
        <div className="mt-8 rounded-3xl bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">{children}</div>
        {footer ? <p className="mt-6 text-center text-[0.9375rem] text-ink-2">{footer}</p> : null}
      </div>
    </Container>
  )
}

export function PasswordInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input {...rest} type={shown ? "text" : "password"} className={`pr-12 ${className ?? ""}`} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-3 transition-colors duration-150 hover:text-ink"
      >
        {shown ? <EyeSlashIcon size={18} /> : <EyeIcon size={18} />}
      </button>
    </div>
  )
}

const HARD_NAV = ["/oauth", "/api", "/mcp", "/.well-known"]

/** Go to the page the visitor came from. Only same-origin relative paths are honoured. */
export function useAfterAuth() {
  const router = useRouter()
  return (redirect: unknown, fallback = "/account") => {
    const target = safeRedirect(redirect) ?? fallback
    if (HARD_NAV.some((p) => target === p || target.startsWith(`${p}/`) || target.startsWith(`${p}?`))) {
      window.location.assign(target)
      return
    }
    router.history.push(target)
  }
}
