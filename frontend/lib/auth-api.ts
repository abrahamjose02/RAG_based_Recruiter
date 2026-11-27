import { api } from "./api"
import type { SessionRecruiter } from "./session"

type LoginResult = {
  token: string
  recruiter: SessionRecruiter
}

export function loginRecruiter(email: string, password: string) {
  return api<LoginResult>("/api/v1/recruiters/login", {
    method: "POST",
    body: { email, password },
  })
}

export function getCurrentRecruiter(token: string) {
  return api<
    Omit<SessionRecruiter, "id"> & { _id: string; canAccessTalentPool: boolean }
  >("/api/v1/recruiters/me", { token }).then(({ _id, ...recruiter }) => ({
    ...recruiter,
    id: _id,
  }))
}

export type SignupOrganization = {
  domain: string
  organization: { name: string } | null
  missingFields: ("name" | "industry" | "website" | "description")[]
}

export function lookupSignupOrganization(email: string) {
  return api<SignupOrganization>("/api/v1/recruiters/register/organization", {
    method: "POST",
    body: { email },
  })
}

export function requestSignupCode(email: string) {
  return api<{ sent: true }>("/api/v1/recruiters/register/code", {
    method: "POST",
    body: { email },
  })
}

export function registerRecruiter(input: {
  email: string
  firstName: string
  lastName: string
  password: string
  verificationCode: string
  organization?: {
    name?: string
    industry?: string
    website?: string
    description?: string
  }
}) {
  return api<LoginResult>("/api/v1/recruiters/register", {
    method: "POST",
    body: input,
  })
}

export type StaffOrganization = {
  name: string
  domain?: string
  website?: string
  industry?: string
  description?: string
}

export function getStaffOrganization(id: string, token: string) {
  return api<StaffOrganization>(`/api/v1/organization/${id}`, { token })
}
