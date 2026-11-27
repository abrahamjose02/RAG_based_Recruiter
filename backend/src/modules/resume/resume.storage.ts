import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env";
import { AppError } from "../../errors/app-error";
import type { PresignResumeInput } from "./resume.schema";

type UploadFile = PresignResumeInput["documents"][number];
const expiresIn = 300;
const region = env.AWS_REGION;
const bucket = env.S3_RESUME_BUCKET;
const s3 = region && bucket ? new S3Client({ region }) : undefined;

function storageConfig() {
    if (!s3 || !bucket || !region) {
        throw new AppError("Resume uploads require S3 configuration", 503);
    }
    return { s3, bucket, region };
}

function objectLocation(file: UploadFile, organizationId: string, recruiterId: string) {
    const { bucket, region } = storageConfig();
    const extension = file.mimeType === "application/pdf" ? "pdf" : "docx";
    const key = `organizations/${organizationId}/resumes/${recruiterId}/${file.clientDocumentId}/original.${extension}`;
    const partitionDomain = region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
    const url = `https://s3.${region}.${partitionDomain}/${bucket}/${key}`;
    return { key, url };
}

export async function presignResumeUpload(file: UploadFile, organizationId: string, recruiterId: string) {
    const { s3, bucket } = storageConfig();
    const storage = objectLocation(file, organizationId, recruiterId);
    try {
        const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
            Bucket: bucket,
            Key: storage.key,
            ContentType: file.mimeType,
            ContentLength: file.size,
            IfNoneMatch: "*",
        }), {
            expiresIn,
            signableHeaders: new Set(["content-type", "content-length", "if-none-match"]),
        });
        return {
            clientDocumentId: file.clientDocumentId,
            storage,
            uploadUrl,
            headers: { "Content-Type": file.mimeType, "If-None-Match": "*" },
        };
    } catch {
        throw new AppError("Could not prepare an S3 resume upload", 502);
    }
}

export async function verifyResumeUpload(
    file: UploadFile,
    storage: { key: string; url: string },
    organizationId: string,
    recruiterId: string,
) {
    const { s3, bucket } = storageConfig();
    const expected = objectLocation(file, organizationId, recruiterId);
    if (storage.key !== expected.key || storage.url !== expected.url) {
        throw new AppError("Invalid S3 location for this resume upload", 400);
    }
    const object = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: expected.key })).catch((error: unknown) => {
        if (error instanceof Error && ["NotFound", "NoSuchKey"].includes(error.name)) {
            throw new AppError("Upload the original resume to S3 before submitting it", 400);
        }
        throw new AppError("Could not verify the uploaded S3 resume", 502);
    });
    if (object.ContentLength !== file.size || object.ContentType !== file.mimeType) {
        throw new AppError("The S3 resume size or content type does not match the submission", 400);
    }
}
