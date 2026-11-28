import Link from "next/link"
import { ScanSearch } from "lucide-react"
import { HeaderAccount } from "./header-account"
import { RecruiterSessionProvider } from "./session-provider"

export function Shell({
  staff = false,
  children,
}: {
  staff?: boolean
  children: React.ReactNode
}) {
  return (
    <RecruiterSessionProvider>
      <div className="recruiter-shell">
        <header className="recruiter-header">
          <nav
            className="flex min-h-18 w-full items-center justify-between gap-4 px-4 sm:px-6"
            aria-label="Main"
          >
            <Link href="/" className="flex items-center gap-3 font-semibold">
              <span className="brand-icon">
                <ScanSearch size={20} aria-hidden="true" />
              </span>
              <span>Recruiter AI</span>
            </Link>
            <HeaderAccount staff={staff} />
          </nav>
        </header>
        {children}
      </div>
    </RecruiterSessionProvider>
  )
}
