import { useQuery } from "@tanstack/react-query"
import {
  Building2,
  ChartNoAxesCombined,
  Files,
  LogOut,
  UserRound,
  UsersRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { getStaffOrganization } from "@/lib/auth-api"
import { getResumeMetrics } from "@/lib/resume-api"
import type { SessionRecruiter } from "@/lib/session"
import { useState } from "react"
import { CandidateWorkspace } from "./candidates"
import { ResumeWorkspace } from "./resumes"

const sections = [
  { id: "metrics", label: "Organization metrics", icon: ChartNoAxesCombined },
  { id: "profile", label: "Profile details", icon: UserRound },
  { id: "resources", label: "Manage resources", icon: Files },
  { id: "candidates", label: "Candidates", icon: UsersRound },
] as const

export function OrganizationWorkspace({
  token,
  account,
  onSignOut,
}: {
  token: string
  account: SessionRecruiter & { canAccessTalentPool: boolean }
  onSignOut: () => void
}) {
  const [section, setSection] =
    useState<(typeof sections)[number]["id"]>("metrics")
  const organization = useQuery({
    queryKey: ["staff-organization", account.organizationId],
    queryFn: () => getStaffOrganization(account.organizationId, token),
  })
  const personalName = [account.firstName, account.lastName]
    .filter(Boolean)
    .join(" ")
  const role = account.role === "admin" ? "Administrator" : "Member"
  const current = sections.find((item) => item.id === section)!

  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="recruiter-panel grid gap-4 self-start p-3 md:sticky md:top-5">
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b px-2 pb-3">
          <span className="brand-icon">
            <Building2 size={19} aria-hidden="true" />
          </span>
          <div className="[overflow-wrap:anywhere]">
            <p className="font-semibold">
              {organization.data?.name ?? "Staff workspace"}
            </p>
            {organization.data?.domain && (
              <p className="text-sm text-muted-foreground">
                {organization.data.domain}
              </p>
            )}
          </div>
        </div>
        <nav
          aria-label="Organization workspace"
          className="grid grid-cols-1 gap-1 min-[420px]:grid-cols-2 md:grid-cols-1"
        >
          {sections
            .filter(
              (item) => item.id !== "candidates" || account.canAccessTalentPool
            )
            .map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                type="button"
                variant={section === id ? "secondary" : "ghost"}
                className="h-10 justify-start gap-2 px-2.5"
                aria-current={section === id ? "page" : undefined}
                onClick={() => setSection(id)}
              >
                <Icon aria-hidden="true" /> {label}
              </Button>
            ))}
        </nav>
        <div className="grid gap-3 border-t px-2 pt-3 [overflow-wrap:anywhere]">
          <div>
            <p className="font-medium">{personalName}</p>
            <p className="text-sm text-muted-foreground">{role}</p>
          </div>
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={onSignOut}
          >
            <LogOut aria-hidden="true" /> Sign out
          </Button>
        </div>
      </aside>
      <section
        className="grid min-w-0 content-start gap-5"
        aria-labelledby="organization-section"
      >
        <h1 id="organization-section">{current.label}</h1>
        {section === "metrics" && <OrganizationMetrics token={token} />}
        {section === "profile" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="recruiter-panel recruiter-section">
              <h2>Personal details</h2>
              <ProfileFacts
                entries={[
                  ["Name", personalName],
                  ["Work email", account.email],
                  ["Role", role],
                ]}
              />
            </section>
            <section className="recruiter-panel recruiter-section">
              <h2>Company details</h2>
              {organization.isPending && (
                <p role="status">Loading company details…</p>
              )}
              {organization.isError && (
                <QueryProblem
                  message={organization.error.message}
                  onRetry={() => organization.refetch()}
                />
              )}
              {organization.data && (
                <ProfileFacts
                  entries={[
                    ["Organization name", organization.data.name],
                    ["Email domain", organization.data.domain],
                    ["Website", organization.data.website],
                    ["Industry", organization.data.industry],
                    ["Description", organization.data.description],
                  ]}
                />
              )}
            </section>
          </div>
        )}
        {section === "resources" && (
          <ResumeWorkspace
            token={token}
            organizationId={account.organizationId}
            publishToTalentPool={account.canAccessTalentPool}
          />
        )}
        {section === "candidates" && account.canAccessTalentPool && (
          <CandidateWorkspace token={token} />
        )}
      </section>
    </div>
  )
}

function OrganizationMetrics({ token }: { token: string }) {
  const metrics = useQuery({
    queryKey: ["resumes", "metrics"],
    queryFn: () => getResumeMetrics(token),
    refetchInterval: (query) => {
      const statuses = query.state.data?.byStatus
      return statuses?.uploaded || statuses?.processing || statuses?.indexing
        ? 3000
        : false
    },
  })
  if (metrics.isPending)
    return <p role="status">Loading organization metrics…</p>
  if (metrics.isError)
    return (
      <QueryProblem
        message={metrics.error.message}
        onRetry={() => metrics.refetch()}
      />
    )

  const { total, byStatus } = metrics.data
  const cards = [
    ["Total resumes", total],
    [
      "In progress",
      (byStatus.uploaded ?? 0) +
        (byStatus.processing ?? 0) +
        (byStatus.indexing ?? 0),
    ],
    ["Processed", (byStatus.parsed ?? 0) + (byStatus.ready ?? 0)],
    ["Failed", byStatus.failed ?? 0],
  ] as const
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map(([label, value]) => (
        <div key={label} className="recruiter-panel grid gap-2 p-4 sm:p-5">
          <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
          <dd className="text-3xl font-semibold tabular-nums">
            {value.toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function ProfileFacts({
  entries,
}: {
  entries: [string, string | undefined][]
}) {
  return (
    <dl className="divide-y [overflow-wrap:anywhere]">
      {entries.map(([label, value]) => (
        <div className="grid gap-1 py-3 first:pt-0 last:pb-0" key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="whitespace-pre-line">{value || "Unavailable"}</dd>
        </div>
      ))}
    </dl>
  )
}

function QueryProblem({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="grid gap-2">
      <p className="recruiter-error" role="alert">
        {message}
      </p>
      <Button
        variant="outline"
        className="justify-self-start"
        onClick={onRetry}
      >
        Retry
      </Button>
    </div>
  )
}
