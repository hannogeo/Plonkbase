import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useCollections } from '../hooks/useCollections'
import { Navigate, Link } from 'react-router-dom'
import CollectionCard from '../components/dashboard/CollectionCard'
import SavedCollectionCard from '../components/dashboard/SavedCollectionCard'
import CreateCollectionModal from '../components/dashboard/CreateCollectionModal'
import EmojiPicker from '../components/dashboard/EmojiPicker'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import CollectionSettings from '../components/dashboard/CollectionSettings'
import AvatarMenu from '../components/ui/AvatarMenu'
import Logo from '../components/ui/Logo'
import AppNav from '../components/ui/AppNav'
import { usePageMeta } from '../lib/seo'
import { useSavedCollections } from '../hooks/useSavedCollections'
import { getUserProfile } from '../lib/users'
import LayoutToggle from '../components/ui/LayoutToggle'
import { useLayoutPreference } from '../hooks/useLayoutPreference'

export default function Dashboard() {
  const { user, userProfile, loading: authLoading } = useAuth()
  const { collections, loading, createCollection, renameCollection, updateEmoji, togglePin: toggleCollectionPin, softDeleteCollection, maxCollections } = useCollections(user?.uid, { unlimited: !!userProfile?.unlimited })
  const { savedCollections, unsaveCollection, togglePin: toggleSavedPin } = useSavedCollections(user?.uid)
  const [savedOwnerPrivate, setSavedOwnerPrivate] = useState({})
  const [showCreate, setShowCreate] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [editEmoji, setEditEmoji] = useState('')
  const [editVisibility, setEditVisibility] = useState('private')
  const [editSkillLevel, setEditSkillLevel] = useState(null)
  const [editRegion, setEditRegion] = useState(null)
  const [editDescription, setEditDescription] = useState('')
  const [editError, setEditError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [unsaveTarget, setUnsaveTarget] = useState(null)
  const [layout, setLayout] = useLayoutPreference()

  // Saved docs keep a snapshot, but the owner's visibility may have changed
  // since. Re-check live so a saved collection can't reveal a private username.
  useEffect(() => {
    let active = true
    const uids = [...new Set(savedCollections.map((s) => s.ownerUid).filter(Boolean))]
    if (uids.length === 0) return
    Promise.all(uids.map((uid) =>
      getUserProfile(uid)
        .then((profile) => [uid, profile?.profileVisibility === 'private'])
        .catch(() => [uid, false])
    )).then((entries) => {
      if (active) setSavedOwnerPrivate(Object.fromEntries(entries))
    })
    return () => { active = false }
  }, [savedCollections])

  usePageMeta({
    title: 'Dashboard | Plonkbase',
    description: 'Manage your GeoGuessr meta collections on your dashboard.',
    noindex: true,
  })

  if (authLoading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" />

  const ownerSegment = userProfile?.profileVisibility === 'private' ? user.uid : userProfile?.username

  function handleEdit(col) {
    setEditTarget(col)
    setEditValue(col.name)
    setEditEmoji(col.emoji || '')
    setEditVisibility(col.visibility || 'private')
    setEditSkillLevel(col.skillLevel || null)
    setEditRegion(col.region || null)
    setEditDescription(col.description || '')
    setEditError('')
  }

  async function handleEditSubmit(e) {
    e.preventDefault()
    if (!editValue.trim() || !editTarget) return
    try {
      await renameCollection(editTarget.id, editValue.trim(), editEmoji, editVisibility, editSkillLevel, editRegion, editDescription)
      setEditTarget(null)
      setEditValue('')
      setEditEmoji('')
      setEditVisibility('private')
      setEditSkillLevel(null)
      setEditRegion(null)
      setEditDescription('')
      setEditError('')
    } catch (err) {
      setEditError(err.message)
    }
  }

  async function handleSoftDelete() {
    if (!deleteTarget) return
    await softDeleteCollection(deleteTarget.id)
    setDeleteTarget(null)
  }

  async function handleUnsave() {
    if (!unsaveTarget) return
    await unsaveCollection(unsaveTarget.ownerUid, unsaveTarget.collectionId)
    setUnsaveTarget(null)
  }

  const isSavedOwnerPrivate = (saved) => !!saved && (saved.ownerPrivate || savedOwnerPrivate[saved.ownerUid] === 'private')

  const totalMetas = collections.reduce((sum, c) => sum + (c.metaCount || 0), 0)
  const pinnedCollections = collections.filter((c) => c.pinned)
  const pinnedSaved = savedCollections.filter((s) => s.pinned)
  const hasPinned = pinnedCollections.length > 0 || pinnedSaved.length > 0
  const listClasses = layout === 'list' ? 'space-y-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

  const editDisabled = !editValue.trim() || (
    editValue.trim() === editTarget?.name &&
    editEmoji === (editTarget?.emoji || '') &&
    editVisibility === (editTarget?.visibility || 'private') &&
    editSkillLevel === (editTarget?.skillLevel || null) &&
    editRegion === (editTarget?.region || null) &&
    editDescription === (editTarget?.description || '')
  ) || (
    editVisibility === 'public' && (!editSkillLevel || !editRegion)
  )

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)]">
            <Logo />
            Plonkbase
          </Link>
          <div className="flex items-center gap-4">
            <AppNav current="dashboard" />
            <AvatarMenu />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
          <div>
          <p className="eyebrow mb-2 flex items-center gap-2">
            Workspace
            {userProfile?.unlimited && (
              <span className="inline-flex items-center rounded border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--color-accent)]">
                Unlimited
              </span>
            )}
          </p>
          <h2 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
            {collections.length === 0 ? 'Welcome' : 'Your collections'}
          </h2>
          {collections.length > 0 && (
            <p className="text-sm text-[var(--color-ink-faint)] mt-2 flex items-center gap-2">
              <span>{collections.length} {collections.length === 1 ? 'collection' : 'collections'} &middot; {totalMetas} {totalMetas === 1 ? 'meta' : 'metas'} total</span>
              <Link to="/trash" className="inline-flex items-center justify-center w-5 h-5 rounded hover:bg-[var(--color-border)]/40 transition-colors" title="Trash">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18"/>
                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <line x1="10" y1="11" x2="10" y2="17"/>
                  <line x1="14" y1="11" x2="14" y2="17"/>
                </svg>
              </Link>
            </p>
          )}
          </div>
          <LayoutToggle value={layout} onChange={setLayout} />
        </div>

        {hasPinned && !loading && (
          <div className="mb-10">
            <div className="flex items-center border-t border-[var(--color-border)] pt-3 mb-3">
              <span className="eyebrow">Pinned</span>
              <span className="ml-auto font-mono text-[10px] tabular-nums text-[var(--color-ink-faint)]">
                {pinnedCollections.length + pinnedSaved.length}
              </span>
            </div>
            <div className={listClasses}>
              {pinnedCollections.map((col) => (
                <CollectionCard
                  key={`pinned-own-${col.id}`}
                  collection={col}
                  username={ownerSegment}
                  onEdit={handleEdit}
                  onDelete={(col) => setDeleteTarget(col)}
                  onUpdateEmoji={updateEmoji}
                  onTogglePin={toggleCollectionPin}
                  layout={layout}
                />
              ))}
              {pinnedSaved.map((saved) => (
                <SavedCollectionCard
                  key={`pinned-saved-${saved.id}`}
                  saved={saved}
                  ownerPrivate={isSavedOwnerPrivate(saved)}
                  onUnsave={setUnsaveTarget}
                  onTogglePin={toggleSavedPin}
                  layout={layout}
                />
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <LoadingSpinner fullPage={false} />
        ) : collections.length === 0 ? (
          <div className="py-20">
            <div className="max-w-md">
              <h3 className="font-serif text-xl font-semibold text-[var(--color-ink)] mb-2">Start collecting metas</h3>
              <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed mb-6">
                Create a collection to organize your GeoGuessr tips, tricks, and location markers.
              </p>
              <Button onClick={() => setShowCreate(true)}>Create your first collection</Button>
            </div>
          </div>
        ) : (
          <div className={listClasses}>
            {collections.map((col) => (
              <CollectionCard
                key={col.id}
                collection={col}
                username={ownerSegment}
                onEdit={handleEdit}
                onDelete={(col) => setDeleteTarget(col)}
                onUpdateEmoji={updateEmoji}
                onTogglePin={toggleCollectionPin}
                layout={layout}
              />
            ))}
            {collections.length < maxCollections && (
              <button
                onClick={() => setShowCreate(true)}
                className={layout === "list"
                  ? "w-full border border-dashed border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-lg p-4 flex items-center gap-3 text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer"
                  : "min-h-[140px] border border-dashed border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-lg p-4 flex flex-col items-center justify-center gap-2 text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer"
                }
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="shrink-0">
                  <line x1="10" y1="4" x2="10" y2="16"/>
                  <line x1="4" y1="10" x2="16" y2="10"/>
                </svg>
                <span className="text-sm font-medium">New collection</span>
              </button>
            )}
          </div>
        )}

        {savedCollections.length > 0 && (
          <div className="mt-12">
            <div className="flex items-end border-b border-[var(--color-border)] pb-2">
              <h2 className="font-serif text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                Saved collections
              </h2>
            </div>
            <p className="text-sm text-[var(--color-ink-faint)] mt-2 mb-4">
              Public collections you've saved from others.
            </p>
            <div className={listClasses}>
              {savedCollections.map((saved) => (
                <SavedCollectionCard
                  key={saved.id}
                  saved={saved}
                  ownerPrivate={isSavedOwnerPrivate(saved)}
                  onUnsave={setUnsaveTarget}
                  onTogglePin={toggleSavedPin}
                  layout={layout}
                />
              ))}
            </div>
          </div>
        )}

      <p className="mt-12 border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-ink-faint)]">
        Found a bug or have a feature request? DM{' '}
        <span className="text-[var(--color-ink-muted)]">hannogeo</span> on Discord.
      </p>
      </main>

      <CreateCollectionModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreate={createCollection}
        maxReached={collections.length >= maxCollections}
      />

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit collection">
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && (
            <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 px-3 py-2 rounded-md">
              {editError}
            </div>
          )}
          <EmojiPicker value={editEmoji} onChange={setEditEmoji} />
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            autoFocus
            className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
          />
          <CollectionSettings
            skillLevel={editSkillLevel}
            onSkillLevelChange={setEditSkillLevel}
            region={editRegion}
            onRegionChange={setEditRegion}
            description={editDescription}
            onDescriptionChange={setEditDescription}
            required={editVisibility === 'public'}
          />
          <div>
            <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2 uppercase tracking-wider">
              Visibility
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditVisibility('private')}
                className={`flex-1 px-3 py-2 text-sm rounded-md border transition-colors cursor-pointer ${
                  editVisibility === 'private'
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
                onClick={() => setEditVisibility('public')}
                className={`flex-1 px-3 py-2 text-sm rounded-md border transition-colors cursor-pointer ${
                  editVisibility === 'public'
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
            <p className="text-xs text-[var(--color-ink-faint)] mt-1.5">
              {editVisibility === 'private'
                ? 'Only you can see this collection.'
                : 'Anyone with the link can view this collection.'}
            </p>
          </div>
          <Button type="submit" disabled={editDisabled} className="w-full">
            Save
          </Button>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleSoftDelete}
        title="Move to trash?"
        message={`"${deleteTarget?.name}" will be moved to trash. You can restore it within 7 days.`}
        confirmLabel="Move to trash"
      />

      <ConfirmDialog
        open={!!unsaveTarget}
        onClose={() => setUnsaveTarget(null)}
        onConfirm={handleUnsave}
        title="Remove saved collection?"
        message={`"${unsaveTarget?.name}" by ${isSavedOwnerPrivate(unsaveTarget) ? 'Private profile' : unsaveTarget?.ownerUsername} will be removed from your saved collections.`}
        confirmLabel="Remove"
      />
    </div>
  )
}
