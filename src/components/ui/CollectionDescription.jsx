export default function CollectionDescription({ description, lines = 2, className = '' }) {
  const text = typeof description === 'string' ? description.trim() : ''
  if (!text) return null

  const clamp = lines === 1 ? 'line-clamp-1' : 'line-clamp-2'
  return (
    <p className={`${clamp} text-[11px] leading-snug text-[var(--color-ink-muted)] ${className}`}>
      {text}
    </p>
  )
}
