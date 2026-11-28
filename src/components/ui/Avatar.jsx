import { useEffect, useState } from 'react'
import { avatarLetter } from '../../lib/avatar'

export default function Avatar({ username, color, photoURL, size = 32, className = '' }) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => setImageFailed(false), [photoURL])

  if (photoURL && !imageFailed) {
    return (
      <img
        src={photoURL}
        alt={username ? `${username}'s avatar` : 'Avatar'}
        onError={() => setImageFailed(true)}
        className={`block rounded-full object-cover select-none ${className}`}
        style={{ width: size, height: size }}
      />
    )
  }

  const hasName = Boolean(username) && Boolean(color)
  if (!hasName) {
    return (
      <div
        className={`flex items-center justify-center rounded-full select-none ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: 'var(--color-border)',
        }}
      />
    )
  }
  const letter = avatarLetter(username)
  return (
    <div
      className={`flex items-center justify-center rounded-full select-none font-medium ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: Math.round(size * 0.45),
        color: '#fff',
      }}
    >
      {letter}
    </div>
  )
}