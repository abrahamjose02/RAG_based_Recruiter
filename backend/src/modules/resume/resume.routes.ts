import { Router, type RequestHandler } from "express";
import { AppError } from "../../errors/app-error";
import { validate } from "../../middleware/validation.middleware";
import { createResume, getResumeById, getResumeMetrics, getResumes, presignResumeUploads } from "./resume.controller";
import { listResumeSchema, presignResumeSchema, resumeIdSchema, uploadResumeSchema } from "./resume.schema";
import { authMiddleware, requireActiveRecruiter } from "../../middleware/auth.middleware";

const resumeRouter = Router();
resumeRouter.use(authMiddleware, requireActiveRecruiter);

const rejectMultipartResumeUploads: RequestHandler = (req, _res, next) => {
    if (req.is("multipart/form-data")) {
        next(
            new AppError(
                "Resume binaries are uploaded directly from the client to object storage. Send a JSON document manifest with client-extracted text.",
                415,
            ),
        );
        return;
    }

    next();
};

resumeRouter.post("/presign", validate(presignResumeSchema), presignResumeUploads);
resumeRouter.post("/",rejectMultipartResumeUploads, validate(uploadResumeSchema), createResume);
resumeRouter.get("/",validate(listResumeSchema), getResumes);
resumeRouter.get("/metrics", getResumeMetrics);
resumeRouter.get("/:id",validate(resumeIdSchema), getResumeById);

export { resumeRouter };
