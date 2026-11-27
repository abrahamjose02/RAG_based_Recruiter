import { RecruiterModel, type RecruiterDocument } from "./recruiter.model";
import type { CreateRecruiterInput } from "./recruiter.schema";
import { isValidObjectId, type ClientSession }
    from "mongoose";
import type { RecruiterRole } from "./recruiter.types";


class RecruiterRepository{
    async initialize() {
        await RecruiterModel.init()
    }

    async hasOrganizationRecruiters(organizationId: string, session: ClientSession) {
        return Boolean(await RecruiterModel.exists({ organizationId }).session(session))
    }

    async create(
        data: Omit<CreateRecruiterInput, "verificationCode" | "organization"> & {
            organizationId: string; role: RecruiterRole; verifiedSignupEmail: string; foundingOrganizationId?: string
        },
        session: ClientSession,
    ): Promise<RecruiterDocument> {
        const [recruiter] = await RecruiterModel.create([data], { session })
        return recruiter!
    }

    async findById(id:string):Promise<RecruiterDocument | null>{
        if(!isValidObjectId(id)){
            return null
        }
        return RecruiterModel.findById(id)
    }

    async findByEmail(email:string):Promise<RecruiterDocument | null>{
        return RecruiterModel.findOne({email:email.toLowerCase().trim()}).select("+password");
    }

    async findByEmailAndOrg(email:string,organizationId:string):Promise<RecruiterDocument | null>{
        return RecruiterModel.findOne({email:email.toLowerCase().trim(),organizationId}).select("+password")
    }

    async findByIdAndOrg(id:string,organizationId:string):Promise<RecruiterDocument | null>{
        if(!isValidObjectId){
            return null
        }
        return RecruiterModel.findOne({_id:id,organizationId,isActive:true})
    }

    async findByOrganization(organizationId:string):Promise<RecruiterDocument | null>{
        if(!isValidObjectId){
            return null
        }
        return RecruiterModel.findOne({organizationId,isActive:true}).sort({createdAt:-1});
    }

    async updateById(id:string,data:Partial<CreateRecruiterInput>):Promise<RecruiterDocument | null>{
        if(!isValidObjectId){
            return null
        }
        return RecruiterModel.findByIdAndUpdate(id,{$set:data},
            {
                new:true,
                runValidators:true
            }
        )
    }

    async deactivateById(id:string):Promise<RecruiterDocument | null>{
        if(!isValidObjectId){
            return null
        }
        return RecruiterModel.findByIdAndUpdate(id,{$set:{isActive:false}},{new:true})
    }
}

export const recruiterRepository = new RecruiterRepository();