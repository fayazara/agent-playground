import { TerminalWindowIcon } from "@phosphor-icons/react"
import { agentDefById, type AgentLogo } from "@/server/shop/agent-identity"
import { cn } from "@/components/ui/cn"
import { LOGO_PATHS } from "./agent-logo-paths"

/** Colour a vendor mark keeps. Marks that are plain black in simple-icons stay ink so they sit quietly in the tile. */
const TINTED: Partial<Record<AgentLogo, string>> = { claude: "#c9684a", gemini: "#7b61b0", perplexity: "#1a9db3" }

const NEUTRALS = ["#8a4a2f", "#5d6b4a", "#4f5b7a", "#7a5a78", "#4d6b6b", "#8a6a2f"]
const hashColor = (s: string) => NEUTRALS[[...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % NEUTRALS.length]!

const initials = (s: string) => {
  const words = s.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean)
  if (!words.length) return "?"
  return words.length === 1 ? words[0]!.slice(0, 2) : (words[0]![0]! + words[1]![0]!)
}

/**
 * The mark for whoever made a call: a vendor logo, a terminal for scripts, or a monogram, in a small rounded tile.
 * `kind="owner"` is the signed-in person; `kind="stranger"` is someone who isn't signed in.
 */
export function AgentMark({
  appId,
  name,
  kind = "agent",
  size = 36,
  className,
}: {
  appId?: string | null
  name: string
  kind?: "agent" | "owner" | "stranger"
  size?: number
  className?: string
}) {
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.28) }
  const tile = "grid shrink-0 place-items-center bg-card shadow-[inset_0_0_0_1px_var(--color-line)] select-none"
  if (kind === "owner")
    return (
      <span aria-hidden style={box} className={cn(tile, "bg-ink text-paper shadow-none text-[0.8125rem] font-medium", className)}>
        {initials(name).slice(0, 1).toUpperCase()}
      </span>
    )
  if (kind === "stranger")
    return (
      <span aria-hidden style={box} className={cn(tile, "bg-paper-2 text-ink-3", className)}>
        <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.4 2.4">
          <circle cx="12" cy="9" r="3.5" />
          <path d="M5.5 19.5c.8-3.2 3.3-5 6.5-5s5.7 1.8 6.5 5" />
        </svg>
      </span>
    )

  const def = agentDefById(appId)
  const logo = def?.logo ?? "monogram"
  const mark = logo in LOGO_PATHS ? LOGO_PATHS[logo as keyof typeof LOGO_PATHS] : null
  if (mark)
    return (
      <span aria-hidden style={box} className={cn(tile, className)}>
        <svg viewBox={"viewBox" in mark ? mark.viewBox : "0 0 24 24"} width={size * 0.5} height={size * 0.5} fill={TINTED[logo] ?? "var(--color-ink)"}>
          <path d={mark.path} fillRule={"fillRule" in mark ? mark.fillRule : undefined} />
        </svg>
      </span>
    )
  if (logo === "script")
    return (
      <span aria-hidden style={box} className={cn(tile, "text-ink-2", className)}>
        <TerminalWindowIcon size={size * 0.52} weight="bold" />
      </span>
    )
  const color = def?.color ?? hashColor(def?.id ?? name)
  const text = def?.mono ?? initials(name)
  return (
    <span
      aria-hidden
      style={{ ...box, color, backgroundColor: `color-mix(in srgb, ${color} 12%, var(--color-card))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 22%, transparent)` }}
      className={cn("grid shrink-0 place-items-center font-medium tracking-tight select-none", text.length > 1 ? "text-[0.6875rem]" : "text-[0.8125rem]", className)}
    >
      {text.length > 2 ? text.slice(0, 2) : text}
    </span>
  )
}
