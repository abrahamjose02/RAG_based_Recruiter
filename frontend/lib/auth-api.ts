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
  return api<Omit<SessionRecruiter, "id"> & { _id: string }>(
    "/api/v1/recruiters/me",
    { token }
  ).then(({ _id, ...recruiter }) => ({ ...recruiter, id: _id }))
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
}) {
  return api<LoginResult>("/api/v1/recruiters/register", {
    method: "POST",
    body: input,
  })
}
