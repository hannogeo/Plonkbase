import { Fragment, useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuth } from '../contexts/AuthContext'
import { getUserByUsername } from '../lib/users'
import { isAdminUser } from '../lib/admin'
import { avatarColorFromUsername } from '../lib/avatar'
import { useFollows, useSavedCollections } from '../hooks/useSavedCollections'
import { useLayoutPreference } from '../hooks/useLayoutPreference'
import { publicMetaCount } from '../hooks/useCollections'
import Avatar from '../components/ui/Avatar'
import AppNav from '../components/ui/AppNav'
import AvatarMenu from '../components/ui/AvatarMenu'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import Flag from '../components/ui/Flag'
import CollectionDescription from '../components/ui/CollectionDescription'
import Logo from '../components/ui/Logo'
import LayoutToggle from '../components/ui/LayoutToggle'
import { getRegion } from '../lib/regions'
import { SOCIAL_PLATFORMS, buildSocialUrl } from '../lib/links'
import SocialIcon from '../components/ui/SocialIcon'
import { usePageMeta } from '../lib/seo'

const SKILL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export default function Profile() {
  const { username } = useParams()
  const { user, loading: authLoading } = useAuth()
  const [layout, setLayout] = useLayoutPreference()

  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [collections, setCollections] = useState([])
  const [showList, setShowList] = useState(null)
  const [followError, setFollowError] = useState(false)
  const [showUnfollowConfirm, setShowUnfollowConfirm] = useState(false)
  const [saveErrorId, setSaveErrorId] = useState(null)
  const [isProfileAdmin, setIsProfileAdmin] = useState(false)

  const { isSaved, saveCollection, unsaveCollection } = useSavedCollections(user?.uid)

  const isViewerOwner = !!user && profile?.uid === user.uid

  useEffect(() => {
    let active = true
    setProfile(null)
    setCollections([])
    setProfileLoading(true)
    setShowUnfollowConfirm(false)
    setNotFound(false)
    ;(async () => {
      try {
        const result = await getUserByUsername(username)
        if (!active) return
        if (!result) {
          setNotFound(true)
          setProfileLoading(false)
          return
        }
        const privateProfile = result.profileVisibility === 'private'
        if (privateProfile && !(user && result.uid === user.uid)) {
          setNotFound(true)
          setProfileLoading(false)
          return
        }
        setProfile(result)
        setProfileLoading(false)
      } catch {
        if (!active) return
        setNotFound(true)
        setProfileLoading(false)
      }
    })()
    return () => { active = false }
  }, [username, user])

  useEffect(() => {
    let active = true
    setIsProfileAdmin(false)
    if (!profile?.uid) return
    isAdminUser(profile.uid)
      .then((admin) => { if (active) setIsProfileAdmin(admin) })
      .catch(() => { if (active) setIsProfileAdmin(false) })
    return () => { active = false }
  }, [profile?.uid])

  useEffect(() => {
    if (!profile?.uid) return
    const q = query(
      collection(db, 'users', profile.uid, 'collections'),
      where('visibility', '==', 'public')
    )
    const unsubscribe = onSnapshot(q, (snap) => {
      setCollections(snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((c) => !c.deletedAt))
    })
    return unsubscribe
  }, [profile?.uid])

  const { followers, following, profiles, followersCount, followingCount, isFollowing, follow, unfollow, error: followsError } =
    useFollows(profile?.uid || null, user?.uid || null)

  usePageMeta({
    title: profile ? `${profile.username} | Plonkbase` : 'Plonkbase',
    description: profile
      ? `View ${profile.username}'s public GeoGuessr collections${collections.length ? ` - ${collections.length} ${collections.length === 1 ? 'collection' : 'collections'}` : ''}.`
      : 'View this Plonkbase profile.',
    noindex: false,
  })

  if (authLoading) return <LoadingSpinner />
  if (profileLoading) return <LoadingSpinner />
  if (notFound || !profile) return <Navigate to="/404" />

  async function handleFollowToggle() {
    setFollowError(false)
    if (isFollowing) {
      setShowUnfollowConfirm(true)
      return
    }
    try {
      await follow()
    } catch {
      setFollowError(true)
    }
  }

  async function handleUnfollow() {
    setFollowError(false)
    setShowUnfollowConfirm(false)
    try {
      await unfollow()
    } catch {
      setFollowError(true)
    }
  }

  const listData = showList === 'followers'
    ? followers
    : showList === 'following'
      ? following
      : []

  const listClasses = layout === 'list' ? 'space-y-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)]">
            <Logo />
            Plonkbase
          </Link>
          <div className="flex items-center gap-4">
            {user ? (
              <>
                <AppNav />
                <AvatarMenu />
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors">
                  Log in
                </Link>
                <Link to="/signup">
                  <Button>Sign up</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <p className="eyebrow mb-6">Profile</p>
        <div className="flex items-start gap-5">
          <Avatar
            username={profile.username}
            color={avatarColorFromUsername(profile.username)}
            photoURL={profile.photoURL}
            size={72}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] truncate">
                {profile.username}
              </h1>
              {profile.country && <Flag code={profile.country} size="text-xl" />}
              {isProfileAdmin && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[10px] font-medium uppercase tracking-wider text-[var(--color-success)]">
                  Admin
                </span>
              )}
              {profile.unlimited && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[10px] font-medium uppercase tracking-wider text-[var(--color-accent)]">
                  Unlimited
                </span>
              )}
              {user && !isViewerOwner && (
                <Button
                  onClick={handleFollowToggle}
                  variant={isFollowing ? 'secondary' : 'primary'}
                  className="text-sm px-4 py-1.5"
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-5 mt-2">
              <button
                onClick={() => setShowList('followers')}
                className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
              >
                <span className="font-medium text-[var(--color-ink)]">{followersCount}</span> Followers
              </button>
              <button
                onClick={() => setShowList('following')}
                className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
              >
                <span className="font-medium text-[var(--color-ink)]">{followingCount}</span> Following
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2 text-[11px] text-[var(--color-ink-faint)]">
              {profile.profileVisibility === 'private' && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--color-border)] uppercase tracking-wider">
                  Private profile
                </span>
              )}
            </div>
            {profile.bio && (
              <p className="mt-3 max-w-xl text-sm text-[var(--color-ink-muted)] leading-relaxed whitespace-pre-wrap">
                <BioText text={profile.bio} />
              </p>
            )}
            {SOCIAL_PLATFORMS.some((p) => profile.links?.[p.key]) && (
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                {SOCIAL_PLATFORMS.filter((p) => profile.links?.[p.key]).map((platform) => (
                  <a
                    key={platform.key}
                    href={buildSocialUrl(platform.key, profile.links[platform.key])}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${platform.label}: ${profile.links[platform.key]}`}
                    aria-label={platform.label}
                    className="w-8 h-8 flex items-center justify-center rounded-md border border-[var(--color-border)] hover:border-[var(--color-border-hover)] transition-colors"
                  >
                    <SocialIcon platform={platform.key} size={16} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {followError && (
          <p className="mt-4 text-sm text-[var(--color-danger)]">
            Could not {isFollowing ? 'unfollow' : 'follow'} this user. Please try again.
          </p>
        )}
        {followsError && (
          <p className="mt-4 text-sm text-[var(--color-danger)]">
            Could not load followers/following for this profile.
          </p>
        )}

        <div className="mt-12">
          <div className="flex items-end justify-between gap-4 border-b border-[var(--color-border)] pb-2 mb-4">
            <h2 className="font-serif text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              Public collections
            </h2>
            {collections.length > 0 && <LayoutToggle value={layout} onChange={setLayout} />}
          </div>
          {collections.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)]">
              No public collections yet.
            </p>
          ) : (
            <div className={listClasses}>
              {collections.map((col) => (
                <ProfileCollectionCard
                  key={col.id}
                  collection={col}
                  layout={layout}
                  username={profile.profileVisibility === 'private' ? profile.uid : profile.username}
                  showDrafts={isViewerOwner}
                  canSave={!!user && !isViewerOwner}
                  isSaved={isSaved(profile.uid, col.id)}
                  onToggleSave={async () => {
                    setSaveErrorId(null)
                    try {
                      if (isSaved(profile.uid, col.id)) {
                        await unsaveCollection(profile.uid, col.id)
                      } else {
                        await saveCollection({
                          ownerUid: profile.uid,
                          ownerUsername: profile.profileVisibility === 'private' ? profile.uid : profile.username,
                          ownerPrivate: profile.profileVisibility === 'private',
                          collectionId: col.id,
                          collection: col,
                        })
                      }
                    } catch {
                      setSaveErrorId(col.id)
                    }
                  }}
                  saveError={saveErrorId === col.id}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <Modal
        open={!!showList}
        onClose={() => setShowList(null)}
        title={showList === 'followers' ? 'Followers' : 'Following'}
      >
        {listData.length === 0 ? (
          <p className="text-sm text-[var(--color-ink-muted)]">
            {followsError
              ? 'Could not load this list. Please try again.'
              : `Nobody${showList === 'followers' ? ' follows' : ' is followed by'} ${profile.username} yet.`}
          </p>
        ) : (
          <div className="space-y-1">
            {listData.map((u) => {
              const current = profiles[u.id]
              if (current?.profileVisibility === 'private') {
                return (
                  <div key={u.id} className="flex items-center gap-3 px-2 py-2 rounded-md">
                    <Avatar username="" color="" size={28} />
                    <span className="text-sm text-[var(--color-ink-muted)]">Private profile</span>
                  </div>
                )
              }
              const name = current?.username || u.username
              const color = avatarColorFromUsername(name)
              const photoURL = current?.photoURL || null
              return (
                <Link
                  key={u.id}
                  to={`/${name}`}
                  onClick={() => setShowList(null)}
                  className="flex items-center gap-3 px-2 py-2 rounded-md hover:bg-[var(--color-border)]/30 transition-colors"
                >
                  <Avatar
                    username={name}
                    color={color}
                    photoURL={photoURL}
                    size={28}
                  />
                  <span className="text-sm text-[var(--color-ink)]">{name}</span>
                </Link>
              )
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={showUnfollowConfirm}
        onClose={() => setShowUnfollowConfirm(false)}
        onConfirm={handleUnfollow}
        title={'Unfollow ' + profile.username + '?'}
        message={'You will stop following ' + profile.username + '. They will not be notified.'}
        confirmLabel="Unfollow"
        variant="danger"
      />
    </div>
  )
}

const BIO_URL_PATTERN = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi

function BioText({ text }) {
  return text.split(BIO_URL_PATTERN).map((part, i) => {
    if (!/^(https?:\/\/|www\.)/i.test(part)) return <Fragment key={i}>{part}</Fragment>

    const trailing = part.match(/[.,!?;:]+$/)?.[0] || ''
    const url = trailing ? part.slice(0, -trailing.length) : part
    const href = url.toLowerCase().startsWith('www.') ? `https://${url}` : url

    return (
      <Fragment key={i}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--color-accent)] underline underline-offset-2 decoration-[var(--color-border)] hover:decoration-[var(--color-accent)] transition-colors"
        >
          {url}
        </a>
        {trailing}
      </Fragment>
    )
  })
}

