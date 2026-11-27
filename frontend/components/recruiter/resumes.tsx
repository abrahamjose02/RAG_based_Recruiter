import { useState, type ChangeEvent, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Eye, FileText, LoaderCircle, RefreshCw, Upload, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { extractResumeText } from "@/lib/extract-resume"
import {
  getResume,
  listResumes,
  uploadResumeManifests,
  type ResumeManifestInput,
} from "@/lib/resume-api"
import { queryKeys } from "@/lib/query-keys"
import type { ResumeRecord, ResumeStatus } from "@/lib/types"
import { Field, Pagination } from "./fields"
import { ProfileHistory, Skills } from "./profile"

const statusLabels: Record<ResumeStatus, string> = {
  uploaded: "Submitted",
  processing: "Parsing",
  parsed: "Parsed",
  indexing: "Indexing",
  ready: "Searchable",
  failed: "Failed",
}
const date = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
})
const unprocessed = (record: ResumeRecord) =>
  ["uploaded", "processing", "indexing"].includes(record.status) ||
  (record.status === "parsed" &&
    Date.now() - Date.parse(record.createdAt) < 60_000)

type Draft = ResumeManifestInput & { extractionError?: string }

export function ResumeWorkspace({
  token,
  organizationId,
  publishToTalentPool,
}: {
  token: string
  organizationId: string
  publishToTalentPool: boolean
}) {
  const [page, setPage] = useState(1)
  const [mine, setMine] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [message, setMessage] = useState("")
  const client = useQueryClient()
  const list = useQuery({
    queryKey: queryKeys.resumes(page, mine),
    queryFn: () => listResumes(page, token, mine),
    refetchInterval: (query) =>
      query.state.data?.items.some(unprocessed) ? 3000 : false,
  })

  return (
    <>
      <div className="flex justify-end">
        <Button
          className="recruiter-button"
          aria-expanded={showUpload}
          aria-controls="resume-upload"
          onClick={() => setShowUpload(!showUpload)}
        >
          <Upload aria-hidden="true" />{" "}
          {showUpload ? "Hide upload form" : "Upload resumes"}
        </Button>
      </div>
      <div id="resume-upload" hidden={!showUpload}>
        <ResumeUpload
          token={token}
          organizationId={organizationId}
          publishToTalentPool={publishToTalentPool}
          onUploaded={(records) => {
            setPage(1)
            setMine(false)
            setShowUpload(false)
            setMessage(
              `${records.length} ${records.length === 1 ? "resume" : "resumes"} submitted for processing.`
            )
            void client.invalidateQueries({ queryKey: ["resumes"] })
          }}
        />
      </div>
      {message && <p role="status">{message}</p>}
      {selected && (
        <ResumeDetail
          id={selected}
          token={token}
          onClose={() => setSelected(undefined)}
        />
      )}
      <section className="recruiter-panel recruiter-section">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2>Organization resumes</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Uploaded by">
              <select
                value={mine ? "mine" : "all"}
                onChange={(event) => {
                  setMine(event.target.value === "mine")
                  setPage(1)
                }}
              >
                <option value="mine">Me</option>
                <option value="all">All recruiters</option>
              </select>
            </Field>
            <Button
              variant="outline"
              className="min-h-10"
              onClick={() => list.refetch()}
              disabled={list.isFetching}
            >
              <RefreshCw aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>
        {list.isPending && <p role="status">Loading resumes…</p>}
        {list.isError && (
          <p className="recruiter-error" role="alert">
            {list.error.message}
          </p>
        )}
        {list.data && (
          <>
            {!list.data.items.length && <p>No resumes found.</p>}
            <ul className="divide-y">
              {list.data.items.map((record) => (
                <li
                  key={record.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="flex items-center gap-2 font-medium">
                      <FileText
                        className="shrink-0"
                        size={16}
                        aria-hidden="true"
                      />
                      {record.originalFilename}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {date.format(new Date(record.createdAt))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        record.status === "failed" ? "destructive" : "secondary"
                      }
                    >
                      {statusLabels[record.status]}
                    </Badge>
                    <Button
                      variant="outline"
                      aria-label={`View ${record.originalFilename}`}
                      onClick={() => setSelected(record.id)}
                    >
                      <Eye aria-hidden="true" />
                      View
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              page={page}
              total={list.data.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
    </>
  )
}

function ResumeUpload({
  token,
  organizationId,
  publishToTalentPool,
  onUploaded,
}: {
  token: string
  organizationId: string
  publishToTalentPool: boolean
  onUploaded: (records: ResumeRecord[]) => void
}) {
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [reading, setReading] = useState(false)
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const upload = useMutation({
    mutationFn: () => uploadResumeManifests(organizationId, drafts, token),
    onSuccess: (records) => {
      setDrafts([])
      setFileErrors([])
      onUploaded(records)
    },
  })

  async function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    if (!files.length) return
    upload.reset()
    if (files.length + drafts.length > 25) {
      setFileErrors(["Choose up to 25 resumes per batch."])
      return
    }
    setReading(true)
    const errors: string[] = []
    const added: Draft[] = []
    for (const file of files) {
      const extension = file.name.split(".").pop()?.toLowerCase()
      if (extension !== "pdf" && extension !== "docx") {
        errors.push(`${file.name} must be a PDF or DOCX.`)
        continue
      }
      if (!file.size || file.size > 10 * 1024 * 1024) {
        errors.push(`${file.name} must be non-empty and at most 10 MB.`)
        continue
      }
      const draft: Draft = {
        id: crypto.randomUUID(),
        fileName: file.name,
        extension,
        size: file.size,
        extractedText: "",
      }
      try {
        draft.extractedText = await extractResumeText(file, extension)
      } catch {
        draft.extractionError =
          "Text extraction failed. Paste the resume text below or remove this file."
      }
      if (!draft.extractedText && !draft.extractionError) {
        draft.extractionError =
          "No selectable text was found. Paste the resume text below or remove this file."
      }
      added.push(draft)
    }
    setDrafts((current) => [...current, ...added])
    setFileErrors(errors)
    setReading(false)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      !reading &&
      !upload.isPending &&
      drafts.length &&
      drafts.every((draft) => draft.extractedText.trim())
    )
      upload.mutate()
  }

  return (
    <section className="recruiter-panel recruiter-section">
      <h2>Submit resumes</h2>
      <p className="text-muted-foreground">
        Choose up to 25 PDFs or DOCX files, up to 10 MB each. Review the
        extracted text before submission. The original files stay on your
        device.
      </p>
      <p className="text-sm text-muted-foreground">
        {publishToTalentPool
          ? "Indexed resumes can appear in public talent search."
          : "Submitted resumes are processed for your organization."}
      </p>
      <form className="grid gap-4" onSubmit={submit}>
        <fieldset className="grid gap-4" disabled={reading || upload.isPending}>
          <Field label="Resume files">
            <input
              type="file"
              multiple
              accept=".pdf,.docx"
              onChange={selectFiles}
            />
          </Field>
          {drafts.map((draft) => (
            <div
              key={draft.id}
              className="grid gap-2 rounded-xl border p-3 [overflow-wrap:anywhere]"
            >
              <p className="font-medium">{draft.fileName}</p>
              {draft.extractionError && (
                <p className="text-sm text-muted-foreground">
                  {draft.extractionError}
                </p>
              )}
              <Field label={`Extracted text for ${draft.fileName}`}>
                <textarea
                  rows={4}
                  required
                  value={draft.extractedText}
                  onChange={(event) => {
                    const extractedText = event.target.value
                    setDrafts((current) =>
                      current.map((item) =>
                        item.id === draft.id ? { ...item, extractedText } : item
                      )
                    )
                  }}
                />
              </Field>
              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() =>
                  setDrafts((current) =>
                    current.filter((item) => item.id !== draft.id)
                  )
                }
              >
                <X aria-hidden="true" />
                Remove file
              </Button>
            </div>
          ))}
          <Button
            type="submit"
            className="recruiter-button justify-self-start"
            disabled={
              !drafts.length ||
              drafts.some((draft) => !draft.extractedText.trim())
            }
          >
            {upload.isPending ? (
              <LoaderCircle
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Upload aria-hidden="true" />
            )}
            {upload.isPending ? "Submitting…" : "Submit resumes"}
          </Button>
        </fieldset>
        {reading && <p role="status">Extracting resume text…</p>}
        {fileErrors.length > 0 && (
          <ul role="alert" className="recruiter-error">
            {fileErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        )}
        {upload.error && (
          <p role="alert" className="recruiter-error">
            {upload.error.message}
          </p>
        )}
      </form>
    </section>
  )
}

export function ResumeDetail({
  id,
  token,
  onClose,
}: {
  id: string
  token: string
  onClose: () => void
}) {
  const record = useQuery({
    queryKey: queryKeys.resume(id),
    queryFn: () => getResume(id, token),
    refetchInterval: (query) =>
      query.state.data && unprocessed(query.state.data) ? 3000 : false,
  })
  const resume = record.data
  const parsed = resume?.parsed

  return (
    <section className="recruiter-panel recruiter-section [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2>{resume?.originalFilename ?? "Resume details"}</h2>
        <Button variant="outline" onClick={onClose}>
          <X aria-hidden="true" />
          Close details
        </Button>
      </div>
      {record.isPending && <p role="status">Loading resume…</p>}
      {record.isError && (
        <div className="grid gap-2">
          <p role="alert" className="recruiter-error">
            {record.error.message}
          </p>
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => record.refetch()}
          >
            Retry
          </Button>
        </div>
      )}
      {resume && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Badge
              variant={resume.status === "failed" ? "destructive" : "secondary"}
            >
              {statusLabels[resume.status]}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {date.format(new Date(resume.createdAt))}
            </span>
            {resume.status === "ready" && (
              <span className="text-sm">
                {resume.indexedChunks ?? 0} indexed chunks
              </span>
            )}
          </div>
          {resume.errorMessage && (
            <p className="recruiter-error" role="alert">
              {resume.errorMessage}
            </p>
          )}
          {parsed && (
            <>
              <div>
                <h3>{parsed.name ?? "Parsed profile"}</h3>
                <p>
                  {[
                    parsed.currentRole,
                    parsed.location?.city,
                    parsed.totalExperienceYears == null
                      ? ""
                      : `${parsed.totalExperienceYears} years`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p>
                  {[parsed.email, parsed.phone].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Skills skills={parsed.skills} />
              {parsed.professionalSummary && (
                <p className="whitespace-pre-line">
                  {parsed.professionalSummary}
                </p>
              )}
              <ProfileHistory
                experience={parsed.experience}
                education={parsed.education}
              />
            </>
          )}
          {resume.extractedText && (
            <details>
              <summary className="recruiter-summary">
                View extracted text
              </summary>
              <p className="mt-3 whitespace-pre-wrap">{resume.extractedText}</p>
            </details>
          )}
        </>
      )}
    </section>
  )
}
