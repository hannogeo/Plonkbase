import { useState, useEffect, useRef } from 'react'
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  writeBatch,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  updateDoc,
  increment,
  getDoc,
  getDocs,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { getUserByPathSegment, getUserProfile, normalizeVisibility } from '../lib/users'

const MAX_COLLECTIONS = 10
const MAX_METAS = 1000
export const MAX_DESCRIPTION = 300
const ORDER_STEP = 1024
const MIN_ORDER_GAP = 0.000001
const BATCH_SIZE = 450

function isDraft(meta) {
  return meta?.draft === true
}

export function publicMetaCount(collection) {
  if (typeof collection?.publishedMetaCount === 'number') return collection.publishedMetaCount
  return collection?.metaCount || 0
}

export function publicCollectionIndexId(ownerUid, collectionId) {
  return `${ownerUid}_${collectionId}`
}

export function normalizeDescription(value) {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  return trimmed ? trimmed.slice(0, MAX_DESCRIPTION) : null
}

async function publicIndexProfileData(userId) {
  const profile = await getUserProfile(userId)
  return { ownerPrivate: normalizeVisibility(profile?.profileVisibility) === 'private' }
}

function metaTime(value) {
  if (!value) return 0
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (value instanceof Date) return value.getTime()
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function sortMetas(docs) {
  return docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((a, b) => {
      const ao = Number.isFinite(a.order) ? a.order : Number.MAX_SAFE_INTEGER
      const bo = Number.isFinite(b.order) ? b.order : Number.MAX_SAFE_INTEGER
      if (ao !== bo) return ao - bo
      return metaTime(a.createdAt) - metaTime(b.createdAt)
    })
}

async function loadMetaDocs(userId, collectionId, { publicOnly = false } = {}) {
  const base = collection(db, 'users', userId, 'collections', collectionId, 'metas')
  const snapshot = await getDocs(publicOnly ? query(base, where('draft', '==', false)) : base)
  return sortMetas(snapshot.docs)
}

async function migrateLegacyDrafts(userId, collectionId, metas) {
  const legacy = metas.filter((meta) => typeof meta.draft !== 'boolean')
  if (legacy.length === 0) return metas
  await commitUpdates(legacy.map((meta) => ({
    ref: doc(db, 'users', userId, 'collections', collectionId, 'metas', meta.id),
    data: { draft: false },
  })))
  return metas.map((meta) => typeof meta.draft === 'boolean' ? meta : { ...meta, draft: false })
}

async function migrateMetaState(userId, collectionId) {
  const colRef = doc(db, 'users', userId, 'collections', collectionId)
  const [colSnap, rawMetas] = await Promise.all([
    getDoc(colRef),
    loadMetaDocs(userId, collectionId),
  ])
  const metas = await migrateLegacyDrafts(userId, collectionId, rawMetas)
  if (colSnap.exists()) {
    const data = colSnap.data()
    if (data.draftsMigrated !== true || typeof data.publishedMetaCount !== 'number') {
      await updateDoc(colRef, {
        draftsMigrated: true,
        publishedMetaCount: metas.filter((meta) => !isDraft(meta)).length,
      })
    }
  }
  return metas
}

async function ensurePublicCollectionIndex(userId, collection) {
  const collectionId = collection.id || collection.collectionId
  if (collection.visibility !== 'public' || collection.deletedAt || !collectionId) return
  await setDoc(doc(db, 'publicCollections', publicCollectionIndexId(userId, collectionId)), {
    ownerUid: userId,
    collectionId,
    ...await publicIndexProfileData(userId),
  }, { merge: true })
}

async function migrateCollectionState(userId, collection) {
  const collectionId = collection.id || collection.collectionId
  await migrateMetaState(userId, collectionId)
  await ensurePublicCollectionIndex(userId, collection)
}

async function commitUpdates(updates) {
  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const batch = writeBatch(db)
    for (const { ref, data } of updates.slice(i, i + BATCH_SIZE)) {
      batch.update(ref, data)
    }
    await batch.commit()
  }
}

