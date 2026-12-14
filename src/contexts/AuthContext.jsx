import { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../services/firebaseClient'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [adminProfile, setAdminProfile] = useState(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false)
      return () => {}
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)
      if (!firebaseUser || firebaseUser.isAnonymous) {
        setAdminProfile(null)
        setLoading(false)
        return
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid))
        if (adminSnap.exists() && adminSnap.data().isActive === true) {
          setAdminProfile({ id: adminSnap.id, ...adminSnap.data() })
        } else {
          setAdminProfile(null)
        }
      } catch {
        setAdminProfile(null)
      } finally {
        setLoading(false)
      }
    })

    return () => unsub()
  }, [])

  const loginAdmin = async (email, password) => {
    if (!auth || !db) throw new Error('Firebase is not configured.')
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
    const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid))
    if (!adminSnap.exists() || adminSnap.data().isActive !== true) {
      await signOut(auth)
      throw new Error(
        'Access denied: this account is not registered as an active Super Admin in Firestore (admins collection).'
      )
    }
    const profile = { id: adminSnap.id, ...adminSnap.data() }
    setAdminProfile(profile)
    return profile
  }

  const logout = async () => {
    if (!auth) return
    await signOut(auth)
    setAdminProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        adminProfile,
        isAdmin: Boolean(adminProfile?.isActive),
        loading,
        loginAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

