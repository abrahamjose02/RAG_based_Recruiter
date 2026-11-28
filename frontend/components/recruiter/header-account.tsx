"use client"

import Link from "next/link"
import { LogIn, UserRound } from "lucide-react"
import { useRecruiterAccount, useRecruiterSession } from "./session-provider"

export function HeaderAccount({ staff }: { staff: boolean }) {
  const { session } = useRecruiterSession()
  const account = useRecruiterAccount(session?.token)
  const recruiter = account.isSuccess ? account.data : undefined
  const names = [recruiter?.firstName, recruiter?.lastName].filter(Boolean)
  const name = names.join(" ") || "Recruiter account"
  const initials = names
    .map((part) => Array.from(part ?? "")[0])
    .join("")
    .toUpperCase()

  return (
    <Link
      className="recruiter-link inline-flex min-w-0 shrink-0 items-center gap-2"
      href="/staff"
      aria-current={staff ? "page" : undefined}
      aria-label={
        recruiter ? `Signed in as ${name}. Open staff workspace` : undefined
      }
    >
      {recruiter ? (
        <>
          <span
            className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-semibold text-violet-800"
            aria-hidden="true"
          >
            {initials || <UserRound size={14} />}
          </span>
          <span className="max-w-[35vw] truncate sm:max-w-56">{name}</span>
        </>
      ) : (
        <>
          <LogIn size={16} aria-hidden="true" />
          Login
        </>
      )}
    </Link>
  )
}
