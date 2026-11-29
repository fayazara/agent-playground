/** Tiny store so a tool's `execute` can ask the person to confirm and await the answer. */

export interface ConfirmRequest {
  title: string
  description?: string
  rows: Array<{ label: string; value: string }>
  confirmLabel: string
  resolve(ok: boolean): void
}

let current: ConfirmRequest | null = null
const listeners = new Set<() => void>()

export const confirmStore = {
  get: () => current,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
}

function set(next: ConfirmRequest | null) {
  current = next
  listeners.forEach((l) => l())
}

/** Resolves true when the person confirms, false when they decline or dismiss. */
export function askToConfirm(req: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    // A newer request replaces an older one, which counts as declined.
    current?.resolve(false)
    const entry: ConfirmRequest = {
      ...req,
      resolve: (ok) => {
        if (current === entry) set(null)
        resolve(ok)
      },
    }
    set(entry)
  })
}
