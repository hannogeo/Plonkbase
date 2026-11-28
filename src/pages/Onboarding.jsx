import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { setBio, setCountry, setLinks, setOnboarded, setProfileVisibility } from '../lib/users'
import { cleanLinks } from '../lib/links'
import AvatarUploader from '../components/profile/AvatarUploader'
import BioField from '../components/profile/BioField'
import CountryField from '../components/profile/CountryField'
import SocialLinksEditor from '../components/profile/SocialLinksEditor'
import AvatarMenu from '../components/ui/AvatarMenu'
import Button from '../components/ui/Button'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import Logo from '../components/ui/Logo'
import { avatarColorFromUsername } from '../lib/avatar'
import { usePageMeta } from '../lib/seo'

export default function Onboarding() {
  const { user, userProfile, setUserProfile, loading } = useAuth()
  const navigate = useNavigate()

  const [bio, setBioValue] = useState(userProfile?.bio || '')
  const [country, setCountryValue] = useState(userProfile?.country || '')
  const [photoURL, setPhotoURL] = useState(userProfile?.photoURL || null)
  const [links, setLinksValue] = useState(cleanLinks(userProfile?.links))
  const [visibility, setVisibility] = useState(userProfile?.profileVisibility || 'public')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  usePageMeta({
    title: 'Set up your profile | Meta Collections',
    description: 'Add a few details to your Meta Collections profile.',
    noindex: true,
  })

  if (loading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (!userProfile) return <LoadingSpinner />

  function handlePhotoChange(url) {
    setPhotoURL(url)
    setUserProfile((current) => current ? { ...current, photoURL: url } : current)
  }

  async function finish(saveDetails) {
    setError('')
    setBusy(true)
    try {
      const cleanedLinks = cleanLinks(links)
      const trimmedBio = bio.trim()
      if (saveDetails) {
        if (trimmedBio.length > 200) throw new Error('Bio must be 200 characters or fewer')
        await setBio(user.uid, trimmedBio || null)
        await setCountry(user.uid, country || null)
        await setLinks(user.uid, cleanedLinks)
        if (visibility !== (userProfile.profileVisibility || 'public')) {
          await setProfileVisibility(user.uid, visibility)
        }
      }
      await setOnboarded(user.uid)
      setUserProfile({
        ...userProfile,
        onboarded: true,
        bio: saveDetails ? (trimmedBio || null) : (userProfile.bio || null),
        country: saveDetails ? (country || null) : (userProfile.country || null),
        links: saveDetails ? cleanedLinks : cleanLinks(userProfile.links),
        profileVisibility: saveDetails ? visibility : (userProfile.profileVisibility || 'public'),
        photoURL,
      })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Could not save your profile')
    } finally {
      setBusy(false)
    }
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
        <p className="eyebrow mb-2">Getting started</p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--color-ink)] mb-2">
          Set up your profile
        </h1>
        <p className="text-sm text-[var(--color-ink-muted)] mb-10">
          You can change all of these later in Settings.
        </p>

        <section className="mb-10">
          <h2 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-4">Profile picture</h2>
          <AvatarUploader
            uid={user.uid}
            username={userProfile.username}
            color={avatarColorFromUsername(userProfile.username)}
            photoURL={photoURL}
            onChange={handlePhotoChange}
          />
        </section>

        <BioField value={bio} onChange={setBioValue} />
        <CountryField value={country} onChange={setCountryValue} />
        <SocialLinksEditor links={links} onChange={setLinksValue} />

        <section className="mb-10">
          <h2 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">
            Profile visibility
          </h2>
          <div className="inline-flex rounded-md border border-[var(--color-border)] overflow-hidden">
            {[
              { value: 'public', label: 'Public' },
              { value: 'private', label: 'Private' },
            ].map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setVisibility(v.value)}
                className={`px-4 py-2 text-sm transition-colors cursor-pointer ${
                  visibility === v.value
                    ? 'bg-[var(--color-ink)] text-[var(--color-surface)] font-medium'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-border)]/30'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--color-ink-faint)] mt-2">
            {visibility === 'private'
              ? 'Your profile page will be hidden, but your public collections stay public.'
              : 'Your profile page is visible to everyone.'}
          </p>
        </section>

        {error && <p className="text-sm text-[var(--color-danger)] mb-4">{error}</p>}

        <div className="pt-6 border-t border-[var(--color-border)] flex items-center gap-4">
          <Button onClick={() => finish(true)} disabled={busy}>
            {busy ? 'Saving...' : 'Continue'}
          </Button>
          <button
            type="button"
            onClick={() => finish(false)}
            disabled={busy}
            className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] underline underline-offset-2 decoration-[var(--color-border)] transition-colors cursor-pointer disabled:opacity-40"
          >
            Skip for now
          </button>
        </div>
      </main>
    </div>
  )
}
