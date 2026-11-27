import Link from "next/link"
import { BriefcaseBusiness, ScanSearch, Search } from "lucide-react"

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
          className="recruiter-container flex min-h-18 items-center justify-between gap-4"
          aria-label="Main"
        >
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <span className="brand-icon">
              <ScanSearch size={20} aria-hidden="true" />
            </span>
            <span>
              Recruiter AI{" "}
              <span className="ml-2 hidden text-sm font-normal text-muted-foreground sm:inline">
                by YMinds.ai
              </span>
            </span>
          </Link>
          <Link
            className="recruiter-link inline-flex items-center gap-2"
            href={staff ? "/" : "/staff"}
          >
            {staff ? (
              <Search size={16} aria-hidden="true" />
            ) : (
              <BriefcaseBusiness size={16} aria-hidden="true" />
            )}
            {staff ? "Talent search" : "Staff workspace"}
          </Link>
        </nav>
      </header>
      {children}
    </div>
  )
}