function ProfileCollectionCard({ collection, username, showDrafts, canSave, isSaved, onToggleSave, saveError, layout = 'list' }) {
  const region = collection.region ? getRegion(collection.region) : null
  const skill = collection.skillLevel ? SKILL_LABELS[collection.skillLevel] : null
  const metaCount = showDrafts ? (collection.metaCount || 0) : publicMetaCount(collection)

  if (layout === 'cards') {
    return (
      <div className="group card-hover relative flex min-h-[140px] items-center gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 transition-all hover:border-[var(--color-border-hover)]">
        <Link to={`/${username}/${collection.name}`} className="absolute inset-0 rounded-lg z-0" tabIndex={-1} />
        <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/60 text-2xl">
          {collection.emoji}
        </div>
        <div className="pointer-events-none relative z-10 min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)]">{collection.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs tabular-nums text-[var(--color-ink-faint)]">
                <span>{metaCount} {metaCount === 1 ? 'meta' : 'metas'}</span>
                <span className="inline-flex items-center gap-1">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                  {collection.saveCount || 0} {(collection.saveCount || 0) === 1 ? 'save' : 'saves'}
                </span>
              </p>
            </div>
            {canSave && (
              <div className="pointer-events-auto relative z-10 shrink-0">
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onToggleSave()
                  }}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${isSaved
                    ? 'border-[var(--color-border)] bg-[var(--color-border)]/20 text-[var(--color-ink)] hover:border-[var(--color-border-hover)]'
                    : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-ink)]'}`}
                  title={isSaved ? 'Remove from saved' : 'Save collection'}
                >
                  {isSaved ? 'Saved' : 'Save'}
                </button>
              </div>
            )}
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-muted)]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            Public
          </div>
          <CollectionDescription description={collection.description} className="mt-1.5" />
          {(skill || region) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {skill && <span className="inline-flex rounded bg-[var(--color-border)]/40 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-muted)]">{skill}</span>}
              {region && <span className="inline-flex items-center gap-1 rounded bg-[var(--color-border)]/40 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-muted)]"><Flag code={region.code} size="text-[11px]" />{region.name}</span>}
            </div>
          )}
          {canSave && saveError && <p className="mt-2 text-xs text-[var(--color-danger)]">Could not save.</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="group card-hover relative bg-[var(--color-surface-raised)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-lg p-4 transition-all flex items-center gap-3">
      <Link
        to={`/${username}/${collection.name}`}
        className="absolute inset-0 rounded-lg z-0"
        tabIndex={-1}
      />
      <div className="w-10 h-10 flex items-center justify-center rounded-lg text-xl shrink-0">
        {collection.emoji}
      </div>
      <div className="flex-1 min-w-0 relative z-10 pointer-events-none">
        <h3 className="text-sm font-medium text-[var(--color-ink)] truncate">
          {collection.name}
        </h3>
        <p className="text-xs text-[var(--color-ink-faint)] mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
          <span>{metaCount} {metaCount === 1 ? 'meta' : 'metas'}</span>
          <span className="inline-flex items-center gap-1">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
            </svg>
            {collection.saveCount || 0} {collection.saveCount === 1 ? 'save' : 'saves'}
          </span>
        </p>
        <CollectionDescription description={collection.description} lines={1} className="mt-1" />
        {(skill || region) && (
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {skill && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--color-border)]/40 text-[var(--color-ink-muted)]">
                {skill}
              </span>
            )}
            {region && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--color-border)]/40 text-[var(--color-ink-muted)]">
                <Flag code={region.code} size="text-[11px]" />
                {region.name}
              </span>
            )}
          </div>
        )}
      </div>
      {canSave && saveError && (
        <span className="text-xs text-[var(--color-danger)] shrink-0">Could not save.</span>
      )}
      {canSave && (
        <div className="relative shrink-0 z-10">
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onToggleSave()
            }}
            className={`text-xs font-medium rounded-md px-3 py-1.5 transition-colors cursor-pointer border ${
              isSaved
                ? 'border-[var(--color-border)] text-[var(--color-ink)] bg-[var(--color-border)]/20 hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)]'
                : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)]'
            }`}
            title={isSaved ? 'Remove from saved' : 'Save collection'}
          >
            {isSaved ? (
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
      )}
    </div>
  )
}