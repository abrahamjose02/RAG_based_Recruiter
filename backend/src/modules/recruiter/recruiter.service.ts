import { AppError } from "../../errors/app-error";
import { recruiterRepository } from "./recruiter.repository";
import { CreateRecruiterInput, RecruiterLoginInput } from "./recruiter.schema";
import { comparePasswords, generateToken, hashPassword } from "./recruiter.utils";

import { verifyStaffSignup } from "./staff-signup";

class RecruiterService{
    async registerRecruiter(input:CreateRecruiterInput){
        const { email, firstName, lastName, password, verificationCode } = input
        const organizationId = await verifyStaffSignup(email, verificationCode)
        const existingRecruiter = await recruiterRepository.findByEmail(email)
        if(existingRecruiter){
            throw new AppError("A Recruiter with same Email exists",409)
        }
        const hashedPassword = await hashPassword(password);
        const recruiter = await recruiterRepository.create({
            email, firstName, lastName, password: hashedPassword,
            organizationId, role: "recruiter", verifiedSignupEmail: email,
        }).catch((error: unknown) => {
            if (typeof error === "object" && error && "code" in error && error.code === 11000) {
                throw new AppError("A Recruiter with same Email exists", 409)
            }
            throw error
        })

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