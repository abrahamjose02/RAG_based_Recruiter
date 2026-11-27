import Link from "next/link"
import { LogIn, ScanSearch } from "lucide-react"

export function Shell({
  staff = false,
  children,
}: {
  staff?: boolean
  children: React.ReactNode
}) {
  return (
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
          <Link
            className="recruiter-link inline-flex items-center gap-2"
            href="/staff"
            aria-current={staff ? "page" : undefined}
          >
            <LogIn size={16} aria-hidden="true" />
            Login
          </Link>
        </nav>
      </header>
      {children}
    </div>
  )
}
