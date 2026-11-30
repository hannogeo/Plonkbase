import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getAllUsers, getUserStats, setUserUnlimited, setUserUsername, resetUserAvatar } from '../lib/admin'
import { avatarColorFromUsername } from '../lib/avatar'
import { getRegion } from '../lib/regions'
import { usePageMeta } from '../lib/seo'
import Avatar from '../components/ui/Avatar'
import AvatarMenu from '../components/ui/AvatarMenu'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Flag from '../components/ui/Flag'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import Logo from '../components/ui/Logo'
import Modal from '../components/ui/Modal'
import AppNav from '../components/ui/AppNav'

function ChevronDown() {
  return (
    <svg className="h-3 w-3 shrink-0" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 4.5L6 7.5L9 4.5" />
    </svg>
  )
}

function CheckMark() {
  return (
    <svg className="h-3 w-3 shrink-0" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 6.2L4.8 8.5L9.5 3.8" />
    </svg>
  )
}

function accountStatusClass(unlimited) {
  return 'inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wider cursor-pointer transition-colors focus:outline-none focus:border-[var(--color-ink)] disabled:opacity-40 ' + (unlimited
    ? 'border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:border-[var(--color-accent)]/70'
    : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-ink)]')
}

function statusMenuItemClass(active) {
  return 'flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left text-xs transition-colors ' + (active
    ? 'bg-[var(--color-border)]/30 text-[var(--color-ink)]'
    : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-border)]/30 hover:text-[var(--color-ink)]')
}

