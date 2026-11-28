import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getAllUsers, getUserStats, setUserUnlimited } from '../lib/admin'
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

export default function AdminUsers() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyUid, setBusyUid] = useState(null)
  const [confirmTarget, setConfirmTarget] = useState(null)

  usePageMeta({
    title: 'Users | Meta Collections',
    description: 'Manage Meta Collections account types.',
    noindex: true,
  })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const all = (await getAllUsers()).filter((u) => u.uid !== user?.uid)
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
  }, [user?.uid])

  async function handleToggle() {
    if (!confirmTarget) return
    const target = confirmTarget
    setBusyUid(target.uid)
    setError('')
    try {
      const next = !target.unlimited
      await setUserUnlimited(target.uid, next)
      setUsers((current) => current.map((u) => u.uid === target.uid ? { ...u, unlimited: next } : u))
    } catch {
      setError('Could not update this account. Please try again.')
    } finally {
      setBusyUid(null)
      setConfirmTarget(null)
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/admin" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)]">
            <Logo />
            Meta Collections
          </Link>
          <div className="flex items-center gap-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--color-ink-faint)]">Admin</span>
            <AvatarMenu />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <p className="eyebrow mb-2">Admin</p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)]">Users</h1>
        <p className="text-sm text-[var(--color-ink-faint)] mt-2">
          Change an account between standard and unlimited. Changes take effect after the user reloads.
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
                              color={u.avatarColor || avatarColorFromUsername(u.username || u.uid)}
                              size={28}
                            />
                            <span className="text-[var(--color-ink)]">{u.username || '(no username)'}</span>
                            {region && (
                              <span title={region.name}>
                                <Flag code={u.country} size="text-sm" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={'inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wider ' + (u.unlimited
                            ? 'border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] text-[var(--color-ink-muted)]')}>
                            {u.unlimited ? 'Unlimited' : 'Standard'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[var(--color-ink-muted)]">{stats[u.uid]?.collections ?? 0}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[var(--color-ink-muted)]">{stats[u.uid]?.metas ?? 0}</td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            disabled={busyUid === u.uid}
                            onClick={() => setConfirmTarget(u)}
                            className="text-xs px-3 py-1.5"
                          >
                            {u.unlimited ? 'Revoke' : 'Grant unlimited'}
                          </Button>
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

      <ConfirmDialog
        open={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleToggle}
        title={confirmTarget?.unlimited ? 'Remove unlimited access?' : 'Grant unlimited access?'}
        message={confirmTarget?.unlimited
          ? 'This user will have standard limits again. Their existing collections and metas will not be removed.'
          : 'This user will no longer have collection or meta limits.'}
        confirmLabel={confirmTarget?.unlimited ? 'Remove access' : 'Grant access'}
        variant={confirmTarget?.unlimited ? 'danger' : 'primary'}
      />
    </div>
  )
}
