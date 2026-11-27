import { Router } from "express";
import { validate } from "../../middleware/validation.middleware";
import { createRecruiterSchema,recruiterLoginSchema,recrutierIdSchema,signupEmailSchema } from "./recruiter.schema";
import { deactivateRecruiter, getRecruiter, listRecruiters, loginRecruiter, registerRecruiter, requestSignupCode, lookupSignupOrganization } from "./recruiter.controller";
import { authMiddleware, requireOrganizationAdmin } from "../../middleware/auth.middleware";


const recruiterRouter = Router()

recruiterRouter.post("/register/organization", validate(signupEmailSchema), lookupSignupOrganization)
recruiterRouter.post("/register/code", validate(signupEmailSchema), requestSignupCode)
recruiterRouter.post("/register",validate(createRecruiterSchema),registerRecruiter)
recruiterRouter.post("/login",validate(recruiterLoginSchema),loginRecruiter)
recruiterRouter.get("/me",authMiddleware,getRecruiter)
recruiterRouter.get("/",authMiddleware,listRecruiters)
recruiterRouter.delete("/:id",authMiddleware,requireOrganizationAdmin,validate(recrutierIdSchema),deactivateRecruiter)


export {recruiterRouter};