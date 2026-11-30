import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useCollections, resolveCollectionPath, loadPublicMetas } from '../hooks/useCollections'
import { useParams, useNavigate, useLocation, Navigate, Link } from 'react-router-dom'
import MetaCard from '../components/collection/MetaCard'
import MetaFormModal from '../components/collection/MetaFormModal'
import EmojiPicker from '../components/dashboard/EmojiPicker'
import CollectionSettings from '../components/dashboard/CollectionSettings'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { ArrowLeft } from '../components/ui/Arrow'
import { usePageMeta } from '../lib/seo'
import { getRegion } from '../lib/regions'
import { areasText } from '../lib/geo'
import { useSavedCollections } from '../hooks/useSavedCollections'
import Flag from '../components/ui/Flag'

const SKILL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export default function Collection() {
  const { username, collectionName } = useParams()
  const { user, userProfile, loading: authLoading } = useAuth()
  const { getMetas, addMeta, updateMeta, deleteMeta, updateEmoji, renameCollection, collections: ownerCollections, loading: collectionsLoading, loaded: collectionsLoaded, maxMetas } = useCollections(user?.uid, { unlimited: !!userProfile?.unlimited })
  const { isSaved, saveCollection, unsaveCollection } = useSavedCollections(user?.uid)

  const [metas, setMetas] = useState([])
  const [metasLoading, setMetasLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [editingMeta, setEditingMeta] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [renameEmoji, setRenameEmoji] = useState('')
  const [renameVisibility, setRenameVisibility] = useState('private')
  const [renameError, setRenameError] = useState('')
  const [renameSkillLevel, setRenameSkillLevel] = useState(null)
  const [renameRegion, setRenameRegion] = useState(null)
  const [renameDescription, setRenameDescription] = useState('')
  const [publicCollection, setPublicCollection] = useState(null)
  const [ownerPrivate, setOwnerPrivate] = useState(false)
  const [search, setSearch] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const publicLoadAttempted = useRef(false)

  const ownerUsername = userProfile?.username?.toLowerCase()
  const urlUsername = username?.toLowerCase()
  const isOwnProfile = !!user && (urlUsername === ownerUsername || username === user.uid)

  const ownerMatch = isOwnProfile
    ? (ownerCollections?.find(
        (c) => c.name.toLowerCase() === collectionName?.toLowerCase()
      ) || null)
    : null
  const collection = ownerMatch || publicCollection

  const isViewOnly = !user || (user && !collection)
  const ownerName = ownerMatch
    ? userProfile?.username
    : (collection?.ownerProfile?.username || username)
  const hideOwner = ownerPrivate && !ownerMatch
  const ownerLabel = hideOwner ? 'Private profile' : ownerName

  const region = collection?.region ? getRegion(collection.region) : null
  usePageMeta({
    title: collection ? `${collection.name} | Plonkbase` : 'Plonkbase',
    description: collection
      ? `${hideOwner ? '' : `${ownerName}'s `}${collection.name} collection - GeoGuessr metas${region ? ` for ${region.name}` : ''}${collection.skillLevel ? ` (${collection.skillLevel})` : ''}.`
      : 'View this Plonkbase collection.',
    noindex: isViewOnly && user,
  })

  // A private owner's collection URLs use the UID, never the username.
  useEffect(() => {
    if (!user || !userProfile || userProfile.profileVisibility !== 'private') return
    if (username?.toLowerCase() !== userProfile.username?.toLowerCase()) return
    navigate(`/${user.uid}/${collectionName}`, { replace: true })
  }, [user, userProfile, username, collectionName, navigate])

  useEffect(() => {
    if (authLoading) return
    if (user && !userProfile) return

    if (user && !isOwnProfile) {
      if (!publicLoadAttempted.current) {
        publicLoadAttempted.current = true
        loadPublic()
      }
      return
    }

    if (user && isOwnProfile && collectionsLoaded) {
      const found = ownerCollections.find(
        (c) => c.name.toLowerCase() === collectionName?.toLowerCase()
      )

      if (found) {
        let cancelled = false
        async function load() {
          try {
            const data = await getMetas(found.id)
            if (!cancelled) setMetas(data)
          } catch {
            if (!cancelled) setNotFound(true)
          }
          if (!cancelled) setMetasLoading(false)
        }
        load()
        return () => { cancelled = true }
      }

      if (!publicLoadAttempted.current) {
        publicLoadAttempted.current = true
        loadPublic()
        return
      }
    }

    if (!user && !authLoading && !publicLoadAttempted.current) {
      publicLoadAttempted.current = true
      loadPublic()
    }
  }, [user, authLoading, collectionsLoaded, ownerCollections, collectionName, isOwnProfile])

  async function loadPublic() {
    try {
      const result = await resolveCollectionPath(username, collectionName)
      if (!result || result.visibility !== 'public') {
        setNotFound(true)
        setMetasLoading(false)
        return
      }
      setPublicCollection(result)
      const data = await loadPublicMetas(result.uid, result.collectionId)
      const ownerIsPrivate = result.ownerPrivate === true || result.ownerProfile?.profileVisibility === 'private'
      if (ownerIsPrivate && username !== result.uid) {
        navigate(`/${result.uid}/${collectionName}`, { replace: true })
      }
      setOwnerPrivate(ownerIsPrivate)
      setMetas(data)
      setMetasLoading(false)
    } catch {
      setNotFound(true)
      setMetasLoading(false)
    }
  }

  if (authLoading) return <LoadingSpinner />
  if (notFound) return <Navigate to="/404" />
  if (metasLoading) return <LoadingSpinner />
  if (!collection) return <Navigate to="/404" />

  const collectionId = collection.collectionId || collection.id
  const ownerId = collection.uid

  async function handleSaveToggle() {
    setSaveError('')
    if (isSaved(ownerId, collectionId)) {
      try {
        await unsaveCollection(ownerId, collectionId)
      } catch {
        setSaveError('Could not remove from saved collections.')
      }
      return
    }
    setSaving(true)
    try {
      await saveCollection({
        ownerUid: ownerId,
        ownerUsername: ownerPrivate ? ownerId : ownerName,
        ownerPrivate,
        collectionId,
        collection,
      })
    } catch {
      setSaveError('Could not save this collection. Please try again.')
    }
    setSaving(false)
  }

  function scrollToMeta(id) {
    setTimeout(() => {
      document.querySelector(`[data-meta-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 100)
  }

  async function handleAdd(data) {
    const id = await addMeta(collectionId, data)
    const updated = await getMetas(collectionId)
    setMetas(updated)
    setShowAdd(false)
    scrollToMeta(id)
  }

  async function handleEdit(data) {
    const id = editingMeta.id
    await updateMeta(collectionId, id, data)
    setEditingMeta(null)
    const updated = await getMetas(collectionId)
    setMetas(updated)
    scrollToMeta(id)
  }

  async function handleDelete(metaId) {
    await deleteMeta(collectionId, metaId)
    const updated = await getMetas(collectionId)
    setMetas(updated)
  }

  function openRename() {
    setRenameValue(collection.name)
    setRenameEmoji(collection.emoji || '')
    setRenameVisibility(collection.visibility || 'private')
    setRenameSkillLevel(collection.skillLevel || null)
    setRenameRegion(collection.region || null)
    setRenameDescription(collection.description || '')
    setRenameError('')
    setShowRename(true)
  }

  async function handleRenameSubmit(e) {
    e.preventDefault()
    if (!renameValue.trim()) return
    try {
      await renameCollection(collectionId, renameValue.trim(), renameEmoji, renameVisibility, renameSkillLevel, renameRegion, renameDescription)
      setShowRename(false)
      const segment = userProfile?.profileVisibility === 'private' ? user.uid : username
      navigate(`/${segment}/${renameValue.trim()}`, { replace: true })
    } catch (err) {
      setRenameError(err.message)
    }
  }

  function handleBack() {
    if (location.key !== 'default') {
      navigate(-1)
    } else {
      navigate(user ? '/dashboard' : '/')
    }
  }

  const canEdit = user && !!ownerMatch

  const searchTerm = search.trim().toLowerCase()
  const filteredMetas = searchTerm
    ? metas.filter((m) => m.text?.toLowerCase().includes(searchTerm) || areasText(m.mapData).toLowerCase().includes(searchTerm))
    : metas

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 group">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={handleBack}
              className="flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer shrink-0 group/back"
            >
              <ArrowLeft className="transition-transform group-hover/back:-translate-x-0.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            {canEdit && (
              <EmojiPicker
                value={collection.emoji || ''}
                onChange={(emoji) => updateEmoji(collectionId, emoji)}
              >
                <div className="group/emoji relative w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--color-border)]/50 transition-colors text-lg shrink-0 cursor-pointer" title="Change icon">
                  {collection.emoji || (
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-[var(--color-ink-faint)]">
                      <circle cx="10" cy="10" r="8" strokeDasharray="3 3"/>
                    </svg>
                  )}
                  {collection.emoji && (
                    <span
                      onClick={(e) => { e.stopPropagation(); updateEmoji(collectionId, '') }}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] hover:border-[var(--color-danger)]/30 flex items-center justify-center cursor-pointer text-[10px] leading-none transition-all opacity-0 group-hover/emoji:opacity-100 pointer-events-none group-hover/emoji:pointer-events-auto"
                      title="Remove icon"
                    >
                      &times;
                    </span>
                  )}
                </div>
              </EmojiPicker>
            )}
            {collection.emoji && !canEdit && (
              <span className="text-lg shrink-0">{collection.emoji}</span>
            )}
            <button
              onClick={canEdit ? openRename : () => setShowInfo(true)}
              title={canEdit ? 'Edit collection' : 'Collection details'}
              className="font-serif text-base font-semibold tracking-tight text-[var(--color-ink)] truncate hover:underline underline-offset-2 decoration-[var(--color-border)] hover:decoration-[var(--color-ink)] transition-colors cursor-pointer"
            >
              {collection.name}
            </button>
            {collection.visibility === 'public' && (
              <span className="text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--color-border)] text-[var(--color-ink-faint)] shrink-0">
                Public
              </span>
            )}
            {collection.visibility === 'private' && canEdit && (
              <span className="text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--color-border)] text-[var(--color-ink-faint)] shrink-0">
                Private
              </span>
            )}
          </div>
          <div className="flex justify-center">
            {canEdit && (
              <button
                onClick={() => setShowAdd(true)}
                className="text-xs font-medium text-[var(--color-accent-ink)] bg-[var(--color-accent)] rounded-md px-3 py-1.5 hover:bg-[var(--color-accent-hover)] transition-colors cursor-pointer"
              >
                +{' '}Add meta
              </button>
            )}
          </div>
          <div className="flex justify-end">
            <span className="text-xs tabular-nums text-[var(--color-ink-faint)]">
              {canEdit && Number.isFinite(maxMetas)
                ? `${metas.length}/${maxMetas}`
                : `${metas.length} ${metas.length === 1 ? 'meta' : 'metas'}`}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">

        {!user && (
          <div className="mb-8 flex items-center justify-between gap-4 border-y border-[var(--color-border)] py-3">
            <p className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
              <span className="eyebrow">Public collection</span>
              <span className="text-[var(--color-ink-faint)]">Read-only</span>
            </p>
            <a href="/login" className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--color-ink)] hover:text-[var(--color-accent)] transition-colors">
              Log in
            </a>
          </div>
        )}
        {user && !canEdit && (
          <div className="mb-8 flex items-center justify-between gap-4 border-y border-[var(--color-border)] py-3">
            <p className="text-xs text-[var(--color-ink-muted)]">
              <span className="eyebrow mr-2">Public collection</span>
              by{' '}
              {hideOwner ? (
                <span className="text-[var(--color-ink-muted)]">Private profile</span>
              ) : (
                <Link to={`/${ownerName}`} className="text-[var(--color-ink)] font-medium hover:underline underline-offset-2 transition-colors">
                  {ownerName}
                </Link>
              )}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              {saveError && (
                <span className="text-xs text-[var(--color-danger)]">{saveError}</span>
              )}
              <button
                onClick={handleSaveToggle}
                disabled={saving}
                className="text-xs font-medium rounded-md px-3 py-1.5 transition-colors cursor-pointer shrink-0 border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)] disabled:opacity-50 disabled:cursor-wait"
              >
              {isSaved(ownerId, collectionId) ? (
                <span className="flex items-center gap-1.5">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                  </svg>
                  Saved
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                  </svg>
                  Save
                </span>
              )}
            </button>
            </div>
          </div>
        )}

        {metas.length === 0 ? (
          <div className="py-20">
            <div className="max-w-sm mx-auto text-center">
              {canEdit ? (
                <>
                  <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed mb-6">
                    No metas yet. Add your first tip, trick, or location marker.
                  </p>
                  <Button onClick={() => setShowAdd(true)} className="text-base px-6 py-3">
                    Add your first meta
                  </Button>
                </>
              ) : (
                <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                  No metas in this collection yet.
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-end border-b border-[var(--color-border)] pb-2 mb-4">
              <span className="eyebrow shrink-0">Metas</span>
            </div>
            <div className="space-y-4">
              {filteredMetas.map((meta, i) => (
                <MetaCard
                  key={meta.id}
                  meta={meta}
                  index={metas.indexOf(meta) + 1}
                  onEdit={canEdit ? (m) => setEditingMeta(m) : null}
                  onDelete={canEdit ? handleDelete : null}
                  highlight={search.trim() || null}
                />
              ))}
              {search.trim() && filteredMetas.length === 0 && (
                <p className="text-sm text-[var(--color-ink-muted)] text-center py-10">
                  No metas match &ldquo;{search.trim()}&rdquo;
                </p>
              )}
            </div>
          </>
        )}
      </main>

      {metas.length > 2 && (
        <div className="fixed top-16 right-3 sm:right-4 z-20">
          <div className="relative">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-faint)] pointer-events-none">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search metas..."
              className="w-40 sm:w-52 pl-8 pr-3 py-1.5 text-xs bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] shadow-sm transition-all"
            />
          </div>
        </div>
      )}

      {canEdit && (
        <>
          <MetaFormModal
            open={showAdd}
            onClose={() => setShowAdd(false)}
            onSubmit={handleAdd}
            metas={metas}
            allowDraft={collection.visibility === 'public'}
            title="Add meta"
            submitLabel="Add"
          />

          <MetaFormModal
            open={!!editingMeta}
            onClose={() => setEditingMeta(null)}
            onSubmit={handleEdit}
            metas={metas}
            editingId={editingMeta?.id}
            allowDraft={collection.visibility === 'public'}
            initialDraft={editingMeta?.draft === true}
            title="Edit meta"
            submitLabel="Save"
            initialText={editingMeta?.text}
            initialMapData={editingMeta?.mapData}
            initialExamples={editingMeta?.examples}
            initialStreetViewIndex={editingMeta?.streetViewIndex}
            formKey={editingMeta?.id}
          />

          <Modal open={showRename} onClose={() => setShowRename(false)} title="Edit collection">
            <form onSubmit={handleRenameSubmit} className="space-y-4">
              {renameError && (
                <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 px-3 py-2 rounded-md">
                  {renameError}
                </div>
              )}
              <EmojiPicker value={renameEmoji} onChange={setRenameEmoji} />
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                autoFocus
                className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
              />
              <CollectionSettings
                skillLevel={renameSkillLevel}
                onSkillLevelChange={setRenameSkillLevel}
                region={renameRegion}
                onRegionChange={setRenameRegion}
                description={renameDescription}
                onDescriptionChange={setRenameDescription}
                required={renameVisibility === 'public'}
              />
              <div>
                <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2 uppercase tracking-wider">
                  Visibility
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRenameVisibility('private')}
                    className={`flex-1 px-3 py-2 text-sm rounded-md border transition-colors cursor-pointer ${
                      renameVisibility === 'private'
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-surface)]'
                        : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-hover)]'
                    }`}
                  >
                    <span className="flex items-center justify-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                      Private
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenameVisibility('public')}
                    className={`flex-1 px-3 py-2 text-sm rounded-md border transition-colors cursor-pointer ${
                      renameVisibility === 'public'
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-surface)]'
                        : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-hover)]'
                    }`}
                  >
                    <span className="flex items-center justify-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="2" y1="12" x2="22" y2="12"/>
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                      </svg>
                      Public
                    </span>
                  </button>
                </div>
              </div>
              <Button
                type="submit"
                disabled={!renameValue.trim() || (renameValue.trim() === collection.name && renameEmoji === (collection.emoji || '') && renameVisibility === (collection.visibility || 'private') && renameSkillLevel === (collection.skillLevel || null) && renameRegion === (collection.region || null) && renameDescription === (collection.description || '')) || (renameVisibility === 'public' && (!renameSkillLevel || !renameRegion))}
                className="w-full"
              >
                Save
              </Button>
            </form>
          </Modal>
        </>
      )}

      <Modal open={showInfo} onClose={() => setShowInfo(false)} title="Collection details">
        <div className="space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-[var(--color-border)]">
            <span className="shrink-0 text-[var(--color-ink-faint)]">
              {collection.emoji || (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="block">
                  <circle cx="12" cy="12" r="9" />
                  <ellipse cx="12" cy="12" rx="4" ry="9" />
                  <path d="M3 12h18" />
                </svg>
              )}
            </span>
            <div className="min-w-0">
              <p className="font-serif text-lg font-semibold text-[var(--color-ink)] truncate">{collection.name}</p>
              <p className="text-xs text-[var(--color-ink-faint)] mt-0.5">by {ownerLabel}</p>
            </div>
          </div>
          {collection.description && (
            <div>
              <p className="eyebrow text-[var(--color-ink-faint)] mb-2">Description</p>
              <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] whitespace-pre-line">{collection.description}</p>
            </div>
          )}
          <dl className="border border-[var(--color-border)] rounded-md p-4 space-y-3">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
              Collection details
            </dt>
            <InfoRow label="Region">
              {region ? (
                <span className="inline-flex items-center gap-1.5">
                  <Flag code={region.code} size="text-sm" />
                  {region.name}
                </span>
              ) : (
                <span className="text-[var(--color-ink-faint)]">Not set</span>
              )}
            </InfoRow>
            <InfoRow label="Skill level">
              {collection.skillLevel
                ? SKILL_LABELS[collection.skillLevel]
                : <span className="text-[var(--color-ink-faint)]">Not set</span>}
            </InfoRow>
            <InfoRow label="Metas">
              <span className="tabular-nums">{metas.length}</span>
            </InfoRow>
          </dl>
        </div>
      </Modal>
    </div>
  )
}

function InfoRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="eyebrow text-[var(--color-ink-faint)] shrink-0">{label}</dt>
      <dd className="text-sm text-[var(--color-ink)] text-right truncate">{children}</dd>
    </div>
  )
}
