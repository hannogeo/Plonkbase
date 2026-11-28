import { doc, getDoc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore'
import { db } from './firebase'

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? snap.data() : null
}

export async function getUserUid(usernameLower) {
  const snap = await getDoc(doc(db, 'usernames', usernameLower))
  return snap.exists() ? snap.data().uid : null
}

export async function getUserByUsername(username) {
  const lower = (username || '').toLowerCase()
  const uid = await getUserUid(lower)
  if (!uid) return null
  const profile = await getUserProfile(uid)
  if (!profile) return null
  return { uid, ...profile }
}

// Create the whole profile in one batch so signup can't leave a half-made account.
export async function createProfile(uid, { username, avatarColor, country = null }) {
  const usernameLower = username.toLowerCase()

  const existing = await getUserUid(usernameLower)
  if (existing && existing !== uid) {
    throw new Error('Username is already taken')
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), {
    username,
    usernameLower,
    avatarColor,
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
  await setDoc(doc(db, 'users', uid), { profileVisibility: visibility }, { merge: true })
}

export async function setUsername(uid, username, oldUsernameLower) {
  const usernameLower = username.toLowerCase()

  const existing = await getUserUid(usernameLower)
  if (existing && existing !== uid) {
    throw new Error('Username is already taken')
  }

  if (oldUsernameLower && oldUsernameLower !== usernameLower) {
    await deleteDoc(doc(db, 'usernames', oldUsernameLower)).catch(() => {})
  }

  await setDoc(doc(db, 'users', uid), { username, usernameLower }, { merge: true })
  await setDoc(doc(db, 'usernames', usernameLower), { uid })
}

export async function setAvatarColor(uid, color) {
  await setDoc(doc(db, 'users', uid), { avatarColor: color }, { merge: true })
}
