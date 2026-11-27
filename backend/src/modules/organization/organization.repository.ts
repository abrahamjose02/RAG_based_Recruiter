import { organizationModel, type OrganizationDocument } from "./organization.model";
import { isValidObjectId, type ClientSession } from "mongoose";
import { createOrganizationInput } from "./organization.schema";

class OrganizationRepository{
    async initialize() {
        await organizationModel.init()
    }

    async findSignupOrganization(domain: string, session?: ClientSession) {
        const exact = await organizationModel.findOne({ domain }).session(session ?? null)
        if (exact) return [exact]

        // Older organizations stored just a website. Match the exact hostname, with or without www.
        const escapedDomain = domain.replace(/\./g, "\\.")
        const websites = await organizationModel.find({
            domain: { $exists: false },
            website: { $regex: `^https?://(?:www\\.)?${escapedDomain}(?::[0-9]+)?(?:[/?#]|$)`, $options: "i" },
        }).session(session ?? null).limit(2)
        return websites
    }

    async completeSignupOrganization(id: string, domain: string, missingDetails: Partial<createOrganizationInput>, session: ClientSession) {
        await organizationModel.updateOne({ _id: id }, { $set: { ...missingDetails, domain } }, { session })
    }

    async createForSignup(details: createOrganizationInput, domain: string, session: ClientSession) {
        return new organizationModel({ ...details, domain }).save({ session })
    }

    async create(data:createOrganizationInput):Promise<OrganizationDocument>{
        const organization = await organizationModel.create(
            JSON.parse(JSON.stringify(data))
        )
        return organization;
    }

    async findById(id:string):Promise<OrganizationDocument | null>{
        if(!isValidObjectId(id)){
            return null
        }
        return organizationModel.findById(id);
    }

    async findByName(name:string):Promise<OrganizationDocument | null>{
        return organizationModel.findOne({name:name.trim()})
    }

    async findMany(): Promise<OrganizationDocument[]> {
    return organizationModel.find({}).sort({ createdAt: -1 });
  }

  async updateById(id:String,data:Partial<createOrganizationInput>):Promise<OrganizationDocument | null>{
    if(!isValidObjectId(id)){
        return null
    }
    return organizationModel.findByIdAndUpdate(id,{$set:data},
        {new:true , runValidators:true}
    )
  }

  async deleteById(id:string):Promise<OrganizationDocument | null>{
    if(!isValidObjectId(id)){
        return null
    }
    return organizationModel.findByIdAndDelete(id)
  }
}

export const organizationRepository = new OrganizationRepository();