async function normalizeOrders(userId, collectionId, metas) {
  const needsRebalance = metas.some((meta, i) => (
    !Number.isFinite(meta.order)
    || (i > 0 && meta.order - metas[i - 1].order < MIN_ORDER_GAP)
  ))
  if (!needsRebalance) return metas

  const updates = metas.map((meta, i) => ({
    ref: doc(db, 'users', userId, 'collections', collectionId, 'metas', meta.id),
    data: { order: i * ORDER_STEP },
  }))
  await commitUpdates(updates)
  return metas.map((meta, i) => ({ ...meta, order: i * ORDER_STEP }))
}

function rankForPosition(metas, position) {
  const found = metas.findIndex((meta) => meta.id === position)
  const insertAt = position === 'start'
    ? 0
    : position === 'end' || !position
      ? metas.length
      : found < 0 ? metas.length : found
  const before = metas[insertAt - 1]
  const after = metas[insertAt]
  if (!before) return (after?.order ?? 0) - ORDER_STEP
  if (!after) return before.order + ORDER_STEP
  return (before.order + after.order) / 2
}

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
  const migratedRef = useRef(new Set())

  useEffect(() => {
    migratedRef.current.clear()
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
      const active = all.filter((c) => !c.deletedAt)
      setCollections(active)
      setTrashCollections(all.filter((c) => c.deletedAt))
      setLoading(false)
      setLoaded(true)

      for (const col of active) {
        if (migratedRef.current.has(col.id)) continue
        migratedRef.current.add(col.id)
        migrateCollectionState(userId, col).catch(() => {
          migratedRef.current.delete(col.id)
        })
      }
    })

    return unsubscribe
  }, [userId])

  function isNameTaken(name, excludeId) {
    return collections.some(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== excludeId
    )
  }

  async function createCollection(name, emoji, visibility = 'private', skillLevel = null, region = null, description = '') {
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
      description: normalizeDescription(description),
      createdAt: serverTimestamp(),
      metaCount: 0,
      publishedMetaCount: 0,
      saveCount: 0,
      deletedAt: null,
      draftsMigrated: true,
    })

    if (visibility === 'public') {
      await setDoc(doc(db, 'publicCollections', publicCollectionIndexId(userId, docRef.id)), {
        ownerUid: userId,
        collectionId: docRef.id,
        ...await publicIndexProfileData(userId),
      })
    }

    return docRef.id
  }

  async function renameCollection(collectionId, newName, emoji, visibility, skillLevel = null, region = null, description) {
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
    if (description !== undefined) updates.description = normalizeDescription(description)
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), updates)
    const indexRef = doc(db, 'publicCollections', publicCollectionIndexId(userId, collectionId))
    if (visibility === 'public') {
      await setDoc(indexRef, {
        ownerUid: userId,
        collectionId,
        ...await publicIndexProfileData(userId),
      }, { merge: true })
    } else {
      await deleteDoc(indexRef)
    }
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
    await deleteDoc(doc(db, 'publicCollections', publicCollectionIndexId(userId, collectionId)))
  }

  async function emptyTrash() {
    for (const col of trashCollections) {
      await permanentDeleteCollection(col.id)
    }
  }

  async function getMetas(collectionId) {
    return migrateMetaState(userId, collectionId)
  }

  async function addMeta(collectionId, { text, mapData, examples, streetViewIndex, position, draft }) {
    const colRef = doc(db, 'users', userId, 'collections', collectionId)
    const colDoc = await getDoc(colRef)
    const colData = colDoc.data()

    if (colData.metaCount >= maxMetas) {
      throw new Error(`Maximum of ${maxMetas} metas per collection reached`)
    }

    const metas = await normalizeOrders(
      userId,
      collectionId,
      await migrateMetaState(userId, collectionId)
    )
    const metaRef = doc(collection(db, 'users', userId, 'collections', collectionId, 'metas'))
    await setDoc(metaRef, {
      text,
      mapData: mapData || null,
      examples: examples || null,
      streetViewIndex: streetViewIndex ?? 0,
      createdAt: serverTimestamp(),
      order: rankForPosition(metas, position),
      draft: draft === true,
    })

    await updateDoc(colRef, {
      metaCount: increment(1),
      ...(draft === true ? {} : { publishedMetaCount: increment(1) }),
    })

    return metaRef.id
  }

  async function updateMeta(collectionId, metaId, { text, mapData, examples, streetViewIndex, position, draft }) {
    const all = await migrateMetaState(userId, collectionId)
    const previous = all.find((meta) => meta.id === metaId)
    const updates = {
      text,
      mapData: mapData || null,
      examples: examples || null,
      streetViewIndex: streetViewIndex ?? 0,
    }
    if (draft !== undefined) updates.draft = draft === true
    if (position) {
      const others = await normalizeOrders(
        userId,
        collectionId,
        all.filter((meta) => meta.id !== metaId)
      )
      updates.order = rankForPosition(others, position)
    }
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId, 'metas', metaId), updates)
    if (draft !== undefined && isDraft(previous) !== (draft === true)) {
      await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
        publishedMetaCount: increment(isDraft(previous) ? 1 : -1),
      })
    }
  }

  async function deleteMeta(collectionId, metaId) {
    await migrateMetaState(userId, collectionId)
    const metaRef = doc(db, 'users', userId, 'collections', collectionId, 'metas', metaId)
    const snap = await getDoc(metaRef)
    await deleteDoc(metaRef)
    await updateDoc(doc(db, 'users', userId, 'collections', collectionId), {
      metaCount: increment(-1),
      ...(snap.exists() && snap.data().draft !== true
        ? { publishedMetaCount: increment(-1) }
        : {}),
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

async function findUidByLegacyUsernameLink(collectionName) {
  const snap = await getDocs(collection(db, 'publicCollections'))
  const matches = []
  for (const entry of snap.docs) {
    const data = entry.data()
    if (data.ownerPrivate === true || !data.ownerUid || !data.collectionId) continue
    try {
      const colSnap = await getDoc(doc(db, 'users', data.ownerUid, 'collections', data.collectionId))
      if (!colSnap.exists()) continue
      const col = colSnap.data()
      if (col.visibility !== 'public' || col.deletedAt) continue
      if (col.name.toLowerCase() !== collectionName.toLowerCase()) continue
      matches.push(data.ownerUid)
    } catch {}
  }
  return matches.length === 1 ? matches[0] : null
}

export async function resolveCollectionPath(username, collectionName) {
  let owner = null
  try {
    owner = await getUserByPathSegment(username)
  } catch {}

  const candidates = [owner?.uid, username].filter(Boolean)
  if (!owner) {
    try {
      const legacyUid = await findUidByLegacyUsernameLink(collectionName)
      if (legacyUid) candidates.unshift(legacyUid)
    } catch {}
  }

  const uniqueCandidates = [...new Set(candidates)]
  for (const uid of uniqueCandidates) {
    const snap = await getDocs(query(collection(db, 'users', uid, 'collections')))
    const match = snap.docs.find((d) => {
      const data = d.data()
      return data.name.toLowerCase() === collectionName.toLowerCase()
        && data.visibility === 'public'
        && !data.deletedAt
    })
    if (!match) continue

    let indexData = null
    try {
      const indexSnap = await getDoc(doc(db, 'publicCollections', publicCollectionIndexId(uid, match.id)))
      if (indexSnap.exists()) indexData = indexSnap.data()
    } catch {}

    let ownerProfile = owner?.uid === uid ? owner : null
    if (!ownerProfile) {
      try {
        ownerProfile = await getUserProfile(uid)
      } catch {}
    }
    const ownerPrivate = indexData?.ownerPrivate === true
      || ownerProfile?.profileVisibility === 'private'
      || (!ownerProfile && Boolean(indexData))

    return {
      uid,
      ownerProfile,
      ownerPrivate,
      collectionId: match.id,
      ...match.data(),
    }
  }
  return null
}

export async function loadPublicMetas(uid, collectionId) {
  let migrated = true
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'collections', collectionId))
    migrated = snap.exists() && snap.data().draftsMigrated === true
  } catch {}
  const metas = await loadMetaDocs(uid, collectionId, { publicOnly: migrated })
  return migrated ? metas : metas.filter((meta) => !isDraft(meta))
}
