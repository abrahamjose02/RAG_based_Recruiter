"use client"

import {
  useId,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type FormEvent,
} from "react"
import { QueryClientProvider, useQuery } from "@tanstack/react-query"
import {
  Eye,
  EyeOff,
  Files,
  LoaderCircle,
  LogIn,
  LogOut,
  KeyRound,
  UserRoundPlus,
  UsersRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"
import {
  getCurrentRecruiter,
  loginRecruiter,
  lookupSignupOrganization,
  type SignupOrganization,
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
  const [step, setStep] = useState<"account" | "organization" | "verify">(
    "account"
  )
  const [signupOrganization, setSignupOrganization] =
    useState<SignupOrganization>()
  const codeSent = step === "verify"
  const missingFields = signupOrganization?.missingFields ?? []
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const signingUp = mode === "signup"

  function switchMode() {
    setMode(signingUp ? "login" : "signup")
    setStep("account")
    setSignupOrganization(undefined)
    setError("")
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const address = email.trim().toLowerCase()
    const password = String(fields.get("password") ?? "")
    setError("")

    const firstName = String(fields.get("firstName") ?? "").trim()
    const lastName = String(fields.get("lastName") ?? "").trim()
    if (signingUp) {
      if (!firstName || !lastName) {
        setError("Enter your first and last name.")
        return
      }
      if (password !== fields.get("confirmPassword")) {
        setError("Passwords do not match.")
        return
      }
      if (
        password.length < 8 ||
        !/[A-Z]/.test(password) ||
        !/[0-9]/.test(password)
      ) {
        setError(
          "Use at least 8 characters, including an uppercase letter and a number."
        )
        return
      }
      if (new TextEncoder().encode(password).length > 72) {
        setError("Password is too long.")
        return
      }
    }

    const organization = missingFields.length
      ? {
          name:
            String(fields.get("organizationName") ?? "").trim() || undefined,
          website: String(fields.get("website") ?? "").trim() || undefined,
          industry: String(fields.get("industry") ?? "").trim() || undefined,
          description:
            String(fields.get("description") ?? "").trim() || undefined,
        }
      : undefined
    if (organization && missingFields.some((field) => !organization[field])) {
      setError("Complete all required organization details.")
      return
    }
    if (organization?.website) {
      const website = new URL(organization.website)
      const domain = signupOrganization?.domain
      if (
        !["http:", "https:"].includes(website.protocol) ||
        (website.hostname !== domain && website.hostname !== `www.${domain}`)
      ) {
        setError("Enter an HTTP or HTTPS website on your work email domain.")
        return
      }
    }

    setPending(true)
    try {
      if (!signingUp) {
        writeSession(await loginRecruiter(address, password))
      } else if (step === "account") {
        const match = await lookupSignupOrganization(address)
        if (!match.missingFields.length) {
          await requestSignupCode(address)
        }
        setEmail(address)
        setSignupOrganization(match)
        setStep(match.missingFields.length ? "organization" : "verify")
      } else if (step === "organization") {
        await requestSignupCode(address)
        setStep("verify")
      } else {
        writeSession(
          await registerRecruiter({
            email: address,
            password,
            firstName,
            lastName,
            organization,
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
      : step === "organization"
        ? "Generate OTP"
        : "Continue"
    : "Sign in"
  const enteringOrganization = signingUp && missingFields.length > 0
  const ActionIcon = signingUp ? (codeSent ? UserRoundPlus : KeyRound) : LogIn

  return (
    <div className="mx-auto grid w-full max-w-md gap-5 sm:mt-10">
      <h1>
        {step === "organization"
          ? "Organization details"
          : codeSent
            ? "Enter verification code"
            : signingUp
              ? "Staff sign-up"
              : "Staff sign-in"}
      </h1>
      <p className="text-muted-foreground">
        {signingUp
          ? step === "organization"
            ? `Set up the organization for ${signupOrganization?.domain}.`
            : codeSent
              ? "Enter the six-digit OTP from the backend console."
              : "Create a recruiter account with your organization’s work email."
          : "Sign in with your recruiter account to manage candidates and submit resumes."}
      </p>
      <form
        key={mode}
        onSubmit={submit}
        className="recruiter-panel recruiter-section"
      >
        <div className={step === "account" ? "grid gap-4" : "hidden"}>
          {signingUp && (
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
          )}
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
          <div className="grid gap-1.5">
            <PasswordField
              label="Password"
              name="password"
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
          </div>
          {signingUp && (
            <PasswordField
              label="Confirm password"
              name="confirmPassword"
              autoComplete="new-password"
              required
            />
          )}
        </div>
        {enteringOrganization && (
          <div className={step === "organization" ? "grid gap-4" : "hidden"}>
            {missingFields.includes("name") && (
              <label className="recruiter-field">
                Organization name
                <input
                  name="organizationName"
                  autoComplete="organization"
                  maxLength={255}
                  required
                />
              </label>
            )}
            {missingFields.includes("website") && (
              <label className="recruiter-field">
                Website
                <input name="website" type="url" autoComplete="url" required />
              </label>
            )}
            {missingFields.includes("industry") && (
              <label className="recruiter-field">
                Industry
                <input name="industry" maxLength={120} required />
              </label>
            )}
            {missingFields.includes("description") && (
              <label className="recruiter-field">
                Description
                <textarea
                  name="description"
                  rows={3}
                  maxLength={2000}
                  required
                />
              </label>
            )}
          </div>
        )}
        {signingUp && codeSent && (
          <>
            <p
              id="signup-code-help"
              role="status"
              className="text-sm text-muted-foreground"
            >
              {signupOrganization?.organization
                ? `You’re joining ${signupOrganization.organization.name}.`
                : "Enter the OTP to finish setting up your organization."}
            </p>
            <label className="recruiter-field">
              Verification code
              <input
                name="verificationCode"
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
          </>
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
        {signingUp && step !== "account" && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setStep("account")
              setSignupOrganization(undefined)
              setError("")
            }}
          >
            Back to account details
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

function PasswordField({
  label,
  ...inputProps
}: Omit<ComponentProps<"input">, "type" | "id"> & { label: string }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <div className="recruiter-field">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type={visible ? "text" : "password"}
          className="pr-12"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute inset-y-0 right-1 my-auto text-muted-foreground"
          aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}
        >
          <Icon aria-hidden="true" />
        </Button>
      </div>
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
      {account.data.canAccessTalentPool ? (
        <>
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
      ) : (
        <section className="recruiter-panel recruiter-section">
          <h2>Organization access</h2>
          <p>
            You’re signed in as{" "}
            {account.data.role === "admin" ? "an administrator" : "a member"} of
            your organization.
          </p>
          <p className="text-muted-foreground">
            The shared candidate directory and resume tools are available to the
            talent pool operator.
          </p>
        </section>
      )}
    </>
  )
}
