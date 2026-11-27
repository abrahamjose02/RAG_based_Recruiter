import { AppError } from "../../errors/app-error";
import { candidateRepository } from "../candidate/candidate.repository";
import { canAccessTalentPool } from "../recruiter/recruiter.service";
import { scheduleResumeIngest } from "./resume.ingest";
import { resumeRepository, type ResumeQueryFilter, type FindManyResumesOptions, CreateResumeRecordInput } from "./resume.repository";

import { presignResumeUpload, verifyResumeUpload } from "./resume.storage";
import type { PresignResumeInput } from "./resume.schema";

class ResumeService {
    async presignUploads(documents: PresignResumeInput["documents"], organizationId: string, recruiterId: string) {
        if (new Set(documents.map((document) => document.clientDocumentId)).size !== documents.length) {
            throw new AppError("Each resume in the batch must have a unique document ID", 400);
        }
        return Promise.all(documents.map((document) => presignResumeUpload(document, organizationId, recruiterId)));
    }

    async createResume(input: CreateResumeRecordInput) {
        if (new Set(input.documents.map((document) => document.clientDocumentId)).size !== input.documents.length) {
            throw new AppError("Each resume in the batch must have a unique document ID", 400);
        }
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

        await Promise.all(input.documents.map(({ clientDocumentId, file, storage }) =>
            verifyResumeUpload({ clientDocumentId, ...file }, storage, input.organizationId, input.recruiterId)
        ));
        const resumes = [];
        for (const document of input.documents) {
            const { resume, created } = await resumeRepository.saveUpload(input, document);
            if (created) scheduleResumeIngest(resume, publishToTalentPool);
            resumes.push(resume);
        }
        return resumes;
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
