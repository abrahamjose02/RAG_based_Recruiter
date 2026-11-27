import { api } from "./api"
import type { ResumeList, ResumeRecord, ResumeStatus } from "./types"

type ResumeDocument = Omit<ResumeRecord, "id"> & { _id: string }

function toResume({ _id, ...resume }: ResumeDocument): ResumeRecord {
  return { id: _id, ...resume }
}

export function listResumes(page: number, token: string, mine: boolean) {
  return api<{ items: ResumeDocument[]; total: number }>("/api/v1/resumes", {
    token,
    query: { page, limit: 20, mine },
  }).then((data): ResumeList => ({
    items: data.items.map(toResume),
    total: data.total,
  }))
}

export function getResumeMetrics(token: string) {
  return api<{
    total: number
    byStatus: Partial<Record<ResumeStatus, number>>
  }>("/api/v1/resumes/metrics", { token })
}

export function getResume(id: string, token: string) {
  return api<ResumeDocument>(`/api/v1/resumes/${id}`, { token }).then(toResume)
}

export const resumeMimeTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const

export type ResumeManifestInput = {
  id: string
  file: File
  extension: keyof typeof resumeMimeTypes
  extractedText: string
}

type PresignedResume = {
  clientDocumentId: string
  storage: { key: string; url: string }
  uploadUrl: string
  headers: Record<string, string>
}

export async function uploadResumeManifests(
  input: ResumeManifestInput[],
  token: string
) {
  const files = input.map(({ id, file, extension }) => ({
    clientDocumentId: id,
    mimeType: resumeMimeTypes[extension],
    size: file.size,
  }))
  const targets = await api<PresignedResume[]>("/api/v1/resumes/presign", {
    method: "POST",
    token,
    body: { documents: files },
  })
  const byId = new Map(
    targets.map((target) => [target.clientDocumentId, target])
  )
  const uploads = input.map((draft, index) => {
    const target = byId.get(draft.id)
    if (!target)
      throw new Error(`Could not prepare the upload for ${draft.file.name}.`)
    return {
      draft,
      target,
      manifest: {
        clientDocumentId: draft.id,
        file: {
          name: draft.file.name,
          mimeType: files[index].mimeType,
          size: draft.file.size,
        },
        storage: target.storage,
        extractedText: draft.extractedText.trim(),
      },
    }
  })
  const body = { documents: uploads.map(({ manifest }) => manifest) }
  if (new TextEncoder().encode(JSON.stringify(body)).length > 5 * 1024 * 1024) {
    throw new Error(
      "This batch exceeds the API limit. Submit fewer resumes at a time."
    )
  }

  for (let offset = 0; offset < uploads.length; offset += 3) {
    const results = await Promise.allSettled(
      uploads.slice(offset, offset + 3).map(async ({ draft, target }) => {
        const response = await fetch(target.uploadUrl, {
          method: "PUT",
          headers: target.headers,
          body: draft.file,
        }).catch(() => undefined)
        // A retry can find an existing object. The backend still checks its metadata.
        if (!response || (!response.ok && response.status !== 412)) {
          throw new Error(
            `Could not upload ${draft.file.name} to S3. Try the submission again.`
          )
        }
      })
    )
    const failure = results.find((result) => result.status === "rejected")
    if (failure) throw failure.reason
  }

  return api<ResumeDocument[]>("/api/v1/resumes", {
    method: "POST",
    token,
    body,
  }).then((documents) => documents.map(toResume))
}
