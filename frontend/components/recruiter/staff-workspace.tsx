"use client"

import { useState, useSyncExternalStore, type FormEvent } from "react"
import { QueryClientProvider, useQuery } from "@tanstack/react-query"
import {
  Files,
  LoaderCircle,
  LogIn,
  LogOut,
  Mail,
  UserRoundPlus,
  UsersRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"
import {
  getCurrentRecruiter,
  loginRecruiter,
  registerRecruiter,
  requestSignupCode,
} from "@/lib/auth-api"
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
        <StaffAuth />
      )}
    </main>
  )
}

function StaffAuth() {
  const [mode, setMode] = useState<"login" | "signup">("login")
  const [email, setEmail] = useState("")
  const [codeSent, setCodeSent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const signingUp = mode === "signup"

  function switchMode() {
    setMode(signingUp ? "login" : "signup")
    setCodeSent(false)
    setError("")
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const address = email.trim().toLowerCase()
    const password = String(fields.get("password") ?? "")
    setError("")

    if (signingUp && address.split("@").at(-1) !== "company.ai") {
      setError("Use your @company.ai work email.")
      return
    }

    setPending(true)
    try {
      if (!signingUp) {
        writeSession(await loginRecruiter(address, password))
      } else if (!codeSent) {
        await requestSignupCode(address)
        setEmail(address)
        setCodeSent(true)
      } else {
        writeSession(
          await registerRecruiter({
            email: address,
            password,
            firstName: String(fields.get("firstName")).trim(),
            lastName: String(fields.get("lastName")).trim(),
            verificationCode: String(fields.get("verificationCode")).trim(),
          })
        )
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The request failed. Try again."
      )
    } finally {
      setPending(false)
    }
  }

  const action = signingUp
    ? codeSent
      ? "Create account"
      : "Send verification code"
    : "Sign in"
  const ActionIcon = signingUp ? (codeSent ? UserRoundPlus : Mail) : LogIn

  return (
    <div className="mx-auto grid w-full max-w-md gap-5 sm:mt-10">
      <h1>{signingUp ? "Staff sign-up" : "Staff sign-in"}</h1>
      <p className="text-muted-foreground">
        {signingUp
          ? "Create a recruiter account with your @company.ai work email."
          : "Sign in with your recruiter account to manage candidates and submit resumes."}
      </p>
      <form
        key={mode}
        onSubmit={submit}
        className="recruiter-panel recruiter-section"
      >
        <label className="recruiter-field">
          {signingUp ? "Work email" : "Email"}
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            readOnly={pending || codeSent}
            aria-describedby={codeSent ? "signup-code-help" : undefined}
          />
        </label>
        {signingUp && codeSent && (
          <>
            <p
              id="signup-code-help"
              role="status"
              className="text-sm text-muted-foreground"
            >
              Check your work email and paste the verification code below.
            </p>
            <label className="recruiter-field">
              Verification code
              <input
                name="verificationCode"
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={512}
                required
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="recruiter-field">
                First name
                <input
                  name="firstName"
                  autoComplete="given-name"
                  maxLength={100}
                  required
                />
              </label>
              <label className="recruiter-field">
                Last name
                <input
                  name="lastName"
                  autoComplete="family-name"
                  maxLength={100}
                  required
                />
              </label>
            </div>
          </>
        )}
        {(!signingUp || codeSent) && (
          <label className="recruiter-field">
            Password
            <input
              name="password"
              type="password"
              autoComplete={signingUp ? "new-password" : "current-password"}
              minLength={signingUp ? 8 : undefined}
              aria-describedby={signingUp ? "signup-password-help" : undefined}
              required
            />
            {signingUp && (
              <span
                id="signup-password-help"
                className="text-sm font-normal text-muted-foreground"
              >
                At least 8 characters, including an uppercase letter and a
                number.
              </span>
            )}
          </label>
        )}
        {error && (
          <p className="recruiter-error" role="alert">
            {error}
          </p>
        )}
        <Button className="recruiter-button" type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <ActionIcon aria-hidden="true" />
          )}
          {pending ? "Please wait…" : action}
        </Button>
        {signingUp && codeSent && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setCodeSent(false)
              setError("")
            }}
          >
            Change email or request a new code
          </Button>
        )}
        <div className="flex flex-wrap items-center justify-center gap-1 text-sm">
          <span className="text-muted-foreground">
            {signingUp ? "Already have an account?" : "Need a staff account?"}
          </span>
          <Button
            type="button"
            variant="link"
            onClick={switchMode}
            disabled={pending}
          >
            {signingUp ? "Sign in" : "Sign up"}
          </Button>
        </div>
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
            <LogOut aria-hidden="true" />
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
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </div>
      <nav className="flex gap-2" aria-label="Staff workspace">
        <Button
          variant={view === "candidates" ? "default" : "outline"}
          aria-pressed={view === "candidates"}
          onClick={() => setView("candidates")}
        >
          <UsersRound aria-hidden="true" />
          Candidates
        </Button>
        <Button
          variant={view === "resumes" ? "default" : "outline"}
          aria-pressed={view === "resumes"}
          onClick={() => setView("resumes")}
        >
          <Files aria-hidden="true" />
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
