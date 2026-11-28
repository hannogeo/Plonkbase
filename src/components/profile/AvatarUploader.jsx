import { useRef, useState } from 'react'
import Avatar from '../ui/Avatar'
import { uploadAvatar } from '../../lib/avatarUpload'
import { setPhotoURL } from '../../lib/users'

export default function AvatarUploader({ uid, username, color, photoURL, onChange, size = 64 }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const url = await uploadAvatar(file)
      await setPhotoURL(uid, url)
      onChange(url)
    } catch (err) {
      setError(err.message || 'Could not upload that image')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    setBusy(true)
    setError('')
    try {
      await setPhotoURL(uid, null)
      onChange(null)
    } catch {
      setError('Could not remove the image')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex items-center gap-6">
        <Avatar username={username} color={color} photoURL={photoURL} size={size} />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 text-xs rounded-md border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)] transition-colors cursor-pointer disabled:opacity-40"
          >
            {busy ? 'Working...' : photoURL ? 'Replace image' : 'Upload image'}
          </button>
          {photoURL && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="px-3 py-1.5 text-xs rounded-md border border-[var(--color-border)] text-[var(--color-ink-faint)] hover:text-[var(--color-danger)] hover:border-[var(--color-danger)]/30 transition-colors cursor-pointer disabled:opacity-40"
            >
              Remove
            </button>
          )}
        </div>
      </div>
      <p className="text-xs text-[var(--color-ink-faint)] mt-3">
        A photo helps people recognize you.
      </p>
      {error && <p className="text-xs text-[var(--color-danger)] mt-2">{error}</p>}
    </div>
  )
}
