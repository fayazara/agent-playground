import { useEffect, useRef, useSyncExternalStore } from "react"
import { useRouter, useRouterState } from "@tanstack/react-router"
import { Dialog } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useViewer } from "@/components/layout/viewer"
import { confirmStore } from "./confirm"
import { registerWebMcpTools } from "./register"

/**
 * Client-only. Registers the shop's tools with the browser's WebMCP API (when present) and renders
 * the purchase confirmation dialog. Renders nothing visible otherwise.
 */
export function WebMcpTools() {
  const router = useRouter()
  const viewer = useViewer()
  const location = useRouterState({ select: (s) => s.location })

  // Latest values for tool handlers, without re-registering on every navigation.
  const live = useRef({ viewer, location })
  live.current = { viewer, location }

  const signedInAs = viewer.user?.email ?? viewer.user?.name ?? null

  useEffect(() => {
    return registerWebMcpTools({
      getUser: () => live.current.viewer.user,
      getLocation: () => ({ pathname: live.current.location.pathname, search: live.current.location.searchStr ?? "" }),
      navigate: (path) => void router.history.push(path),
      afterChange: async (opts) => {
        const v = live.current.viewer
        if (opts?.cartItemCount !== undefined) v.adjustCart(opts.cartItemCount - v.cartCount)
        await v.refresh()
        await router.invalidate()
      },
    })
    // Re-register when the customer signs in or out.
  }, [router, signedInAs])

  const req = useSyncExternalStore(confirmStore.subscribe, confirmStore.get, () => null)
  return (
    <Dialog open={Boolean(req)} onClose={() => req?.resolve(false)} title={req?.title ?? ""} description={req?.description}>
      {req ? (
        <>
          <dl className="divide-y divide-line rounded-2xl bg-card px-4 text-sm shadow-[var(--shadow-card)]">
            {req.rows.map((r) => (
              <div key={r.label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-2">{r.label}</dt>
                <dd className="text-right font-medium tabular-nums">{r.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" full onClick={() => req.resolve(false)}>
              Not now
            </Button>
            <Button full onClick={() => req.resolve(true)}>
              {req.confirmLabel}
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  )
}
