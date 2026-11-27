import z from "zod";

export const organizationDetailsSchema = z.object({
    name: z.string().trim().min(1, "Organization name is required").max(255),
    industry: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    website: z.url({ protocol: /^https?$/i }).optional(),
})

export const CreateOrganizationSchema = z.object({ body: organizationDetailsSchema })

export const organizationIdSchema = z.object({
    params:z.object({
        id:z.string()
            .trim()
            .regex(/^[a-fA-F0-9]{24}$/,"Invalid organization ID")
    })
})

export type createOrganizationInput = z.infer<typeof CreateOrganizationSchema>["body"]

export type organizationIdIParams = z.infer<typeof organizationIdSchema>["params"]