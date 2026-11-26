import Link from "next/link"
import { ScanSearch } from "lucide-react"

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
          <Link className="recruiter-link" href={staff ? "/" : "/staff"}>
            {staff ? "Talent search" : "Staff workspace"}
          </Link>
        </nav>
      </header>
      {children}
    </div>
  )
}
