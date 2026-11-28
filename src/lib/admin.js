import { collection, doc, getDoc, getDocs, updateDoc } from 'firebase/firestore'
import { db } from './firebase'
import { setPhotoURL, setUsername } from './users'

// Admins live in their own top-level collection. The presence of admins/{uid}
// is the single source of truth for the role, both in the UI and in rules.
export async function isAdminUser(uid) {
  if (!uid) return false
  const snap = await getDoc(doc(db, 'admins', uid))
  return snap.exists()
}

export async function getAllUsers() {
  // users/{uid} can be left behind after a rename/deletion. Only show accounts
  // whose current username still resolves through usernames/{usernameLower}.
  const [usersSnap, usernamesSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'usernames')),
  ])

  const uidByUsername = new Map()
  for (const d of usernamesSnap.docs) {
    uidByUsername.set(d.id, d.data().uid)
  }

  return usersSnap.docs
    .map((d) => ({ uid: d.id, ...d.data() }))
    .filter((u) => {
      const names = [u.username, u.usernameLower].filter(Boolean).map((n) => n.toLowerCase())
      return names.some((name) => uidByUsername.get(name) === u.uid)
    })
    .sort((a, b) => (a.usernameLower || '').localeCompare(b.usernameLower || ''))
}

export async function getUserStats(uid) {
  const snap = await getDocs(collection(db, 'users', uid, 'collections'))
  const active = snap.docs.filter((d) => !d.data().deletedAt)
  return {
    collections: active.length,
    metas: active.reduce((sum, d) => sum + (d.data().metaCount || 0), 0),
  }
}

export async function setUserUnlimited(uid, unlimited) {
  await updateDoc(doc(db, 'users', uid), { unlimited: !!unlimited })
}

export async function setUserUsername(uid, username, oldUsernameLower) {
  await setUsername(uid, username, oldUsernameLower)
}

export async function resetUserAvatar(uid) {
  await setPhotoURL(uid, null)
}

export async function setCollectionFeatured(ownerUid, collectionId, featured) {
  await updateDoc(doc(db, 'users', ownerUid, 'collections', collectionId), {
    featured: !!featured,
  })
}
