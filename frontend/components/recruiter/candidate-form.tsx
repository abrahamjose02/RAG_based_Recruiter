import { useState, type FormEvent } from "react"
import { LoaderCircle, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import type {
  Candidate,
  CandidateInput,
  NoticePeriodOption,
  ResumeEducation,
  ResumeExperience,
} from "@/lib/types"
import { Field, fieldNumber, fieldText, NoticeOptions } from "./fields"

export function CandidateForm({
  candidate,
  onSave,
  onCancel,
  pending,
  error,
}: {
  candidate?: Candidate
  onSave: (input: CandidateInput) => void
  onCancel: () => void
  pending: boolean
  error?: string
}) {
  const [notice, setNotice] = useState<NoticePeriodOption | "">(
    candidate?.noticePeriod?.option ?? ""
  )
  const [jobs, setJobs] = useState(
    (candidate?.experience ?? []).map((value, id) => ({ id, value }))
  )
  const [schools, setSchools] = useState(
    (candidate?.education ?? []).map((value, id) => ({ id, value }))
  )
  const [nextId, setNextId] = useState(Math.max(jobs.length, schools.length))
  const [validationError, setValidationError] = useState("")

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const currentSalary = fieldNumber(fields, "currentSalary")
    const expectedSalary = fieldNumber(fields, "expectedSalary")
    if (
      (candidate?.currentSalary != null && currentSalary == null) ||
      (candidate?.expectedSalary != null && expectedSalary == null)
    ) {
      setValidationError("Enter values for the previously saved salary fields.")
      return
    }

    const experience = jobs.map(({ id }): ResumeExperience => ({
      company: fieldText(fields, `company-${id}`),
      role: fieldText(fields, `role-${id}`),
      startDate: fieldText(fields, `start-${id}`) || undefined,
      endDate: fieldText(fields, `end-${id}`) || undefined,
      isCurrent: fields.has(`current-${id}`),
      description: fieldText(fields, `description-${id}`),
    }))
    const education = schools.map(({ id }): ResumeEducation => ({
      institution: fieldText(fields, `school-${id}`),
      degree: fieldText(fields, `degree-${id}`),
      fieldOfStudy: fieldText(fields, `study-${id}`) || undefined,
      startYear: fieldNumber(fields, `start-year-${id}`),
      endYear: fieldNumber(fields, `end-year-${id}`),
    }))
    if (
      experience.some(
        (job) => job.startDate && job.endDate && job.startDate > job.endDate
      ) ||
      education.some(
        (school) =>
          school.startYear != null &&
          school.endYear != null &&
          school.startYear > school.endYear
      )
    ) {
      setValidationError(
        "End dates and years must be on or after their start dates and years."
      )
      return
    }
    setValidationError("")
    onSave({
      name: fieldText(fields, "name"),
      email: fieldText(fields, "email"),
      phone: fieldText(fields, "phone"),
      location: {
        city: fieldText(fields, "city") || undefined,
        state: fieldText(fields, "state") || undefined,
        country: fieldText(fields, "country") || undefined,
      },
      skills: fieldText(fields, "skills")
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean),
      totalExperienceYears: fieldNumber(fields, "years") ?? 0,
      currentRole: fieldText(fields, "role"),
      professionalSummary: fieldText(fields, "summary"),
      currentSalary,
      expectedSalary,
      noticePeriod: notice
        ? {
            option: notice,
            lastWorkingDay:
              notice === "serving" ? fieldText(fields, "lastDay") : undefined,
          }
        : undefined,
      experience,
      education,
    })
  }

  return (
    <section className="recruiter-panel recruiter-section">
      <h2>{candidate ? "Edit candidate" : "Add candidate"}</h2>
      <form className="grid gap-5" onSubmit={submit}>
        <fieldset className="grid gap-4 sm:grid-cols-2" disabled={pending}>
          <Field label="Full name">
            <input
              name="name"
              defaultValue={candidate?.name}
              minLength={2}
              maxLength={120}
              required
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              name="email"
              defaultValue={candidate?.email}
              required
            />
          </Field>
          <Field label="Phone">
            <input type="tel" name="phone" defaultValue={candidate?.phone} />
          </Field>
          <Field label="Current role">
            <input name="role" defaultValue={candidate?.currentRole} />
          </Field>
          <Field label="City">
            <input name="city" defaultValue={candidate?.location?.city} />
          </Field>
          <Field label="State">
            <input name="state" defaultValue={candidate?.location?.state} />
          </Field>
          <Field label="Country">
            <input name="country" defaultValue={candidate?.location?.country} />
          </Field>
          <Field label="Years of experience">
            <input
              name="years"
              type="number"
              min={0}
              max={99}
              step="any"
              defaultValue={candidate?.totalExperienceYears ?? 0}
              required
            />
          </Field>
          <Field label="Current salary">
            <input
              name="currentSalary"
              type="number"
              min={0}
              step="any"
              defaultValue={candidate?.currentSalary}
              required={candidate?.currentSalary != null}
            />
          </Field>
          <Field label="Expected salary">
            <input
              name="expectedSalary"
              type="number"
              min={0}
              step="any"
              defaultValue={candidate?.expectedSalary}
              required={candidate?.expectedSalary != null}
            />
          </Field>
          <Field label="Notice period">
            <select
              value={notice}
              onChange={(event) =>
                setNotice(event.target.value as NoticePeriodOption | "")
              }
            >
              <option value="" disabled={Boolean(candidate?.noticePeriod)}>
                Unspecified
              </option>
              <NoticeOptions />
            </select>
          </Field>
          {notice === "serving" && (
            <Field label="Last working day">
              <input
                type="date"
                name="lastDay"
                defaultValue={candidate?.noticePeriod?.lastWorkingDay?.slice(
                  0,
                  10
                )}
                required
              />
            </Field>
          )}
          <div className="sm:col-span-2">
            <Field label="Skills (comma-separated)">
              <input
                name="skills"
                defaultValue={candidate?.skills.join(", ")}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Professional summary">
              <textarea
                name="summary"
                rows={4}
                maxLength={8000}
                defaultValue={candidate?.professionalSummary}
              />
            </Field>
          </div>
        </fieldset>
        <fieldset disabled={pending} className="grid gap-3">
          <legend className="mb-2 font-semibold">Experience</legend>
          {jobs.map(({ id, value }, index) => (
            <fieldset
              key={id}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
            >
              <legend className="px-1 text-sm">Position {index + 1}</legend>
              <Field label="Company">
                <input
                  name={`company-${id}`}
                  defaultValue={value.company}
                  required
                />
              </Field>
              <Field label="Role">
                <input name={`role-${id}`} defaultValue={value.role} required />
              </Field>
              <Field label="Start date">
                <input
                  type="date"
                  name={`start-${id}`}
                  defaultValue={value.startDate?.slice(0, 10)}
                />
              </Field>
              <Field label="End date">
                <input
                  type="date"
                  name={`end-${id}`}
                  defaultValue={value.endDate?.slice(0, 10)}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <textarea
                    name={`description-${id}`}
                    defaultValue={value.description}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name={`current-${id}`}
                  defaultChecked={value.isCurrent}
                />{" "}
                Current position
              </label>
              <Button
                type="button"
                variant="outline"
                className="justify-self-start sm:justify-self-end"
                onClick={() => setJobs(jobs.filter((job) => job.id !== id))}
              >
                Remove position
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              setJobs([
                ...jobs,
                { id: nextId, value: { company: "", role: "" } },
              ])
              setNextId(nextId + 1)
            }}
          >
            Add position
          </Button>
        </fieldset>
        <fieldset disabled={pending} className="grid gap-3">
          <legend className="mb-2 font-semibold">Education</legend>
          {schools.map(({ id, value }, index) => (
            <fieldset
              key={id}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
            >
              <legend className="px-1 text-sm">Education {index + 1}</legend>
              <Field label="Institution">
                <input
                  name={`school-${id}`}
                  defaultValue={value.institution}
                  required
                />
              </Field>
              <Field label="Degree">
                <input name={`degree-${id}`} defaultValue={value.degree} />
              </Field>
              <Field label="Field of study">
                <input name={`study-${id}`} defaultValue={value.fieldOfStudy} />
              </Field>
              <Field label="Start year">
                <input
                  type="number"
                  name={`start-year-${id}`}
                  defaultValue={value.startYear}
                />
              </Field>
              <Field label="End year">
                <input
                  type="number"
                  name={`end-year-${id}`}
                  defaultValue={value.endYear}
                />
              </Field>
              <Button
                type="button"
                variant="outline"
                className="self-end justify-self-start sm:justify-self-end"
                onClick={() =>
                  setSchools(schools.filter((school) => school.id !== id))
                }
              >
                Remove education
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              setSchools([
                ...schools,
                { id: nextId, value: { institution: "" } },
              ])
              setNextId(nextId + 1)
            }}
          >
            Add education
          </Button>
        </fieldset>
        {(validationError || error) && (
          <p className="recruiter-error" role="alert">
            {validationError || error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" className="recruiter-button" disabled={pending}>
            {pending ? (
              <LoaderCircle
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Save aria-hidden="true" />
            )}
            {pending ? "Saving…" : "Save candidate"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={pending}
          >
            Cancel
          </Button>
        </div>
      </form>
    </section>
  )
}
