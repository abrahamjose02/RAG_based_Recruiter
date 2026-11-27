import z from "zod";
import { RESUME_ALLOWED_MIME_TYPES } from "./resume.types";

const objectIdString = z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/,"Invalid ID")

const uploadFileSchema = z.object({
    clientDocumentId: z.uuid(),
    mimeType: z.enum(RESUME_ALLOWED_MIME_TYPES),
    size: z.number().int().positive().max(10 * 1024 * 1024),
});

export const presignResumeSchema = z.object({
    body: z.object({ documents: z.array(uploadFileSchema).min(1).max(25) }),
});

export type PresignResumeInput = z.infer<typeof presignResumeSchema>["body"];

export const uploadResumeSchema = z.object({
    body:z.object({
        candidateId:objectIdString.optional(),
        documents:z
            .array(
                z.object({
                    clientDocumentId:uploadFileSchema.shape.clientDocumentId,
                    file:z.object({
                        name: z.string().max(255).refine((name) => name.trim().length > 0, "Original filename is required"),
                        mimeType:uploadFileSchema.shape.mimeType,
                        size:uploadFileSchema.shape.size,
                    }),
                    storage:z.object({
                        url: z.url({ protocol: /^https$/ }),
                        key:z
                            .string()
                            .trim()
                            .min(1)
                            .regex(
                                /^organizations\/[^/]+\/resumes\/[^/]+\/[^/]+\/original\.(pdf|docx)$/i,
                                "Invalid resume storage key"
                            ),
                    }),
                    extractedText:z.string().trim().min(1),
                })
            )
            .min(1)
            .max(25)
    })
})

export const resumeIdSchema = z.object({
    params:z.object({
        id:objectIdString
    })
})

export const listResumeSchema = z.object({
    query:z.object({
        candidateId:objectIdString.optional(),
        recruiterId:objectIdString.optional(),
        mine:z
            .enum(["true","false"])
            .optional()
            .transform((value)=> value === "true"),
        page:z.coerce.number().int().min(1).default(1),
        limit:z.coerce.number().int().min(1).max(100).default(20),
    }),
})

const parsedLocationSchema = z.object({
    city:z.string().trim().min(1).optional(),
    state:z.string().trim().min(1).optional(),
    country:z.string().trim().min(1).optional()
})

const parsedExperienceSchema = z.object({
    company: z.string().trim().min(1),
    role: z.string().trim().min(1),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    isCurrent: z.boolean().optional(),
    description: z.string().trim().optional(),
  });

const parsedEducationSchema = z.object({
    institution: z.string().trim().min(1),
    degree: z.string().trim().optional(),
    fieldOfStudy: z.string().trim().optional(),
    startYear: z.number().int().optional(),
    endYear: z.number().int().optional(),
  });

  export const parsedResumeResultSchema = z.object({
    name: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().optional(),
    location: parsedLocationSchema.optional(),
    skills: z.array(z.string().trim().min(1)).default([]),
    totalExperienceYears: z.number().min(0).max(99).optional(),
    currentRole: z.string().trim().optional(),
    professionalSummary: z.string().trim().optional(),
    experience: z.array(parsedExperienceSchema).default([]),
    education: z.array(parsedEducationSchema).default([]),
  });

export type UploadResumeInput = z.infer<typeof uploadResumeSchema>["body"]
export type ResumeIdParams = z.infer<typeof resumeIdSchema>["params"];
export type ListResumesQuery = z.infer<typeof listResumeSchema>["query"];
export type ParsedResumeResultInput = z.infer<typeof parsedResumeResultSchema>;
