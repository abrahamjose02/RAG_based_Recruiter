"use client"

import { useState, useSyncExternalStore, type FormEvent } from "react"
import { QueryClientProvider, useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"
import { getCurrentRecruiter, loginRecruiter } from "@/lib/auth-api"
import { makeQueryClient } from "@/lib/query-client"
import {
  clearSession,
  readSession,
  sessionSnapshot,
  subscribeToSession,
  writeSession,
} from "@/lib/session"
import { CandidateWorkspace } from "./candidates"
import { ResumeWorkspace } from "./resumes"

export function StaffWorkspace() {
  const snapshot = useSyncExternalStore(
    subscribeToSession,
    sessionSnapshot,
    () => undefined
  )
  const session = snapshot ? readSession() : null

  return (
    <main className="recruiter-container staff-main">
      {snapshot === undefined ? (
        <p role="status">Opening workspace…</p>
      ) : session ? (
        <SessionWorkspace key={session.token} token={session.token} />
      ) : (
        <SignIn />
      )}
    </main>
  )
}

function SignIn() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setPending(true)
    setError("")
    try {
      writeSession(
        await loginRecruiter(
          String(fields.get("email")).trim(),
          String(fields.get("password"))
        )
      )
    } catch (error) {
      setError(error instanceof Error ? error.message : "Sign-in failed.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-md gap-5 sm:mt-10">
      <h1>Staff sign-in</h1>
      <p className="text-muted-foreground">
        Sign in with your YMinds.ai recruiter account to manage candidates and
        submit resumes.
      </p>
      <form onSubmit={signIn} className="recruiter-panel recruiter-section">
        <label className="recruiter-field">
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="recruiter-field">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p className="recruiter-error" role="alert">
            {error}
          </p>
        )}
        <Button className="recruiter-button" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  )
}

function SessionWorkspace({ token }: { token: string }) {
  const [client] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={client}>
      <AuthenticatedWorkspace token={token} />
    </QueryClientProvider>
  )
}

function AuthenticatedWorkspace({ token }: { token: string }) {
  const [view, setView] = useState<"candidates" | "resumes">("candidates")
  const account = useQuery({
    queryKey: ["staff-account", token],
    queryFn: () => getCurrentRecruiter(token),
    retry: false,
  })

  function signOut() {
    clearSession()
  }

  if (account.isPending) return <p role="status">Checking your session…</p>
  if (account.isError) {
    const invalid =
      account.error instanceof ApiError &&
      [401, 403, 404].includes(account.error.status)
    return (
      <section className="recruiter-panel recruiter-section">
        <h1>Staff workspace</h1>
        <p role="alert">
          {invalid
            ? "Your session has ended. Sign in again to continue."
            : account.error.message}
        </p>
        <div className="flex gap-2">
          {!invalid && (
            <Button
              onClick={() => account.refetch()}
              className="recruiter-button"
            >
              Retry
            </Button>
          )}
          <Button variant="outline" onClick={signOut}>
            {invalid ? "Return to sign-in" : "Sign out"}
          </Button>
        </div>
      </section>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h1>Staff workspace</h1>
          <p className="text-muted-foreground">
            Signed in as {account.data.firstName} {account.data.lastName}
          </p>
        </div>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
      <nav className="flex gap-2" aria-label="Staff workspace">
        <Button
          variant={view === "candidates" ? "default" : "outline"}
          aria-pressed={view === "candidates"}
          onClick={() => setView("candidates")}
        >
          Candidates
        </Button>
        <Button
          variant={view === "resumes" ? "default" : "outline"}
          aria-pressed={view === "resumes"}
          onClick={() => setView("resumes")}
        >
          Resumes
        </Button>
      </nav>
      {view === "candidates" ? (
        <CandidateWorkspace token={token} />
      ) : (
        <ResumeWorkspace
          token={token}
          organizationId={account.data.organizationId}
        />
      )}
    </>
  )
}
