import { useState, type FormEvent } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { updateProfile } from "@/server/fns/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { useToast } from "@/components/ui/toast"
import { useViewer } from "@/components/layout/viewer"
import { PasswordInput } from "@/components/commerce/auth-shell"
import { FieldError, FormError } from "@/components/commerce/panel"
import { errMsg, formatDate } from "@/components/commerce/format"
import { AccountHeading, useSignOut } from "@/components/account/parts"
import { pageHead } from "@/components/seo"

export const Route = createFileRoute("/account/profile")({
  head: () => pageHead({ title: "Profile", description: "Update your name and email address." }),
  component: Profile,
})

function Profile() {
  const { user: ctxUser } = Route.useRouteContext()
  const { user: live, refresh } = useViewer()
  const user = live ?? ctxUser
  const toast = useToast()
  const signOut = useSignOut()
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({})
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)
  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!name.trim()) errs.name = "Enter your name."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = "Enter a valid email address."
    if (emailChanged && !password) errs.password = "Enter your password to change your email."
    setErrors(errs)
    setError(undefined)
    if (Object.keys(errs).length) return
    setPending(true)
    try {
      await updateProfile({ data: { name: name.trim(), ...(emailChanged ? { email: email.trim(), currentPassword: password } : {}) } })
      setPassword("")
      await refresh()
      toast("Profile updated.")
    } catch (err) {
      setError(errMsg(err))
    }
    setPending(false)
  }

  return (
    <div className="space-y-8">
      <AccountHeading title="Profile" intro="The name and email we use for your orders." />
      <form onSubmit={onSubmit} noValidate className="max-w-md space-y-5 rounded-3xl bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
        <FormError>{error}</FormError>
        <div>
          <label htmlFor="p-name" className="mb-1.5 block text-sm font-medium">Full name</label>
          <Input id="p-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <label htmlFor="p-email" className="mb-1.5 block text-sm font-medium">Email</label>
          <Input id="p-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
          <FieldError>{errors.email}</FieldError>
        </div>
        {emailChanged ? (
          <div>
            <label htmlFor="p-pw" className="mb-1.5 block text-sm font-medium">Current password</label>
            <PasswordInput id="p-pw" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
            <FieldError>{errors.password}</FieldError>
          </div>
        ) : null}
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <p suppressHydrationWarning className="text-sm text-ink-2">Customer since {formatDate(user.createdAt, { month: "long", year: "numeric" })}</p>
        <Button variant="secondary" onClick={signOut}>Sign out</Button>
      </div>
    </div>
  )
}
