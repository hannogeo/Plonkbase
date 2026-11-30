import { collection, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'

export async function getUserProfile(uid) {
  try {
    const snap = await getDoc(doc(db, 'users', uid))
    return snap.exists() ? snap.data() : null
  } catch {
    return null
  }
}

export async function getUserUid(usernameLower) {
  try {
    const snap = await getDoc(doc(db, 'usernames', usernameLower))
    return snap.exists() ? snap.data().uid : null
  } catch {
    // Private usernames are unreadable to non-owners. Treat that as a miss so
    // profile URLs 404 instead of leaking the name.
    return null
  }
}

export async function isUsernameTaken(usernameLower, ownUid) {
  try {
    const snap = await getDoc(doc(db, 'usernames', usernameLower))
    return snap.exists() && snap.data().uid !== ownUid
  } catch {
    // A private username lookup is denied to other users, so it is taken.
    return true
  }
}

export function normalizeVisibility(value) {
  return value === 'private' ? 'private' : 'public'
}

async function syncPublicIndexOwnerPrivate(uid, ownerPrivate) {
  const snap = await getDocs(query(collection(db, 'publicCollections'), where('ownerUid', '==', uid)))
  if (snap.empty) return
  const batch = writeBatch(db)
  for (const d of snap.docs) batch.update(d.ref, { ownerPrivate: !!ownerPrivate })
  await batch.commit()
}

export async function ensureProfileVisibility(uid) {
  const profile = await getUserProfile(uid)
  if (!profile) return null
  const visibility = normalizeVisibility(profile.profileVisibility)
  if (profile.profileVisibility === visibility) return profile
  await setDoc(doc(db, 'users', uid), { profileVisibility: visibility }, { merge: true })
  await syncPublicIndexOwnerPrivate(uid, visibility === 'private')
  return { ...profile, profileVisibility: visibility }
}

export async function getUserByUsername(username) {
  const lower = (username || '').toLowerCase()
  const uid = await getUserUid(lower)
  if (!uid) return null
  const profile = await getUserProfile(uid)
  if (!profile) return null
  return { uid, ...profile }
}

// Public collections owned by a private profile use the UID in the URL so the
// real username never appears in a shareable link.
export function collectionOwnerSegment(profile) {
  if (!profile) return null
  return normalizeVisibility(profile.profileVisibility) === 'private' ? profile.uid : profile.username
}

// Resolves the first URL segment of a collection path: a username, or a UID
// for collections owned by a private profile.
export async function getUserByPathSegment(segment) {
  if (!segment) return null
  const uid = await getUserUid(segment.toLowerCase())
  if (uid) {
    const profile = await getUserProfile(uid)
    return profile ? { uid, ...profile } : null
  }
  const profile = await getUserProfile(segment)
  return profile ? { uid: segment, ...profile } : null
}

// Create the whole profile in one batch so signup can't leave a half-made account.
export async function createProfile(uid, { username, country = null }) {
  const usernameLower = username.toLowerCase()

  if (await isUsernameTaken(usernameLower, uid)) {
    throw new Error('Username is already taken')
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), {
    username,
    usernameLower,
    profileVisibility: 'public',
    country: country || null,
  })
  batch.set(doc(db, 'usernames', usernameLower), { uid })
  await batch.commit()
}

export async function setBio(uid, bio) {
  await setDoc(doc(db, 'users', uid), { bio: bio || null }, { merge: true })
}

export async function setCountry(uid, country) {
  await setDoc(doc(db, 'users', uid), { country: country || null }, { merge: true })
}

export async function setProfileVisibility(uid, visibility) {
  const normalized = normalizeVisibility(visibility)
  await setDoc(doc(db, 'users', uid), { profileVisibility: normalized }, { merge: true })
  await syncPublicIndexOwnerPrivate(uid, normalized === 'private')
}

export async function setUsername(uid, username, oldUsernameLower) {
  const usernameLower = username.toLowerCase()

  if (await isUsernameTaken(usernameLower, uid)) {
    throw new Error('Username is already taken')
  }

  const batch = writeBatch(db)
  if (oldUsernameLower && oldUsernameLower !== usernameLower) {
    batch.delete(doc(db, 'usernames', oldUsernameLower))
  }
  batch.set(doc(db, 'users', uid), { username, usernameLower }, { merge: true })
  batch.set(doc(db, 'usernames', usernameLower), { uid })
  await batch.commit()

  // Keep the login pointer in sync, but don't fail a rename if the newer rules
  // haven't been pasted into the console yet.
  try {
    const loginBatch = writeBatch(db)
    if (oldUsernameLower && oldUsernameLower !== usernameLower) {
      loginBatch.delete(doc(db, 'loginUsernames', oldUsernameLower))
    }
    loginBatch.set(doc(db, 'loginUsernames', usernameLower), { uid })
    await loginBatch.commit()
  } catch (err) {
    console.warn('Username login pointer could not be updated', err)
  }

  const profile = await getUserProfile(uid)
  await syncPublicIndexOwnerPrivate(uid, normalizeVisibility(profile?.profileVisibility) === 'private')
}

export async function setPhotoURL(uid, url) {
  await setDoc(doc(db, 'users', uid), { photoURL: url || null }, { merge: true })
}

export async function setLinks(uid, links) {
  await setDoc(doc(db, 'users', uid), { links: links || {} }, { merge: true })
}

export async function setOnboarded(uid) {
  await setDoc(doc(db, 'users', uid), { onboarded: true }, { merge: true })
}
