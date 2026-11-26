import type { Metadata } from "next"
import { Shell } from "@/components/recruiter/shell"
import { StaffWorkspace } from "@/components/recruiter/staff-workspace"

export const metadata: Metadata = { title: "Staff workspace | Recruiter AI" }

export default function StaffPage() {
  return (
    <Shell staff>
      <StaffWorkspace />
    </Shell>
  )
}
