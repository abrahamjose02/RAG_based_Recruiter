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
  fileName: string
  extension: keyof typeof resumeMimeTypes
  size: number
  extractedText: string
}

export async function uploadResumeManifests(
  organizationId: string,
  input: ResumeManifestInput[],
  token: string
) {
  const body = {
    documents: input.map(
      ({ id, fileName, extension, size, extractedText }) => ({
        clientDocumentId: id,
        file: { name: fileName, mimeType: resumeMimeTypes[extension], size },
        storage: {
          key: `organizations/${organizationId}/resumes/${id}/original.${extension}`,
        },
        extractedText: extractedText.trim(),
      })
    ),
  }
  if (new TextEncoder().encode(JSON.stringify(body)).length > 5 * 1024 * 1024) {
    throw new Error(
      "This batch exceeds the API limit. Submit fewer resumes at a time."
    )
  }
  return api<ResumeDocument[]>("/api/v1/resumes", {
    method: "POST",
    token,
    body,
  }).then((documents) => documents.map(toResume))
}
