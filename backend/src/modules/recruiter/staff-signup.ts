import { createHmac } from "node:crypto"
import jwt from "jsonwebtoken"
import nodemailer from "nodemailer"
import { env } from "../../config/env"
import { AppError } from "../../errors/app-error"
import { organizationRepository } from "../organization/organization.repository"

const signingKey = createHmac("sha256", env.JWT_SECRET).update("staff-signup").digest()

async function signupOrganization() {
    const id = env.STAFF_SIGNUP_ORGANIZATION_ID
    if (!id || !await organizationRepository.findById(id)) {
        throw new AppError("Staff signup is currently unavailable", 503)
    }
    return id
}

const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASSWORD: pass, STAFF_SIGNUP_FROM_EMAIL: from } = env
const transport = host && Boolean(user) === Boolean(pass) ? nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
}) : undefined

// Share in-flight sends and suppress repeat emails for one minute after delivery.
const recentDeliveries = new Map<string, Promise<void>>()

export async function sendStaffSignupCode(email: string) {
    if (!transport || !from) {
        throw new AppError("Staff signup is currently unavailable", 503)
    }

    const organizationId = await signupOrganization()
    const recentDelivery = recentDeliveries.get(email)
    if (recentDelivery) return recentDelivery

    const code = jwt.sign({ organizationId }, signingKey, {
        algorithm: "HS256", subject: email, expiresIn: "15m",
    })
    const delivery = transport.sendMail({
        from,
        to: email,
        subject: "Your Recruiter AI signup code",
        text: `Copy this code into the staff signup form. It expires in 15 minutes.\n\n${code}\n\nIf you did not request this code, you can ignore this email.`,
    }).then((info) => {
        if (!info.accepted.length) throw new Error("SMTP rejected the recipient")
        setTimeout(() => recentDeliveries.delete(email), 60_000).unref()
    }).catch(() => {
        recentDeliveries.delete(email)
        throw new AppError("Could not send your verification code. Try again later.", 502)
    })
    recentDeliveries.set(email, delivery)
    return delivery
}

export async function verifyStaffSignup(email: string, code: string) {
    const organizationId = env.STAFF_SIGNUP_ORGANIZATION_ID
    try {
        const claims = jwt.verify(code, signingKey, { algorithms: ["HS256"], subject: email })
        if (!organizationId || typeof claims === "string" || claims.organizationId !== organizationId) {
            throw new Error("Invalid signup claims")
        }
    } catch {
        throw new AppError("The verification code is invalid or expired. Request a new code.", 400)
    }
    return signupOrganization()
}
