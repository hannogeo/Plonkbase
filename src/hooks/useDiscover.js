import { useState, useEffect } from 'react'
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { getUserProfile } from '../lib/users'

export function useDiscover() {
  const [users, setUsers] = useState([])
  const [collections, setCollections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const usersSnap = await getDocs(
          query(collection(db, 'users'), where('profileVisibility', '==', 'public'))
        )

        const listedUsers = await Promise.all(
          usersSnap.docs.map(async (d) => {
            const u = { uid: d.id, ...d.data() }
            if (!u.username) return null
            try {
              const nameSnap = await getDoc(doc(db, 'usernames', u.username.toLowerCase()))
              return nameSnap.exists() && nameSnap.data().uid === u.uid ? u : null
            } catch {
              return null
            }
          })
        )
        const publicUsers = listedUsers.filter(Boolean)

        // Public profiles can be discovered without the index; the index is
        // still needed for public collections owned by private profiles.
        const directResults = await Promise.allSettled(
          publicUsers.map(async (u) => {
            const snap = await getDocs(
              query(collection(db, 'users', u.uid, 'collections'), where('visibility', '==', 'public'))
            )
            return snap.docs
              .filter((d) => !d.data().deletedAt)
              .map((d) => ({
                id: d.id,
                ...d.data(),
                ownerUid: u.uid,
                ownerUsername: u.username,
                ownerPrivate: false,
              }))
          })
        )

        const indexSnap = await getDocs(collection(db, 'publicCollections'))
        const indexResults = await Promise.allSettled(indexSnap.docs.map(async (entry) => {
          const { ownerUid, collectionId, ownerPrivate } = entry.data()
          if (!ownerUid || !collectionId) return null

          const colSnap = await getDoc(doc(db, 'users', ownerUid, 'collections', collectionId))
          if (!colSnap.exists()) return null
          const data = colSnap.data()
          if (data.visibility !== 'public' || data.deletedAt) return null

          let ownerProfile = null
          let isPrivate = ownerPrivate === true
          if (!isPrivate) {
            ownerProfile = await getUserProfile(ownerUid)
            // A stale index flag must not hide a public collection. If the
            // profile cannot be read, treat it as private and use the UID.
            isPrivate = !ownerProfile || ownerProfile.profileVisibility === 'private'
          }
          return {
            id: collectionId,
            ...data,
            ownerUid,
            ownerUsername: isPrivate ? ownerUid : ownerProfile.username,
            ownerPrivate: isPrivate,
          }
        }))

        const discovered = new Map()
        for (const result of directResults) {
          if (result.status !== 'fulfilled') continue
          for (const item of result.value) {
            discovered.set(`${item.ownerUid}_${item.id}`, item)
          }
        }
        for (const result of indexResults) {
          if (result.status !== 'fulfilled' || !result.value) continue
          discovered.set(`${result.value.ownerUid}_${result.value.id}`, result.value)
        }

        if (!active) return
        setUsers(publicUsers)
        setCollections([...discovered.values()])
        setError(false)
        setLoading(false)
      } catch {
        if (!active) return
        setError(true)
        setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])

  return { users, collections, loading, error }
}
