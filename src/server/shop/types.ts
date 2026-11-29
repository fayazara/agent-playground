export type Via = "web" | "api" | "mcp" | "webmcp"

/** Who is performing an action. Every service function that changes state takes one. */
export interface Actor {
  userId: string
  via: Via
  /** API key id or OAuth client id. Present for agents; absent for a person. */
  clientId?: string
  /** Human label, e.g. "Claude" or the API key's name. */
  clientName?: string
  /** For API-key actors: the key's scopes. */
  scopes?: string[]
}

export interface SessionUser {
  id: string
  email: string
  name: string
  firstName: string
  totpEnabled: boolean
  createdAt: string
}

export const isAgent = (a: Actor) => a.via !== "web" && !!a.clientId

export interface Address {
  id: string
  fullName: string
  line1: string
  line2: string | null
  city: string
  region: string
  postalCode: string
  country: string
  phone: string | null
  isDefault: boolean
}

export type ShippingAddress = Omit<Address, "id" | "isDefault">