export default function AdminUsers() {
  const { user, setUserProfile } = useAuth()
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyUid, setBusyUid] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [statusMenu, setStatusMenu] = useState(null)
  const statusMenuRef = useRef(null)
  const [editTarget, setEditTarget] = useState(null)
  const [usernameDraft, setUsernameDraft] = useState('')
  const [usernameError, setUsernameError] = useState('')

  usePageMeta({
    title: 'Users | Plonkbase',
    description: 'Manage Plonkbase accounts.',
    noindex: true,
  })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const all = await getAllUsers()
        const statsList = await Promise.all(
          all.map((u) => getUserStats(u.uid).catch(() => ({ collections: 0, metas: 0 })))
        )
        if (!active) return
        const nextStats = {}
        all.forEach((u, i) => { nextStats[u.uid] = statsList[i] })
        setUsers(all)
        setStats(nextStats)
      } catch {
        if (active) setError('Could not load users. Please reload the page.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!statusMenu) return
    function handlePointerDown(e) {
      if (statusMenuRef.current?.contains(e.target)) return
      if (e.target?.closest?.('[data-status-trigger]')) return
      setStatusMenu(null)
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setStatusMenu(null)
    }
    function close() {
      setStatusMenu(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [statusMenu])

  function openStatusMenu(e, u) {
    const rect = e.currentTarget.getBoundingClientRect()
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - 176))
    const top = rect.bottom + 88 > window.innerHeight
      ? Math.max(8, rect.top - 88)
      : rect.bottom + 4
    setError('')
    setStatusMenu({ uid: u.uid, left, top })
  }

  function chooseStatus(u, next) {
    setStatusMenu(null)
    if (next === !!u.unlimited) return
    setError('')
    setConfirmAction({ type: 'unlimited', user: u, next })
  }

  function openUsernameModal(u) {
    setEditTarget(u)
    setUsernameDraft(u.username || '')
    setUsernameError('')
  }

  function submitUsername(e) {
    e.preventDefault()
    const trimmed = usernameDraft.trim()
    if (trimmed.length < 5 || trimmed.length > 20) {
      setUsernameError('Username must be 5-20 characters')
      return
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
      setUsernameError('Username can only contain letters, numbers, - and _')
      return
    }
    const taken = users.some((u) => u.uid !== editTarget.uid && u.usernameLower === trimmed.toLowerCase())
    if (taken) {
      setUsernameError('Username is already taken')
      return
    }
    setEditTarget(null)
    setConfirmAction({ type: 'username', user: editTarget, username: trimmed })
  }

  async function handleConfirm() {
    if (!confirmAction) return
    const { type, user: target } = confirmAction
    setBusyUid(target.uid)
    setError('')
    try {
      if (type === 'unlimited') {
        const next = confirmAction.next ?? !target.unlimited
        await setUserUnlimited(target.uid, next)
        setUsers((current) => current.map((u) => u.uid === target.uid ? { ...u, unlimited: next } : u))
        if (target.uid === user?.uid) {
          setUserProfile((current) => current ? { ...current, unlimited: next } : current)
        }
      } else if (type === 'username') {
        await setUserUsername(target.uid, confirmAction.username, target.usernameLower)
        setUsers((current) => current.map((u) => u.uid === target.uid
          ? { ...u, username: confirmAction.username, usernameLower: confirmAction.username.toLowerCase() }
          : u))
        if (target.uid === user?.uid) {
          setUserProfile((current) => current ? {
            ...current,
            username: confirmAction.username,
            usernameLower: confirmAction.username.toLowerCase(),
          } : current)
        }
      } else if (type === 'avatar') {
        await resetUserAvatar(target.uid)
        setUsers((current) => current.map((u) => u.uid === target.uid ? { ...u, photoURL: null } : u))
        if (target.uid === user?.uid) {
          setUserProfile((current) => current ? { ...current, photoURL: null } : current)
        }
      }
    } catch {
      setError('Could not update this account. Please try again.')
    } finally {
      setBusyUid(null)
      setConfirmAction(null)
    }
  }

  const confirmCopy = (() => {
    if (!confirmAction) return null
    if (confirmAction.type === 'unlimited') {
      const granting = confirmAction.next ?? !confirmAction.user.unlimited
      return granting
        ? {
            title: 'Grant unlimited access?',
            message: 'This user will no longer have collection or meta limits.',
            label: 'Grant access',
            variant: 'primary',
          }
        : {
            title: 'Remove unlimited access?',
            message: 'This user will have standard limits again. Their existing collections and metas will not be removed.',
            label: 'Remove access',
            variant: 'danger',
          }
    }
    if (confirmAction.type === 'username') {
      return {
        title: 'Change username?',
        message: `${confirmAction.user.username} will become ${confirmAction.username}. Their profile link and username lookup will change immediately.`,
        label: 'Change username',
        variant: 'primary',
      }
    }
    return {
      title: 'Reset profile picture?',
      message: `${confirmAction.user.username}'s custom image will be removed and their profile will use the default avatar.`,
      label: 'Reset picture',
      variant: 'danger',
    }
  })()

  const statusTarget = statusMenu ? users.find((u) => u.uid === statusMenu.uid) : null

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)] shrink-0">
            <Logo />
            Plonkbase
          </Link>
          <div className="flex items-center gap-4">
            <AppNav current="admin" />
            <AvatarMenu />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <p className="eyebrow mb-2">Admin</p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)]">Users</h1>
        <p className="text-sm text-[var(--color-ink-faint)] mt-2">
          Manage account limits, usernames, and profile pictures. Changes take effect after the user reloads.
        </p>

        {error && <p className="mt-6 text-sm text-[var(--color-danger)]">{error}</p>}

        <div className="mt-8 border border-[var(--color-border)] rounded-lg overflow-hidden bg-[var(--color-surface-raised)]">
          {loading ? (
            <div className="p-8"><LoadingSpinner fullPage={false} /></div>
          ) : users.length === 0 ? (
            <p className="p-8 text-sm text-[var(--color-ink-muted)]">No active users yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-left">
                    <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-faint)]">User</th>
                    <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-faint)]">Account</th>
                    <th className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-faint)]">Collections</th>
                    <th className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-faint)]">Metas</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const region = u.country ? getRegion(u.country) : null
                    return (
                      <tr key={u.uid} className="border-b border-[var(--color-border)]/60 last:border-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar
                              username={u.username || u.uid}
                              color={avatarColorFromUsername(u.username || u.uid)}
                              photoURL={u.photoURL}
                              size={28}
                            />
                            {u.username ? (
                              <Link
                                to={`/${u.username}`}
                                className="text-[var(--color-ink)] hover:underline underline-offset-2 decoration-[var(--color-border)] hover:decoration-[var(--color-ink)] transition-colors"
                              >
                                {u.username}
                              </Link>
                            ) : (
                              <span className="text-[var(--color-ink-faint)]">(no username)</span>
                            )}
                            {region && (
                              <span title={region.name}>
                                <Flag code={u.country} size="text-sm" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            data-status-trigger
                            aria-haspopup="menu"
                            aria-expanded={statusMenu?.uid === u.uid}
                            disabled={busyUid === u.uid}
                            onClick={(e) => {
                              if (statusMenu?.uid === u.uid) setStatusMenu(null)
                              else openStatusMenu(e, u)
                            }}
                            className={accountStatusClass(u.unlimited)}
                          >
                            {u.unlimited ? 'Unlimited' : 'Standard'}
                            <ChevronDown />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[var(--color-ink-muted)]">{stats[u.uid]?.collections ?? 0}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[var(--color-ink-muted)]">{stats[u.uid]?.metas ?? 0}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2 flex-wrap">
                            {u.photoURL && (
                              <Button
                                variant="secondary"
                                disabled={busyUid === u.uid}
                                onClick={() => setConfirmAction({ type: 'avatar', user: u })}
                                className="text-xs px-3 py-1.5"
                              >
                                Reset photo
                              </Button>
                            )}
                            <Button
                              variant="secondary"
                              disabled={busyUid === u.uid}
                              onClick={() => openUsernameModal(u)}
                              className="text-xs px-3 py-1.5"
                            >
                              Edit name
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit username">
        <form onSubmit={submitUsername} className="space-y-4">
          {usernameError && (
            <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 px-3 py-2 rounded-md">
              {usernameError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1.5 uppercase tracking-wider">New username</label>
            <input
              type="text"
              value={usernameDraft}
              onChange={(e) => setUsernameDraft(e.target.value)}
              maxLength={20}
              autoFocus
              className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
            />
            <p className="text-xs text-[var(--color-ink-faint)] mt-2">
              Currently: {editTarget?.username}
            </p>
          </div>
          <Button type="submit" className="w-full">Continue</Button>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
        title={confirmCopy?.title || ''}
        message={confirmCopy?.message || ''}
        confirmLabel={confirmCopy?.label || 'Confirm'}
        variant={confirmCopy?.variant || 'primary'}
      />

      {statusMenu && statusTarget && createPortal(
        <div
          ref={statusMenuRef}
          role="menu"
          style={{ top: statusMenu.top, left: statusMenu.left }}
          className="fixed z-50 w-40 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1 shadow-lg"
        >
          <p className="px-2 pb-1 pt-1 text-[10px] font-medium uppercase tracking-wider text-[var(--color-ink-faint)]">Account limit</p>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!statusTarget.unlimited}
            onClick={() => chooseStatus(statusTarget, false)}
            className={statusMenuItemClass(!statusTarget.unlimited)}
          >
            <span>Standard</span>
            {!statusTarget.unlimited && <CheckMark />}
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!!statusTarget.unlimited}
            onClick={() => chooseStatus(statusTarget, true)}
            className={statusMenuItemClass(!!statusTarget.unlimited)}
          >
            <span>Unlimited</span>
            {statusTarget.unlimited && <CheckMark />}
          </button>
        </div>,
        document.body
      )}
    </div>
  )
}
