"use client"

import { useState, type FormEvent } from "react"
import {
  BriefcaseBusiness,
  Code2,
  Cpu,
  Eye,
  LoaderCircle,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { searchResumes } from "@/lib/search-api"
import type { PublicResume, SearchResponse } from "@/lib/types"
import { ProfileHistory, Skills } from "./profile"

const examples = [
  {
    label: "Node.js in Bangalore",
    query: "Node.js engineers in Bangalore with 5+ years",
    icon: Code2,
  },
  {
    label: "AWS and Kafka",
    query: "Backend engineers with AWS and Kafka",
    icon: Cpu,
  },
  {
    label: "Fintech experience",
    query: "Engineers with fintech experience",
    icon: BriefcaseBusiness,
  },
]

export function TalentSearch() {
  const [query, setQuery] = useState("")
  const [submittedQuery, setSubmittedQuery] = useState("")
  const [result, setResult] = useState<SearchResponse>()
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const prompt = query.trim()
    if (prompt.length < 3 || pending) return
    setSubmittedQuery(prompt)
    setPending(true)
    setError("")
    setResult(undefined)
    try {
      setResult(await searchResumes(prompt))
    } catch (error) {
      setError(error instanceof Error ? error.message : "Search failed.")
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="talent-search">
      <section
        className="talent-stage"
        data-compact={Boolean(result || pending || error)}
      >
        <div className="talent-intro">
          <h1>
            Find the talent
            <br className="hidden sm:inline" /> <span>you have in mind.</span>
          </h1>
          <p>
            Describe the role, skills, or experience you need. Search the
            YMinds.ai talent pool in your own words.
          </p>
        </div>
        <div className="talent-controls">
          <form onSubmit={search} className="talent-composer">
            <label
              htmlFor="talent-query"
              className="flex items-center gap-2 font-semibold"
            >
              <Sparkles size={18} aria-hidden="true" /> Who are you looking for?
            </label>
            <textarea
              id="talent-query"
              rows={3}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.metaKey || event.ctrlKey) &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              maxLength={2000}
              required
              placeholder="Find senior backend engineers with Node.js and AWS…"
            />
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <span className="hidden text-sm text-muted-foreground sm:inline">
                Ctrl / ⌘ + Enter
              </span>
              <Button
                type="submit"
                className="talent-submit ml-auto"
                disabled={pending || query.trim().length < 3}
              >
                {pending ? (
                  <LoaderCircle
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Search aria-hidden="true" />
                )}{" "}
                {pending ? "Searching…" : "Search talent"}
              </Button>
            </div>
          </form>
          <div className="talent-examples" aria-label="Example searches">
            {examples.map(({ label, query: example, icon: Icon }) => (
              <Button
                key={example}
                type="button"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                onClick={() => setQuery(example)}
              >
                <Icon aria-hidden="true" /> {label}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <div className="talent-feedback" aria-live="polite" aria-busy={pending}>
        {pending && (
          <p role="status" className="flex items-center gap-2">
            <Sparkles size={18} aria-hidden="true" /> Searching indexed resumes…
          </p>
        )}
        {error && (
          <p role="alert" className="recruiter-error">
            {error}
          </p>
        )}
        {result && (
          <div className="talent-results">
            <section
              className="talent-matches"
              aria-labelledby="matches-heading"
            >
              <div className="border-b px-5 py-4">
                <h2
                  id="matches-heading"
                  className="flex items-center gap-2 font-semibold"
                >
                  <Users size={19} aria-hidden="true" />
                  {result.resumes.length
                    ? `Matching resumes (${result.resumes.length})`
                    : "No matching resumes"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {submittedQuery}
                </p>
              </div>
              {result.resumes.length > 0 && (
                <ul className="divide-y">
                  {result.resumes.map((resume) => (
                    <li key={resume.id}>
                      <ResumeMatch resume={resume} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="talent-answer" aria-labelledby="answer-heading">
              <h2
                id="answer-heading"
                className="flex items-center gap-2 font-semibold"
              >
                <span className="talent-spark">
                  <Sparkles size={17} aria-hidden="true" />
                </span>{" "}
                Recruiter AI answer
              </h2>
              <p className="leading-relaxed whitespace-pre-wrap">
                {result.answer}
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}

function ResumeMatch({ resume }: { resume: PublicResume }) {
  const title = resume.name || "Resume profile"
  const location = [
    resume.location?.city,
    resume.location?.state,
    resume.location?.country,
  ]
    .filter(Boolean)
    .join(", ")
  const years = resume.totalExperienceYears
  const experience =
    years == null
      ? ""
      : `${years} ${years === 1 ? "year" : "years"} of experience`
  const initials = resume.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase()

  return (
    <Drawer swipeDirection="right">
      <DrawerTrigger
        className="talent-match"
        aria-label={`View resume profile for ${title}`}
      >
        <span className="talent-avatar" aria-hidden="true">
          {initials || <Users size={19} />}
        </span>
        <span className="grid min-w-0 gap-1">
          <strong>{title}</strong>
          {resume.currentRole && (
            <span className="text-sm text-muted-foreground">
              {resume.currentRole}
            </span>
          )}
          {(location || experience) && (
            <span className="text-sm text-muted-foreground">
              {[location, experience].filter(Boolean).join(" · ")}
            </span>
          )}
          {resume.skills.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {resume.skills.slice(0, 3).join(" · ")}
            </span>
          )}
        </span>
        <span className="talent-view inline-flex items-center gap-1.5">
          <Eye size={16} aria-hidden="true" /> View profile
        </span>
      </DrawerTrigger>
      <DrawerContent
        className="talent-drawer"
        overlayClassName="bg-slate-950/50 backdrop-blur-[2px]"
      >
        <div className="talent-drawer-bar">
          <span className="text-sm font-semibold">Resume profile</span>
          <DrawerClose
            aria-label="Close resume profile"
            render={<Button variant="outline" size="icon-lg" />}
          >
            <X aria-hidden="true" />
          </DrawerClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <header className="talent-profile-header">
            <span className="talent-avatar" aria-hidden="true">
              {initials || <Users size={20} />}
            </span>
            <DrawerTitle className="text-3xl font-semibold tracking-tight">
              {title}
            </DrawerTitle>
            {resume.currentRole && (
              <DrawerDescription className="text-base">
                {resume.currentRole}
              </DrawerDescription>
            )}
            {(location || experience) && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                {location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={16} aria-hidden="true" />
                    {location}
                  </span>
                )}
                {experience && (
                  <span className="inline-flex items-center gap-1.5">
                    <BriefcaseBusiness size={16} aria-hidden="true" />
                    {experience}
                  </span>
                )}
              </div>
            )}
          </header>
          <div className="talent-profile-content">
            {resume.professionalSummary && (
              <section>
                <h3 className="mb-2 font-semibold">Professional summary</h3>
                <p className="whitespace-pre-line">
                  {resume.professionalSummary}
                </p>
              </section>
            )}
            {resume.skills.length > 0 && (
              <section>
                <h3 className="mb-3 font-semibold">Skills</h3>
                <Skills skills={resume.skills} />
              </section>
            )}
            <ProfileHistory
              experience={resume.experience}
              education={resume.education}
            />
            {!resume.professionalSummary &&
              !resume.skills.length &&
              !resume.experience.length &&
              !resume.education.length && (
                <p className="text-muted-foreground">
                  Further profile details are unavailable.
                </p>
              )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
