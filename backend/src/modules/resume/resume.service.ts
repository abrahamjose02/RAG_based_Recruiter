import { AppError } from "../../errors/app-error";
import { candidateRepository } from "../candidate/candidate.repository";
import { canAccessTalentPool } from "../recruiter/recruiter.service";
import { scheduleResumeIngest } from "./resume.ingest";
import { resumeRepository, type ResumeQueryFilter, type FindManyResumesOptions, CreateResumeRecordInput } from "./resume.repository";

function assertStorageKeyBelongsToOrganization(documents:CreateResumeRecordInput["documents"],organizationId:string):void{
    const prefix = `organizations/${organizationId}/resumes/`;

    for(const document of documents){
        if(!document.storage.key.toLowerCase().startsWith(prefix.toLowerCase())){
            throw new AppError("Resume storage key does not belong to this organization", 400);
        }
    }
}

class ResumeService {
    async createResume(input: CreateResumeRecordInput) {
        assertStorageKeyBelongsToOrganization(input.documents,input.organizationId)
        const publishToTalentPool = canAccessTalentPool(input.organizationId);
        if (input.candidateId) {
            if (!publishToTalentPool) {
                throw new AppError("Only the talent pool operator can link shared candidates", 403);
            }
            const candidate = await candidateRepository.findById(input.candidateId);

            if (!candidate) {
                throw new AppError("Candidate not found", 404);
            }
        }

        const resumes = await resumeRepository.createMany(input);

        for(const resume of resumes){
            scheduleResumeIngest(resume, publishToTalentPool)
        }

        return resumes
    }

    async getResumes(filter: ResumeQueryFilter, options: FindManyResumesOptions = {}) {
        return resumeRepository.findMany(filter, options);
    }

    async getResumeMetrics(organizationId: string) {
        const byStatus = await resumeRepository.countByStatus(organizationId);
        return { byStatus, total: Object.values(byStatus).reduce((sum, count) => sum + count, 0) };
    }

    async getResumeById(id: string, organizationId: string) {
        const resume = await resumeRepository.findById(id, organizationId);

        if (!resume) {
            throw new AppError("Resume not found", 404);
        }

        return resume;
    }
}

export const resumeService = new ResumeService();
