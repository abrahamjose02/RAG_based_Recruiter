import { Router } from "express";
import { authMiddleware, requireOrganizationAdmin, requireOwnOrganization, requireTalentPoolAccess } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import { CreateOrganizationSchema,organizationIdSchema } from "./organization.schema";
import { createOrganization,listOrganization,getOrganization,updateOrganization,deleteOrganization } from "./organization.controller";

const organizationRouter = Router()

organizationRouter.post("/",authMiddleware,requireTalentPoolAccess,requireOrganizationAdmin,validate(CreateOrganizationSchema),createOrganization)
organizationRouter.get("/",listOrganization)
organizationRouter.get("/:id",validate(organizationIdSchema),getOrganization)
organizationRouter.patch("/:id",authMiddleware,validate(organizationIdSchema),requireOwnOrganization,requireOrganizationAdmin,validate(CreateOrganizationSchema),updateOrganization)
organizationRouter.delete("/:id",authMiddleware,validate(organizationIdSchema),requireOwnOrganization,requireOrganizationAdmin,deleteOrganization)


export {organizationRouter}