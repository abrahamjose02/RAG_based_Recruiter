import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Eye,
  ListFilter,
  Pencil,
  RotateCcw,
  Trash2,
  UserRoundPlus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  deleteCandidate,
  getCandidate,
  listCandidates,
  saveCandidate,
} from "@/lib/candidate-api"
import { queryKeys } from "@/lib/query-keys"
import type {
  Candidate,
  CandidateFilters,
  CandidateInput,
  NoticePeriodOption,
} from "@/lib/types"
import { CandidateForm } from "./candidate-form"
import {
  Field,
  fieldNumber,
  fieldText,
  NoticeOptions,
  noticeOptions,
  Pagination,
} from "./fields"
import { ProfileHistory, Skills } from "./profile"
import { ResumeDetail } from "./resumes"

const textFilters = {
  name: "Name",
  city: "City",
  currentRole: "Current role",
  skills: "Skills (comma-separated)",
  phone: "Phone",
} as const
const numberFilters = {
  minExperienceYears: "Minimum years",
  maxExperienceYears: "Maximum years",
  minCurrentSalary: "Minimum current salary",
  maxCurrentSalary: "Maximum current salary",
  minExpectedSalary: "Minimum expected salary",
  maxExpectedSalary: "Maximum expected salary",
} as const

export function CandidateWorkspace({ token }: { token: string }) {
  const [filters, setFilters] = useState<CandidateFilters>({ page: 1 })
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState("")
  const [filterFormVersion, setFilterFormVersion] = useState(0)
  const client = useQueryClient()
  const list = useQuery({
    queryKey: queryKeys.candidates(filters),
    queryFn: () => listCandidates(filters, token),
    enabled: !selected && !editing,
  })
  const save = useMutation({
    mutationFn: (input: CandidateInput) =>
      saveCandidate(selected, input, token),
    onSuccess: (candidate) => {
      client.setQueryData(queryKeys.candidate(candidate.id), candidate)
      void client.invalidateQueries({ queryKey: ["candidates"] })
      setSelected(candidate.id)
      setEditing(false)
      setMessage("Candidate saved.")
    },
  })

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const values = Object.fromEntries([
      ...Object.keys(textFilters).map((key) => [key, fieldText(fields, key)]),
      ...Object.keys(numberFilters).map((key) => [
        key,
        fieldNumber(fields, key),
      ]),
    ])
    setFilters({
      ...values,
      page: 1,
      noticePeriodOption:
        (fieldText(fields, "notice") as NoticePeriodOption) || undefined,
    })
  }

  function openEditor() {
    save.reset()
    setEditing(true)
  }

  return (
    <>
      {message && <p role="status">{message}</p>}
      {selected ? (
        <CandidateDetail
          key={selected}
          id={selected}
          token={token}
          editing={editing}
          onEdit={openEditor}
          onBack={() => {
            setSelected(null)
            setEditing(false)
            setMessage("")
          }}
          onDelete={() => {
            setSelected(null)
            setFilters({ ...filters, page: 1 })
            setMessage("Candidate deleted.")
          }}
          onSave={save.mutate}
          pending={save.isPending}
          error={save.error?.message}
          onCancel={() => setEditing(false)}
        />
      ) : editing ? (
        <CandidateForm
          onSave={save.mutate}
          onCancel={() => setEditing(false)}
          pending={save.isPending}
          error={save.error?.message}
        />
      ) : (
        <section className="recruiter-panel recruiter-section">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Candidate directory</h2>
            <Button className="recruiter-button" onClick={openEditor}>
              <UserRoundPlus aria-hidden="true" />
              Add candidate
            </Button>
          </div>
          <form
            key={filterFormVersion}
            className="grid gap-3 rounded-xl border p-4"
            onSubmit={applyFilters}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {(["name", "city", "currentRole"] as const).map((key) => (
                <Field key={key} label={textFilters[key]}>
                  <input name={key} defaultValue={filters[key]} />
                </Field>
              ))}
            </div>
            <details
              open={
                Object.keys(filters).some(
                  (key) =>
                    !["name", "city", "currentRole", "page"].includes(key) &&
                    filters[key as keyof CandidateFilters] != null &&
                    filters[key as keyof CandidateFilters] !== ""
                ) || undefined
              }
            >
              <summary className="recruiter-summary">More filters</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(["skills", "phone"] as const).map((key) => (
                  <Field key={key} label={textFilters[key]}>
                    <input name={key} defaultValue={filters[key]} />
                  </Field>
                ))}
                <Field label="Notice period">
                  <select
                    name="notice"
                    defaultValue={filters.noticePeriodOption ?? ""}
                  >
                    <option value="">Any notice period</option>
                    <NoticeOptions />
                  </select>
                </Field>
                {(
                  Object.keys(numberFilters) as (keyof typeof numberFilters)[]
                ).map((key) => (
                  <Field key={key} label={numberFilters[key]}>
                    <input
                      type="number"
                      name={key}
                      defaultValue={filters[key]}
                      min={0}
                      max={key.endsWith("Years") ? 99 : undefined}
                      step="any"
                    />
                  </Field>
                ))}
              </div>
            </details>
            <div className="flex gap-2">
              <Button type="submit" variant="secondary">
                <ListFilter aria-hidden="true" />
                Apply filters
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFilterFormVersion((version) => version + 1)
                  setFilters({ page: 1 })
                }}
              >
                <RotateCcw aria-hidden="true" />
                Clear filters
              </Button>
            </div>
          </form>
          {list.isPending && <p role="status">Loading candidates…</p>}
          {list.isError && (
            <div className="grid gap-2">
              <p className="recruiter-error" role="alert">
                {list.error.message}
              </p>
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => list.refetch()}
              >
                Retry
              </Button>
            </div>
          )}
          {list.data && (
            <>
              {list.data.items.length === 0 && (
                <p>No candidates match these filters.</p>
              )}
              <ul className="divide-y">
                {list.data.items.map((candidate) => (
                  <li
                    key={candidate.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0 break-words">
                      <p className="font-semibold">{candidate.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {[
                          candidate.currentRole,
                          candidate.location?.city,
                          `${candidate.totalExperienceYears} years`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSelected(candidate.id)
                        setMessage("")
                      }}
                      aria-label={`View profile for ${candidate.name}`}
                    >
                      <Eye aria-hidden="true" />
                      View profile
                    </Button>
                  </li>
                ))}
              </ul>
              <Pagination
                page={filters.page}
                total={list.data.total}
                onChange={(page) => setFilters({ ...filters, page })}
              />
            </>
          )}
        </section>
      )}
    </>
  )
}

