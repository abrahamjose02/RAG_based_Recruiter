import { Badge } from "@/components/ui/badge"
import type { ResumeEducation, ResumeExperience } from "@/lib/types"

export function Skills({ skills }: { skills: string[] }) {
  return (
    skills.length > 0 && (
      <ul className="flex flex-wrap gap-2" aria-label="Skills">
        {skills.map((skill, index) => (
          <li key={index}>
            <Badge variant="secondary">{skill}</Badge>
          </li>
        ))}
      </ul>
    )
  )
}

export function ProfileHistory({
  experience = [],
  education = [],
}: {
  experience?: ResumeExperience[]
  education?: ResumeEducation[]
}) {
  return (
    <>
      {experience.length > 0 && (
        <section>
          <h4 className="mb-2 font-semibold">Experience</h4>
          <ul className="grid gap-3">
            {experience.map((job, index) => (
              <li key={index}>
                <p className="font-medium">
                  {job.role} · {job.company}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[
                    job.startDate?.slice(0, 10),
                    job.isCurrent ? "Present" : job.endDate?.slice(0, 10),
                  ]
                    .filter(Boolean)
                    .join(" – ")}
                </p>
                {job.description && (
                  <p className="mt-1 whitespace-pre-line">{job.description}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {education.length > 0 && (
        <section>
          <h4 className="mb-2 font-semibold">Education</h4>
          <ul className="grid gap-3">
            {education.map((item, index) => (
              <li key={index}>
                <p className="font-medium">{item.institution}</p>
                <p>
                  {[
                    item.degree,
                    item.fieldOfStudy,
                    [item.startYear, item.endYear].filter(Boolean).join(" – "),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
