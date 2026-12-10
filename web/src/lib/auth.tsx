import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { refresh, setSignedOutHandler, signIn, signOut, type User } from './api'

interface Auth {
  user: User | null; ready: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  has: (...roles: string[]) => boolean
}
const AuthContext = createContext<Auth>(null!)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setSignedOutHandler(() => setUser(null))
    refresh().then(setUser).catch(() => {}).finally(() => setReady(true))
  }, [])

  const value: Auth = {
    user, ready,
    login: async (email, password) => setUser(await signIn(email, password)),
    logout: async () => { await signOut(); setUser(null) },
    has: (...roles) => !!user && roles.some(r => user.roles.includes(r)),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