function CandidateDetail({
  id,
  token,
  editing,
  onEdit,
  onBack,
  onDelete,
  ...form
}: {
  id: string
  token: string
  editing: boolean
  onEdit: () => void
  onBack: () => void
  onDelete: () => void
  onSave: (input: CandidateInput) => void
  onCancel: () => void
  pending: boolean
  error?: string
}) {
  const client = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const [source, setSource] = useState<string>()
  const record = useQuery({
    queryKey: queryKeys.candidate(id),
    queryFn: () => getCandidate(id, token),
  })
  const remove = useMutation({
    mutationFn: () => deleteCandidate(id, token),
    onSuccess: () => {
      client.removeQueries({ queryKey: queryKeys.candidate(id), exact: true })
      void client.invalidateQueries({ queryKey: ["candidates"] })
      onDelete()
    },
  })

  if (editing && record.data)
    return <CandidateForm candidate={record.data} {...form} />
  return (
    <>
      <Button
        variant="outline"
        className="justify-self-start"
        onClick={onBack}
        disabled={remove.isPending}
      >
        Back to candidates
      </Button>
      {record.isPending && <p role="status">Loading candidate…</p>}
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
      {record.data && (
        <section className="recruiter-panel recruiter-section [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2>{record.data.name}</h2>
              <p className="text-muted-foreground">{record.data.currentRole}</p>
            </div>
            <Button
              className="recruiter-button"
              onClick={onEdit}
              disabled={confirm}
            >
              <Pencil aria-hidden="true" />
              Edit candidate
            </Button>
          </div>
          <CandidateFacts candidate={record.data} />
          <Skills skills={record.data.skills} />
          {record.data.professionalSummary && (
            <p className="whitespace-pre-line">
              {record.data.professionalSummary}
            </p>
          )}
          <ProfileHistory
            experience={record.data.experience}
            education={record.data.education}
          />
          {record.data.sourceResumeIds.length > 0 && (
            <section className="grid gap-2">
              <h4 className="font-semibold">Source resumes</h4>
              <div className="flex flex-wrap gap-2">
                {record.data.sourceResumeIds.map((id, index) => (
                  <Button
                    key={id}
                    variant="outline"
                    onClick={() => setSource(id)}
                  >
                    View source {index + 1}
                  </Button>
                ))}
              </div>
            </section>
          )}
          {confirm ? (
            <div className="grid gap-2">
              <p>Delete {record.data.name} from the candidate directory?</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate()}
                >
                  {remove.isPending ? "Deleting…" : "Confirm deletion"}
                </Button>
                <Button
                  variant="outline"
                  disabled={remove.isPending}
                  onClick={() => {
                    setConfirm(false)
                    remove.reset()
                  }}
                >
                  Cancel
                </Button>
              </div>
              {remove.error && (
                <p className="recruiter-error" role="alert">
                  {remove.error.message}
                </p>
              )}
            </div>
          ) : (
            <Button
              variant="destructive"
              className="justify-self-start"
              onClick={() => setConfirm(true)}
            >
              <Trash2 aria-hidden="true" />
              Delete candidate
            </Button>
          )}
        </section>
      )}
      {source && (
        <ResumeDetail
          id={source}
          token={token}
          onClose={() => setSource(undefined)}
        />
      )}
    </>
  )
}

function CandidateFacts({ candidate }: { candidate: Candidate }) {
  const facts = [
    ["Email", candidate.email],
    ["Phone", candidate.phone],
    [
      "Location",
      [
        candidate.location?.city,
        candidate.location?.state,
        candidate.location?.country,
      ]
        .filter(Boolean)
        .join(", "),
    ],
    ["Years of experience", candidate.totalExperienceYears],
    ["Current salary", candidate.currentSalary],
    ["Expected salary", candidate.expectedSalary],
    [
      "Notice period",
      candidate.noticePeriod && noticeOptions[candidate.noticePeriod.option],
    ],
    ["Last working day", candidate.noticePeriod?.lastWorkingDay?.slice(0, 10)],
    ["Source", candidate.source === "manual" ? "Manual entry" : "Resume"],
  ]
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {facts
        .filter(([, value]) => value != null && value !== "")
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  )
}
