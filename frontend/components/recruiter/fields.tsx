export function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="recruiter-field">
      {label}
      {children}
    </label>
  )
}

export function Pagination({
  page,
  total,
  onChange,
}: {
  page: number
  total: number
  onChange: (page: number) => void
}) {
  const lastPage = Math.max(1, Math.ceil(total / 20))
  return (
    <nav
      className="flex flex-wrap items-center gap-3 text-sm"
      aria-label="Pagination"
    >
      <button
        className="recruiter-link disabled:opacity-50"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} of {lastPage} · {total} records
      </span>
      <button
        className="recruiter-link disabled:opacity-50"
        disabled={page >= lastPage}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  )
}

export const noticeOptions = {
  immediate: "Immediate",
  "15_days": "15 days",
  "30_days": "30 days",
  "45_days": "45 days",
  "60_days": "60 days",
  "90_days": "90 days",
  serving: "Serving notice",
} as const

export function NoticeOptions() {
  return Object.entries(noticeOptions).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ))
}

export function fieldText(fields: FormData, key: string) {
  return String(fields.get(key) ?? "").trim()
}

export function fieldNumber(fields: FormData, key: string) {
  const value = fieldText(fields, key)
  return value === "" ? undefined : Number(value)
}
