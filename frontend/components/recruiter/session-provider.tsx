"use client"

import { useState, useSyncExternalStore } from "react"
import { QueryClientProvider, useQuery } from "@tanstack/react-query"
import { getCurrentRecruiter } from "@/lib/auth-api"
import { makeQueryClient } from "@/lib/query-client"
import { readSession, sessionSnapshot, subscribeToSession } from "@/lib/session"

export function RecruiterSessionProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const { session } = useRecruiterSession()
  return (
    <SessionQueryClient key={session?.token}>{children}</SessionQueryClient>
  )
}

function SessionQueryClient({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeQueryClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export function useRecruiterSession() {
  const snapshot = useSyncExternalStore(
    subscribeToSession,
    sessionSnapshot,
    () => undefined
  )
  return {
    loading: snapshot === undefined,
    session: snapshot ? readSession() : null,
  }
}

export function useRecruiterAccount(token?: string) {
  return useQuery({
    queryKey: ["staff-account", token],
    queryFn: token ? () => getCurrentRecruiter(token) : undefined,
    enabled: Boolean(token),
    retry: false,
  })
}
