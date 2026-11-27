import { AppError } from "../../errors/app-error";
import { recruiterRepository } from "./recruiter.repository";
import { CreateRecruiterInput, RecruiterLoginInput } from "./recruiter.schema";
import { comparePasswords, generateToken, hashPassword } from "./recruiter.utils";

import mongoose, { type ClientSession } from "mongoose";
import { env } from "../../config/env";
import { organizationDetailsSchema, type createOrganizationInput } from "../organization/organization.schema";
import { organizationRepository } from "../organization/organization.repository";
import { issueSignupCode, verifySignupCode } from "./recruiter.verification";

function emailDomain(email: string) {
    return email.slice(email.lastIndexOf("@") + 1)
}

const requiredOrganizationDetailsSchema = organizationDetailsSchema.required()
const organizationFields = ["name", "website", "industry", "description"] as const

function missingOrganizationFields(domain: string, details?: Partial<createOrganizationInput>) {
    return organizationFields.filter((field) => {
        const value = details?.[field]?.trim()
        if (!value) return true
        if (field !== "website") return false
        try {
            const website = new URL(value)
            const host = website.hostname.toLowerCase()
            return !["http:", "https:"].includes(website.protocol) ||
                (host !== domain && host !== `www.${domain}`)
        } catch {
            return true
        }
    })
}

async function findOrganization(domain: string, session?: ClientSession) {
    const matches = await organizationRepository.findSignupOrganization(domain, session)
    if (matches.length > 1) {
        throw new AppError("Multiple organizations match this email domain. Contact support.", 409)
    }
    return matches[0]
}

function duplicateKey(error: unknown, field: string) {
    return typeof error === "object" && error !== null && "code" in error && error.code === 11000 &&
        "keyPattern" in error && typeof error.keyPattern === "object" && error.keyPattern !== null &&
        field in error.keyPattern
}

export function canAccessTalentPool(organizationId: string) {
    const operatorId = env.TALENT_POOL_ORGANIZATION_ID || env.STAFF_SIGNUP_ORGANIZATION_ID
    return organizationId === operatorId?.toLowerCase()
}

class RecruiterService{
    async lookupSignupOrganization(email: string) {
        const domain = emailDomain(email)
        const organization = await findOrganization(domain)
        return { domain, organization: organization ? { name: organization.name } : null, missingFields: missingOrganizationFields(domain, organization) }
    }

    async requestSignupCode(email: string) {
        issueSignupCode(email)
        return { sent: true }
    }

    async registerRecruiter(input:CreateRecruiterInput){
        const { email, firstName, lastName, password, verificationCode, organization: details } = input
        const consumeCode = verifySignupCode(email, verificationCode)
        const domain = emailDomain(email)
        const existingRecruiter = await recruiterRepository.findByEmail(email)
        if (existingRecruiter) {
            throw new AppError("A recruiter with this email already exists", 409)
        }
        const hashedPassword = await hashPassword(password)
        await Promise.all([organizationRepository.initialize(), recruiterRepository.initialize()])

        const register = () => mongoose.connection.transaction(async (session) => {
            let organization = await findOrganization(domain, session)
            const missingFields = missingOrganizationFields(domain, organization)
            const missingDetails = Object.fromEntries(missingFields.map((field) => [field, details?.[field]]))
            const completeDetails = requiredOrganizationDetailsSchema.safeParse({
                name: organization?.name,
                website: organization?.website,
                industry: organization?.industry,
                description: organization?.description,
                ...missingDetails,
            })
            if (!completeDetails.success || missingOrganizationFields(domain, completeDetails.data).length) {
                throw new AppError("Enter all organization details and a website that matches your work email domain.", 400)
            }
            if (!organization) {
                organization = await organizationRepository.createForSignup(completeDetails.data, domain, session)
            } else if (!organization.domain || missingFields.length > 0) {
                await organizationRepository.completeSignupOrganization(organization._id.toString(), domain, missingDetails, session)
            }
            const organizationId = organization._id.toString()
            const first = !await recruiterRepository.hasOrganizationRecruiters(organizationId, session)
            return recruiterRepository.create({
                email, firstName, lastName, password: hashedPassword, organizationId,
                role: first ? "admin" : "recruiter",
                verifiedSignupEmail: email,
                ...(first ? { foundingOrganizationId: organizationId } : {}),
            }, session)
        })

        const recruiter = await register().catch((error: unknown) => {
            if (duplicateKey(error, "domain") || duplicateKey(error, "foundingOrganizationId")) {
                return register()
            }
            throw error
        }).catch((error: unknown) => {
            if (duplicateKey(error, "verifiedSignupEmail")) {
                throw new AppError("A recruiter with this email already exists", 409)
            }
            throw error
        })

        consumeCode()
        const token = generateToken({
            recruiterId:recruiter._id.toString(),
            organizationId:recruiter.organizationId.toString(),
            email:recruiter.email,
            role:recruiter.role,
        })

        return {
            token,
            recruiter:{
                id:recruiter._id,
                email:recruiter.email,
                organizationId:recruiter.organizationId,
                firstName:recruiter.firstName,
                lastName:recruiter.lastName,
                role:recruiter.role,
            },
        };
    }

    async loginRecruiter(input:RecruiterLoginInput){
        const recruiter = await recruiterRepository.findByEmail(input.email)
        if(!recruiter){
            throw new AppError("Invalid Email or Password",401)
        }
        const isPasswordValid = await comparePasswords(input.password,recruiter.password);
        if(!isPasswordValid){
            throw new AppError("Invalid Email or Password",401)
        }
        if(!recruiter.isActive){
            throw new AppError("Your account has been deactivated",403)
        }

        const token = generateToken({
            recruiterId:recruiter._id.toString(),
            organizationId:recruiter.organizationId.toString(),
            email:recruiter.email,
            role:recruiter.role,
        });

        return {
            token,
            recruiter:{
                id:recruiter._id,
                email:recruiter.email,
                firstName:recruiter.firstName,
                lastName:recruiter.lastName,
                organizationId:recruiter.organizationId,
                role:recruiter.role,
            }
        };
    }

    async getRecruiter(id:string,organizationId:string){
            const recruiter = await recruiterRepository.findByIdAndOrg(id,organizationId)
            if(!recruiter){
                throw new AppError("Recruiter not found",404)
            }
            return recruiter
        }

    async listRecruiters(organizationId:string){
        return recruiterRepository.findByOrganization(organizationId)
    }

    async deactivateRecruiter(id:string,organizationId:string){
        const recruiter = await recruiterRepository.findByIdAndOrg(id,organizationId)
        if(!recruiter){
            throw new AppError("Recruiter not found",404)
        }
        return recruiterRepository.deactivateById(id)
    }
}

export const recruiterService = new RecruiterService();