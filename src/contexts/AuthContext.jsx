import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { createProfile, getUserProfile, ensureProfileVisibility } from '../lib/users'
import { createLoginAccess, ensureLoginAccess, ensureLoginUsername, getEmailForUsername } from '../lib/loginAlias'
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
  const signingUpRef = useRef(false)

  async function loadProfile(uid) {
    const profile = await getUserProfile(uid)
    if (!profile) return null
    // Older profiles can be missing profileVisibility. Write the default so
    // the UI and Firestore rules agree on who is public.
    return await ensureProfileVisibility(uid) || profile
  }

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
          loadProfile(u.uid),
          isAdminUser(u.uid),
        ])
        if (active && !signingUpRef.current) {
          setUserProfile(profile)
          setIsAdmin(admin)
        }
      } catch {
        if (active && !signingUpRef.current) {
          setUserProfile(null)
          setIsAdmin(false)
        }
      } finally {
        if (active && !signingUpRef.current) setLoading(false)
      }
    })
    return () => { active = false; unsubscribe() }
  }, [])

  async function signup(email, password, profileData) {
    signingUpRef.current = true
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      await createProfile(cred.user.uid, profileData)
      // Enable username login in the background. If the rules haven't been
      // pasted yet, signup still succeeds and the first email login retries.
      try {
        await ensureLoginUsername(cred.user.uid, profileData?.username)
        await createLoginAccess({ uid: cred.user.uid, email, password })
      } catch (err) {
        console.warn('Username login could not be enabled yet', err)
      }
      const [profile, admin] = await Promise.all([
        loadProfile(cred.user.uid),
        isAdminUser(cred.user.uid),
      ])
      setUser(cred.user)
      setUserProfile(profile)
      setIsAdmin(admin)
      setLoading(false)
      return cred
    } finally {
      signingUpRef.current = false
    }
  }

  async function login(identifier, password) {
    const value = (identifier || '').trim()
    let email = value
    if (!value.includes('@')) {
      const resolved = await getEmailForUsername(value, password)
      email = resolved.email
    }

    const cred = await signInWithEmailAndPassword(auth, email, password)
    const [profile, admin] = await Promise.all([
      getUserProfile(cred.user.uid),
      isAdminUser(cred.user.uid),
    ])
    // Older accounts get username login the first time they sign in by email.
    try {
      await ensureLoginUsername(cred.user.uid, profile?.username)
      await ensureLoginAccess({ uid: cred.user.uid, email, password })
    } catch (err) {
      console.warn('Username login could not be enabled yet', err)
    }
    setUser(cred.user)
    setUserProfile(profile)
    setIsAdmin(admin)
    setLoading(false)
    return cred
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
