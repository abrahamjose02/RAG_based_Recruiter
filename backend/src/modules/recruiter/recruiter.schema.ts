import z from "zod"
import { organizationDetailsSchema } from "../organization/organization.schema"

const staffEmail = z.string().trim().toLowerCase().email("Invalid email address")
    .refine((email) => email.slice(email.lastIndexOf("@") + 1).includes("."), {
        message: "Enter a work email with a valid domain",
    })

export const signupEmailSchema = z.object({ body: z.object({ email: staffEmail }) })

export const createRecruiterSchema = z.object({
    body: z.object({
        email: staffEmail,
        firstName: z.string().trim().min(1, "First name is required").max(100),
        lastName: z.string().trim().min(1, "Last name is required").max(100),
        password: z.string()
            .min(8, "Password must be at least 8 characters")
            .regex(/[A-Z]/, "Password must contain an uppercase letter")
            .regex(/[0-9]/, "Password must contain a number")
            .refine((password) => Buffer.byteLength(password, "utf8") <= 72, "Password is too long"),
        organization: organizationDetailsSchema.partial().optional(),
        verificationCode: z.string().trim().regex(/^\d{6}$/, "Enter the six-digit OTP"),
    }),
})

export const recruiterLoginSchema = z.object({
    body:z.object({
        email:z.string().trim().email("Invalid email address"),
        password:z.string().min(1,"Password is required"),
    })
})

export const recrutierIdSchema = z.object({
    params:z.object({
        id:z
            .string()
            .trim()
            .regex(/^[a-fA-F0-9]/,"Invalid recruiter ID")
    }),
});

export type CreateRecruiterInput = z.infer<typeof createRecruiterSchema>["body"]

export type RecruiterLoginInput = z.infer<typeof recruiterLoginSchema>["body"]

export type RecruiterIdParams = z.infer<typeof recrutierIdSchema>["params"]
