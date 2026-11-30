import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './firebase'

// Username login needs the Auth email, which the client SDK can't look up by
// UID. We store an email encrypted with a key derived from the user's password.
// The ciphertext lives in a public doc, but it is useless without the password.
const VERSION = 1
const ITERATIONS = 250000
const SALT_BYTES = 16
const IV_BYTES = 12
const KEY_BITS = 512
const AES_KEY_BYTES = 32

function toBase64(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value) {
  const binary = atob(value)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

async function deriveKeys(password, salt) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    KEY_BITS
  )
  const derived = new Uint8Array(bits)
  return {
    aesKeyBytes: derived.slice(0, AES_KEY_BYTES),
    verifier: derived.slice(AES_KEY_BYTES),
  }
}

async function importAesKey(keyBytes) {
  return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export async function ensureLoginUsername(uid, username) {
  const name = (username || '').trim().toLowerCase()
  if (!uid || !name) return
  const ref = doc(db, 'loginUsernames', name)
  const snap = await getDoc(ref)
  if (!snap.exists()) await setDoc(ref, { uid })
}

export async function getLoginKey(uid) {
  try {
    const snap = await getDoc(doc(db, 'loginKeys', uid))
    return snap.exists() ? snap.data() : null
  } catch {
    return null
  }
}

export async function createLoginAccess({ uid, email, password }) {
  if (!uid || !email || !password) return
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const { aesKeyBytes, verifier } = await deriveKeys(password, salt)
  const key = await importAesKey(aesKeyBytes)
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(email)
  )
  await setDoc(doc(db, 'loginKeys', uid), {
    version: VERSION,
    salt: toBase64(salt),
    iv: toBase64(iv),
    encryptedEmail: toBase64(new Uint8Array(encrypted)),
    verifier: toBase64(verifier),
  })
}

export async function ensureLoginAccess({ uid, email, password }) {
  const existing = await getLoginKey(uid)
  if (existing?.version === VERSION && existing.salt && existing.verifier) {
    try {
      const { aesKeyBytes, verifier } = await deriveKeys(password, fromBase64(existing.salt))
      if (bytesEqual(verifier, fromBase64(existing.verifier))) return
    } catch {
      // Fall through and rebuild the alias with the password just used.
    }
  }
  await createLoginAccess({ uid, email, password })
}

export async function getEmailForUsername(username, password) {
  const name = (username || '').trim().toLowerCase()
  if (!name) throw new Error('Enter your email or username')

  let uid = null
  try {
    const snap = await getDoc(doc(db, 'loginUsernames', name))
    if (snap.exists()) uid = snap.data().uid
  } catch {
    // Private profiles can't be looked up here; treat it as not set up.
  }
  if (!uid) {
    const error = new Error('Username login is not set up for this account yet. Log in with your email once.')
    error.code = 'login/username-not-set-up'
    throw error
  }

  const loginKey = await getLoginKey(uid)
  if (!loginKey || loginKey.version !== VERSION) {
    const error = new Error('Username login is not set up for this account yet. Log in with your email once.')
    error.code = 'login/username-not-set-up'
    throw error
  }

  let email = null
  try {
    const { aesKeyBytes, verifier } = await deriveKeys(password, fromBase64(loginKey.salt))
    if (!bytesEqual(verifier, fromBase64(loginKey.verifier))) {
      const error = new Error('Wrong password')
      error.code = 'auth/invalid-credential'
      throw error
    }
    const key = await importAesKey(aesKeyBytes)
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(loginKey.iv) },
      key,
      fromBase64(loginKey.encryptedEmail)
    )
    email = new TextDecoder().decode(decrypted)
  } catch (err) {
    if (err.code === 'auth/invalid-credential') throw err
    const error = new Error('Wrong password')
    error.code = 'auth/invalid-credential'
    throw error
  }

  return { email, uid }
}
