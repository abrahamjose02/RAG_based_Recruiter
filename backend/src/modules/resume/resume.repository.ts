import { isValidObjectId, Types, type QueryFilter } from "mongoose";
import { ResumeModel, type ResumeDocument } from "./resume.model";
import type { UploadResumeInput } from "./resume.schema";
import type { ParsedResumeResult, Resume, ResumeStatus } from "./resume.types";

export type ResumeQueryFilter = {
    organizationId: string;
    recruiterId?:string | undefined;
    candidateId?: string | undefined;
};

export type FindManyResumesOptions = {
    page?: number;
    limit?: number;
    sort?: Record<string, 1 | -1>;
};

export type CreateResumeRecordInput = UploadResumeInput & {
    organizationId:string;
    recruiterId:string
}
class ResumeRepository {
    async saveUpload(input: CreateResumeRecordInput, document: CreateResumeRecordInput["documents"][number]) {
        await ResumeModel.init();
        const filter = {
            organizationId: input.organizationId,
            recruiterId: input.recruiterId,
            storageUrl: document.storage.url,
        };
        const result = await ResumeModel.updateOne(filter, {
            $setOnInsert: {
                ...filter,
                ...(input.candidateId ? { candidateId: input.candidateId } : {}),
                clientDocumentId: document.clientDocumentId,
                originalFilename: document.file.name,
                storageKey: document.storage.key,
                mimeType: document.file.mimeType,
                sizeBytes: document.file.size,
                extractedText: document.extractedText,
                status: "uploaded",
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        }, { upsert: true, runValidators: true, timestamps: false }).catch((error: unknown) => {
            if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return null;
            throw error;
        });
        const resume = await ResumeModel.findOne(filter).orFail();
        return { resume, created: result?.upsertedCount === 1 };
    }

    async findById(id: string, organizationId: string): Promise<ResumeDocument | null> {
        if (!isValidObjectId(id)) {
            return null;
        }

        return ResumeModel.findOne({ _id: id, organizationId });
    }

    async findByIds(ids: string[]): Promise<ResumeDocument[]> {
        const validIds = ids.filter((id) => isValidObjectId(id));
        if (validIds.length === 0) {
            return [];
        }

        return ResumeModel.find({ _id: { $in: validIds } });
    }

    async findMany(
        filter: ResumeQueryFilter,
        options: FindManyResumesOptions = {},
    ): Promise<{ items: ResumeDocument[]; total: number }> {
        const query: QueryFilter<Resume> = { organizationId: filter.organizationId };

        if (filter.candidateId) {
            query.candidateId = filter.candidateId;
        }
        
        if(filter.recruiterId){
            query.recruiterId = filter.recruiterId
        }

        const page = options.page ?? 1;
        const limit = options.limit ?? 20;
        const skip = (page - 1) * limit;
        const sort = options.sort ?? { createdAt: -1 };

        const [items, total] = await Promise.all([
            ResumeModel.find(query).sort(sort).skip(skip).limit(limit),
            ResumeModel.countDocuments(query),
        ]);

        return { items, total };
    }

    async countByStatus(organizationId: string) {
        const rows = await ResumeModel.aggregate<{ _id: ResumeStatus; count: number }>([
            { $match: { organizationId: new Types.ObjectId(organizationId) } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
        ]);
        return Object.fromEntries(rows.map(({ _id, count }) => [_id, count])) as Partial<Record<ResumeStatus, number>>;
    }

    async updateStatus(id:string,status:ResumeStatus,extra:{parsed?:ParsedResumeResult;errorMessage?: string | null,indexedChunks?:number} = {}):Promise<ResumeDocument | null>{
        return ResumeModel.findByIdAndUpdate(id,
            {
                $set:{
                    status,
                    ...(extra.parsed? { parsed : extra.parsed } : {}),
                    ...(extra.errorMessage !== undefined ? {errorMessage:extra.errorMessage} : {}),
                    ...(extra.indexedChunks !== undefined ? {indexedChunks:extra.indexedChunks} : {})
                },
            },
            {new : true}
        );
    }

    async attachCandidate(id:string,candidateId:string):Promise<ResumeDocument | null >{
        return ResumeModel.findByIdAndUpdate(
            id,
            {$set:{candidateId,status:"parsed"}},
            {new : true},
        );
    }
}

export const resumeRepository = new ResumeRepository();
