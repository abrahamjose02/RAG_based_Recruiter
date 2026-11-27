import { randomInt } from "node:crypto"
import { env } from "../../config/env"
import { AppError } from "../../errors/app-error"

const codeLifetime = 10 * 60_000
const resendDelay = 60_000
const challenges = new Map<string, {
    code: string
    issuedAt: number
    attempts: number
    cleanup: ReturnType<typeof setTimeout>
}>()

function clearCode(email: string) {
    const challenge = challenges.get(email)
    if (challenge) clearTimeout(challenge.cleanup)
    challenges.delete(email)
}

function assertDevelopmentSignup() {
    if (env.NODE_ENV === "production") {
        throw new AppError("Console verification is only available in development", 503)
    }
}

export function issueSignupCode(email: string) {
    assertDevelopmentSignup()
    const now = Date.now()
    const previous = challenges.get(email)
    if (previous && now - previous.issuedAt < resendDelay) {
        console.info(`[Recruiter signup] OTP for ${email}: ${previous.code}`)
        return
    }

    clearCode(email)
    const code = randomInt(1_000_000).toString().padStart(6, "0")
    const cleanup = setTimeout(() => clearCode(email), codeLifetime).unref()
    challenges.set(email, { code, issuedAt: now, attempts: 0, cleanup })
    console.info(`[Recruiter signup] OTP for ${email}: ${code}`)
}

export function verifySignupCode(email: string, code: string) {
    assertDevelopmentSignup()
    const challenge = challenges.get(email)
    if (!challenge || Date.now() - challenge.issuedAt >= codeLifetime || challenge.attempts >= 5) {
        throw new AppError("The OTP is invalid or expired. Request a new code.", 400)
    }
    if (challenge.code !== code) {
        challenge.attempts += 1
        throw new AppError("The OTP is invalid or expired. Request a new code.", 400)
    }
    return () => {
        if (challenges.get(email) === challenge) clearCode(email)
    }
}
