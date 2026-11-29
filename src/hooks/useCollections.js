import { useState, useEffect } from 'react'
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  updateDoc,
  increment,
  getDoc,
  getDocs,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { getUserByPathSegment } from '../lib/users'

const MAX_COLLECTIONS = 5
const MAX_METAS = 1000

// Unlimited status is managed by an admin in users/{uid}.unlimited.
export function effectiveLimits(unlimited) {
  return {
    maxCollections: unlimited ? Infinity : MAX_COLLECTIONS,
    maxMetas: unlimited ? Infinity : MAX_METAS,
  }
}

function requirePublicDetails(visibility, skillLevel, region) {
  if (visibility === 'public' && (!skillLevel || !region)) {
    throw new Error('Public collections need a skill level and a region')
  }
}

export function useCollections(userId, { unlimited = false } = {}) {
  const { maxCollections, maxMetas } = effectiveLimits(unlimited)
  const [collections, setCollections] = useState([])
  const [trashCollections, setTrashCollections] = useState([])
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!userId) {
      setCollections([])
      setTrashCollections([])
      setLoading(false)
      setLoaded(false)
      return
    }

    setLoading(true)
    setLoaded(false)

    const q = query(
      collection(db, 'users', userId, 'collections'),
      orderBy('createdAt', 'desc')
    )

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const all = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      setCollections(all.filter((c) => !c.deletedAt))
      setTrashCollections(all.filter((c) => c.deletedAt))
      setLoading(false)
      setLoaded(true)
    })

    return unsubscribe
  }, [userId])

  function isNameTaken(name, excludeId) {
    return collections.some(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== excludeId
    )
  }

  async function createCollection(name, emoji, visibility = 'private', skillLevel = null, region = null) {
    const activeCount = collections.length
    if (activeCount >= maxCollections) {
      throw new Error(`Maximum of ${maxCollections} collections reached`)
    }
    if (isNameTaken(name)) {
      throw new Error('A collection with this name already exists')
    }
    requirePublicDetails(visibility, skillLevel, region)

    const docRef = await addDoc(collection(db, 'users', userId, 'collections'), {
      name,
      emoji: emoji || null,
      visibility,
      skillLevel: skillLevel || null,
      region: region || null,
      createdAt: serverTimestamp(),
      metaCount: 0,
      saveCount: 0,
      deletedAt: null,
    })

    return docRef.id
  }

  async function renameCollection(collectionId, newName, emoji, visibility, skillLevel = null, region = null) {
    if (isNameTaken(newName, collectionId)) {
      throw new Error('A collection with this name already exists')
    }
    requirePublicDetails(visibility, skillLevel, region)
    const updates = {
      name: newName,
      skillLevel: skillLevel || null,
      region: region || null,
    }
    if (emoji !== undefined) updates.emoji = emoji || null
    if (visibility !== undefined) updates.visibility = visibility
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), updates)
  }

  async function updateEmoji(collectionId, emoji) {
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      emoji: emoji || null,
    })
  }

  async function togglePin(collectionId) {
    const col = collections.find((c) => c.id === collectionId)
    if (!col) return
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      pinned: !col.pinned,
    })
  }

  async function softDeleteCollection(collectionId) {
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      deletedAt: serverTimestamp(),
    })
  }

  async function restoreCollection(collectionId) {
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      deletedAt: null,
    })
  }

  async function permanentDeleteCollection(collectionId) {
    const metasSnap = await getDocs(collection(db, 'users', userId, 'collections', collectionId, 'metas'))

    for (const metaDoc of metasSnap.docs) {
      await deleteDoc(doc(db, 'users', userId, 'collections', collectionId, 'metas', metaDoc.id))
    }

    await deleteDoc(doc(db, 'users', userId, 'collections', collectionId))
  }

  async function emptyTrash() {
    for (const col of trashCollections) {
      await permanentDeleteCollection(col.id)
    }
  }

  async function getMetas(collectionId) {
    const q = query(
      collection(db, 'users', userId, 'collections', collectionId, 'metas'),
      orderBy('order', 'asc')
    )

    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
  }

  async function addMeta(collectionId, { text, mapData, examples, streetViewIndex }) {
    const colDoc = await getDoc(doc(db, 'users', userId, 'collections', collectionId))
    const colData = colDoc.data()

    if (colData.metaCount >= maxMetas) {
      throw new Error(`Maximum of ${maxMetas} metas per collection reached`)
    }

    const metaRef = await addDoc(
      collection(db, 'users', userId, 'collections', collectionId, 'metas'),
      {
        text,
        mapData: mapData || null,
        examples: examples || null,
        streetViewIndex: streetViewIndex ?? 0,
        createdAt: serverTimestamp(),
        order: colData.metaCount,
      }
    )

    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      metaCount: increment(1),
    })

    return metaRef.id
  }

  async function updateMeta(collectionId, metaId, { text, mapData, examples, streetViewIndex }) {
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId, 'metas', metaId), {
      text,
      mapData: mapData || null,
      examples: examples || null,
      streetViewIndex: streetViewIndex ?? 0,
    })
  }

  async function deleteMeta(collectionId, metaId) {
    await deleteDoc(doc(db, 'users', userId, 'collections', collectionId, 'metas', metaId))
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      metaCount: increment(-1),
    })
  }

  return {
    collections,
    trashCollections,
    loading,
    loaded,
    createCollection,
    renameCollection,
    updateEmoji,
    togglePin,
    softDeleteCollection,
    restoreCollection,
    permanentDeleteCollection,
    emptyTrash,
    getMetas,
    addMeta,
    updateMeta,
    deleteMeta,
    maxCollections,
    maxMetas,
  }
}

export async function resolveCollectionPath(username, collectionName) {
  const owner = await getUserByPathSegment(username)
  if (!owner) return null

  const q = query(collection(db, 'users', owner.uid, 'collections'))
  const snap = await getDocs(q)

  const match = snap.docs.find((d) => {
    const data = d.data()
    return data.name.toLowerCase() === collectionName.toLowerCase()
      && data.visibility === 'public'
      && !data.deletedAt
  })
  if (!match) return null

  return { uid: owner.uid, ownerProfile: owner, collectionId: match.id, ...match.data() }
}

export async function loadPublicMetas(uid, collectionId) {
  const q = query(
    collection(db, 'users', uid, 'collections', collectionId, 'metas'),
    orderBy('order', 'asc')
  )
  const snapshot = await getDocs(q)
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
}
