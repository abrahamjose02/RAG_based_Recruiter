"use client"

import { useState, type FormEvent } from "react"
import { Search, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { searchResumes } from "@/lib/search-api"
import type { SearchResponse } from "@/lib/types"
import { ProfileHistory, Skills } from "./profile"

const examples = [
  "Node.js engineers in Bangalore with 5+ years",
  "Backend engineers with AWS and Kafka",
  "Engineers with fintech experience",
]

export function TalentSearch() {
  const [query, setQuery] = useState("")
  const [result, setResult] = useState<SearchResponse>()
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (query.trim().length < 3 || pending) return
    setPending(true)
    setError("")
    setResult(undefined)
    try {
      setResult(await searchResumes(query.trim()))
    } catch (error) {
      setError(error instanceof Error ? error.message : "Search failed.")
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="recruiter-container pb-20">
      <section className="search-hero">
        <h1>Find talent by asking.</h1>
        <p>
          Describe the skills, experience, or location you need. Recruiter AI
          searches the YMinds.ai talent pool and shows up to five matching
          resumes.
        </p>
        <form onSubmit={search} className="search-composer recruiter-panel">
          <label htmlFor="talent-query">Who are you looking for?</label>
          <textarea
            id="talent-query"
            rows={3}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={2000}
            required
            placeholder="Find senior backend engineers with Node.js and AWS…"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              className="recruiter-button"
              disabled={pending || query.trim().length < 3}
            >
              <Search aria-hidden="true" /> Search talent
            </Button>
          </div>
        </form>
        <div className="flex flex-wrap gap-2" aria-label="Example searches">
          {examples.map((example) => (
            <Button
              key={example}
              type="button"
              variant="outline"
              className="min-h-9 text-left whitespace-normal"
              onClick={() => setQuery(example)}
            >
              {example}
            </Button>
          ))}
        </div>
      </section>
      <div className="search-results" aria-live="polite" aria-busy={pending}>
        {pending && <p role="status">Searching indexed resumes…</p>}
        {error && (
          <p role="alert" className="recruiter-error">
            {error}
          </p>
        )}
        {result && (
          <>
            <section className="recruiter-panel recruiter-section">
              <h2 className="flex items-center gap-2">
                <Sparkles size={18} aria-hidden="true" /> Recruiter AI answer
              </h2>
              <p className="whitespace-pre-wrap">{result.answer}</p>
            </section>
            <section className="grid gap-3">
              <h2>
                {result.resumes.length
                  ? `Matching resumes (${result.resumes.length})`
                  : "No matching resumes"}
              </h2>
              {result.resumes.map((resume) => (
                <article
                  key={resume.id}
                  className="recruiter-panel recruiter-section"
                >
                  <div>
                    <h3>{resume.name || "Resume profile"}</h3>
                    <p className="text-muted-foreground">
                      {[
                        resume.currentRole,
                        [
                          resume.location?.city,
                          resume.location?.state,
                          resume.location?.country,
                        ]
                          .filter(Boolean)
                          .join(", "),
                        resume.totalExperienceYears == null
                          ? ""
                          : `${resume.totalExperienceYears} years of experience`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Skills skills={resume.skills} />
                  <details>
                    <summary className="recruiter-summary">
                      View resume profile
                    </summary>
                    <div className="mt-4 grid gap-4">
                      {resume.professionalSummary && (
                        <p className="whitespace-pre-line">
                          {resume.professionalSummary}
                        </p>
                      )}
                      <ProfileHistory
                        experience={resume.experience}
                        education={resume.education}
                      />
                      {!resume.professionalSummary &&
                        !resume.experience.length &&
                        !resume.education.length && (
                          <p>Further profile details are unavailable.</p>
                        )}
                    </div>
                  </details>
                </article>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
