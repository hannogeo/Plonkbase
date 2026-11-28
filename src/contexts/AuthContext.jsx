import { createContext, useContext, useState, useEffect } from 'react'
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { getUserProfile } from '../lib/users'
import { isAdminUser } from '../lib/admin'

const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u)
      setLoading(true)
      if (!u) {
        if (active) {
          setUserProfile(null)
          setIsAdmin(false)
          setLoading(false)
        }
        return
      }
      try {
        const [profile, admin] = await Promise.all([
          getUserProfile(u.uid),
          isAdminUser(u.uid),
        ])
        if (active) {
          setUserProfile(profile)
          setIsAdmin(admin)
        }
      } catch {
        if (active) {
          setUserProfile(null)
          setIsAdmin(false)
        }
      } finally {
        if (active) setLoading(false)
      }
    })
    return () => { active = false; unsubscribe() }
  }, [])

  async function signup(email, password) {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    setUser(cred.user)
    setUserProfile(null)
    setIsAdmin(false)
    setLoading(false)
    return cred
  }

  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password)
    const admin = await isAdminUser(cred.user.uid)
    const profile = admin ? null : await getUserProfile(cred.user.uid)
    setUser(cred.user)
    setUserProfile(profile)
    setIsAdmin(admin)
    setLoading(false)
    return { isAdmin: admin }
  }

  function logout() {
    setUser(null)
    setUserProfile(null)
    setIsAdmin(false)
    return signOut(auth)
  }

  const value = { user, userProfile, setUserProfile, isAdmin, loading, signup, login, logout }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
