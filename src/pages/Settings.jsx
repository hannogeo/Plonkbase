import { useEffect, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Avatar from '../components/ui/Avatar'
import AvatarMenu from '../components/ui/AvatarMenu'
import ColorPicker from '../components/ui/ColorPicker'
import Logo from '../components/ui/Logo'
import { setUsername, setAvatarColor, setProfileVisibility, setCountry, setBio } from '../lib/users'
import { avatarColorFromUsername } from '../lib/avatar'
import { COUNTRIES } from '../lib/regions'
import Flag from '../components/ui/Flag'
import { usePageMeta } from '../lib/seo'

const themes = [
  { value: 'system', label: 'System', description: 'Follow your device settings' },
  { value: 'light', label: 'Light', description: 'Always use light mode' },
  { value: 'dark', label: 'Dark', description: 'Always use dark mode' },
]

const sections = [
  { id: 'profile', label: 'Profile' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'account', label: 'Account' },
]

export default function Settings() {
  const { user, userProfile, setUserProfile, loading: authLoading, logout } = useAuth()
  const { theme, setTheme } = useTheme()

  const [activeSection, setActiveSection] = useState('profile')
  const [usernameValue, setUsernameValue] = useState('')
  const [avatarColor, setAvatarColorValue] = useState('')
  const [visibilityValue, setVisibilityValue] = useState('public')
  const [countryValue, setCountryValue] = useState('')
  const [bioValue, setBioValue] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [hasProfile, setHasProfile] = useState(null)
  const [showLogout, setShowLogout] = useState(false)

  usePageMeta({
    title: 'Settings | Meta Collections',
    description: 'Manage your Meta Collections profile, appearance, and account settings.',
    noindex: true,
  })

  useEffect(() => {
    if (userProfile !== undefined) {
      setHasProfile(!!userProfile)
      if (userProfile?.username) {
        setUsernameValue(userProfile.username)
      }
      setVisibilityValue(userProfile?.profileVisibility || 'public')
      setCountryValue(userProfile?.country || '')
      setBioValue(userProfile?.bio || '')
    }
  }, [userProfile])

  const originalUsername = userProfile?.username || ''
  const originalColor = userProfile?.avatarColor || avatarColorFromUsername(userProfile?.username || '')
  const profileChanged = usernameValue.trim() !== originalUsername || avatarColor !== originalColor || visibilityValue !== (userProfile?.profileVisibility || 'public') || countryValue !== (userProfile?.country || '') || bioValue.trim() !== (userProfile?.bio || '')

  useEffect(() => {
    setAvatarColorValue(originalColor)
  }, [originalColor])

  if (authLoading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" />
  if (hasProfile === null) return <LoadingSpinner />

  async function handleSaveProfile(e) {
    e.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    const trimmed = usernameValue.trim()
    if (!trimmed) {
      setProfileError('Username is required')
      return
    }
    if (trimmed.length < 3 || trimmed.length > 20) {
      setProfileError('Username must be 3-20 characters')
      return
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
      setProfileError('Username can only contain letters, numbers, - and _')
      return
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
      setProfileError('Invalid color')
      return
    }
    const trimmedBio = bioValue.trim()
    if (trimmedBio.length > 200) {
      setProfileError('Bio must be 200 characters or fewer')
      return
    }

    setSavingProfile(true)
    try {
      if (trimmed !== userProfile?.username) {
        await setUsername(user.uid, trimmed, userProfile?.usernameLower)
      }
      if (avatarColor !== userProfile?.avatarColor) {
        await setAvatarColor(user.uid, avatarColor)
      }
      if (visibilityValue !== (userProfile?.profileVisibility || 'public')) {
        await setProfileVisibility(user.uid, visibilityValue)
      }
      if ((countryValue || null) !== (userProfile?.country || null)) {
        await setCountry(user.uid, countryValue)
      }
      if (trimmedBio !== (userProfile?.bio || '')) {
        await setBio(user.uid, trimmedBio || null)
      }
      setUserProfile({ ...userProfile, username: trimmed, usernameLower: trimmed.toLowerCase(), avatarColor, profileVisibility: visibilityValue, country: countryValue || null, bio: trimmedBio || null })
      setProfileSuccess('Saved')
      setTimeout(() => setProfileSuccess(''), 2000)
    } catch (err) {
      setProfileError(err.message)
    }
    setSavingProfile(false)
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)]">
            <Logo />
            Meta Collections
          </Link>
          <AvatarMenu />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        <p className="eyebrow mb-2">Account</p>
        <h2 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] mb-8">
          Settings
        </h2>

        <div className="flex gap-10">
          <nav className="hidden md:flex flex-col items-stretch w-40 shrink-0 border-l border-[var(--color-border)]">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={`relative text-left px-4 py-2 text-sm transition-colors cursor-pointer ${
                  activeSection === s.id
                    ? 'text-[var(--color-ink)] font-medium'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {activeSection === s.id && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 -ml-px w-px bg-[var(--color-accent)]" aria-hidden="true" />
                )}
                {s.label}
              </button>
            ))}
          </nav>

          <div className="flex-1 min-w-0">
            <div className="flex md:hidden gap-1 mb-8 border-b border-[var(--color-border)] overflow-x-auto">
              {sections.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={`px-3 py-2 text-sm whitespace-nowrap transition-colors cursor-pointer ${
                    activeSection === s.id
                      ? 'border-b-2 border-[var(--color-ink)] text-[var(--color-ink)] font-medium'
                      : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {activeSection === 'profile' && (
              <form onSubmit={handleSaveProfile}>
                <section className="mb-10">
                  <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">
                    {!hasProfile ? 'Choose a username' : 'Username'}
                  </h3>
                  <div className="flex-1 max-w-xs">
                    <input
                      type="text"
                      value={usernameValue}
                      onChange={(e) => setUsernameValue(e.target.value)}
                      maxLength={20}
                      placeholder="3-20 characters"
                      className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                    />
                  </div>
                </section>

                <section className="mb-10">
                  <div className="flex items-end justify-between gap-4 mb-3">
                    <h3 className="font-serif text-base font-semibold text-[var(--color-ink)]">Bio</h3>
                    <span className="font-mono text-[10px] text-[var(--color-ink-faint)] tabular-nums">{bioValue.length}/200</span>
                  </div>
                  <textarea
                    value={bioValue}
                    onChange={(e) => setBioValue(e.target.value)}
                    maxLength={200}
                    rows={3}
                    placeholder="A little about you (optional)"
                    className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors resize-y"
                  />
                  <p className="text-xs text-[var(--color-ink-faint)] mt-2">
                    Optional. Shown on your profile.
                  </p>
                </section>

                <section className="mb-10">
                  <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-4">Profile picture</h3>
                  <div className="flex items-center gap-6">
                    <Avatar username={usernameValue || userProfile?.username} color={avatarColor} size={64} />
                    <div className="flex-1 min-w-0">
                      <ColorPicker value={avatarColor} onChange={setAvatarColorValue} />
                    </div>
                  </div>
                </section>

                <section className="mb-10">
                  <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">Country</h3>
                  <div className="flex items-center gap-3 max-w-xs">
                    <select
                      value={countryValue}
                      onChange={(e) => setCountryValue(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-ink)] transition-colors cursor-pointer"
                    >
                      <option value="">No country</option>
                      {COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>{country.name}</option>
                      ))}
                    </select>
                    {countryValue && <Flag code={countryValue} size="text-xl" />}
                  </div>
                  <p className="text-xs text-[var(--color-ink-faint)] mt-2">
                    Optional. Shown as a flag on your profile.
                  </p>
                </section>

                <section className="mb-10">
                  <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">Profile visibility</h3>
                  <div className="inline-flex rounded-md border border-[var(--color-border)] overflow-hidden">
                    {[
                      { value: 'public', label: 'Public', description: 'Anyone can view your profile' },
                      { value: 'private', label: 'Private', description: 'Only you can view your profile' },
                    ].map((v) => (
                      <button
                        key={v.value}
                        onClick={() => setVisibilityValue(v.value)}
                        className={`px-4 py-2 text-sm transition-colors cursor-pointer ${
                          visibilityValue === v.value
                            ? 'bg-[var(--color-ink)] text-[var(--color-surface)] font-medium'
                            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-border)]/30'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--color-ink-faint)] mt-2">
                    {visibilityValue === 'private'
                      ? 'Your profile page will be hidden, but your public collections stay public.'
                      : 'Your profile page is visible to everyone.'}
                  </p>
                </section>

                <section className="pt-6 border-t border-[var(--color-border)]">
                  <div className="flex items-center gap-3">
                    <Button type="submit" disabled={savingProfile || !profileChanged}>
                      {savingProfile ? 'Saving...' : 'Save changes'}
                    </Button>
                    {profileError && (
                      <span className="text-xs text-[var(--color-danger)]">{profileError}</span>
                    )}
                    {profileSuccess && !profileError && (
                      <span className="text-xs text-[var(--color-success)]">{profileSuccess}</span>
                    )}
                  </div>
                </section>
              </form>
            )}

            {activeSection === 'appearance' && (
              <section>
                <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">Appearance</h3>
                <div className="inline-flex rounded-md border border-[var(--color-border)] overflow-hidden">
                  {themes.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setTheme(t.value)}
                      className={`px-4 py-2 text-sm transition-colors cursor-pointer ${
                        theme === t.value
                          ? 'bg-[var(--color-ink)] text-[var(--color-surface)] font-medium'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-border)]/30'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {activeSection === 'account' && (
              <section>
                <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-4">Account</h3>
                <div className="flex flex-col items-stretch gap-2 max-w-xs">
                  <div className="flex items-center justify-between px-3 py-2.5 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md">
                    <span className="text-sm text-[var(--color-ink-muted)]">Email</span>
                    <span className="text-sm text-[var(--color-ink)] truncate ml-4">{user.email}</span>
                  </div>
                  <Button onClick={() => setShowLogout(true)} variant="secondary" className="text-[var(--color-danger)] hover:text-[var(--color-danger)] mt-2">
                    Log out
                  </Button>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <ConfirmDialog
        open={showLogout}
        onClose={() => setShowLogout(false)}
        onConfirm={logout}
        title="Log out"
        message="Are you sure you want to log out?"
        confirmLabel="Log out"
        variant="primary"
      />
    </div>
  )
}