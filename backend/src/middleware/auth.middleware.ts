import { Request,Response,NextFunction } from "express";
import { verifyToken } from "../modules/recruiter/recruiter.utils";
import { canAccessTalentPool, recruiterService } from "../modules/recruiter/recruiter.service";
import { AppError } from "../errors/app-error";

export function authMiddleware(req:Request,_res:Response,next:NextFunction):void{
    try {
        const authHead = req.headers.authorization;
        if(!authHead || !authHead.startsWith("Bearer ")){
            throw new AppError("Missing or invalid authorization header",401)
        }
        const token = authHead.substring(7)
        req.recruiter = verifyToken(token)
        next()
    } catch (error) {
        if(error instanceof AppError){
            throw error
        }
        throw new AppError("Invalid or expired Token",401)
    }
}

export function optionalAuthMiddleware(req:Request,_res:Response,next:NextFunction):void{
    try {
        const authHeader = req.headers.authorization;
        if(authHeader && authHeader.startsWith("Bearer ")){
            const token = authHeader.substring(7)
            req.recruiter = verifyToken(token)
        }
    } catch (error) {

    }
    next();
}


export async function requireOrganizationAdmin(req: Request, _res: Response, next: NextFunction) {
    const { recruiterId, organizationId } = req.recruiter
    const recruiter = await recruiterService.getRecruiter(recruiterId, organizationId)
    if (recruiter.role !== "admin") {
        throw new AppError("An organization administrator is required", 403)
    }
    next()
}

export function requireOwnOrganization(req: Request, _res: Response, next: NextFunction) {
    if (req.params.id !== req.recruiter.organizationId) {
        throw new AppError("You can manage only your own organization", 403)
    }
    next()
}

export async function requireTalentPoolAccess(req: Request, _res: Response, next: NextFunction) {
    const { recruiterId, organizationId } = req.recruiter
    if (!canAccessTalentPool(organizationId)) {
        throw new AppError("This organization does not have access to the shared talent pool", 403)
    }
    await recruiterService.getRecruiter(recruiterId, organizationId)
    next()
}


export async function requireActiveRecruiter(req: Request, _res: Response, next: NextFunction) {
    const { recruiterId, organizationId } = req.recruiter
    await recruiterService.getRecruiter(recruiterId, organizationId)
    next()
}
