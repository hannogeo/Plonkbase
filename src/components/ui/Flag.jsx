import { WORLD, getContinentRegion } from '../../lib/regions'

export default function Flag({ code, size = 'text-base' }) {
  if (code === WORLD.code) {
    return <span className={`${size} leading-none shrink-0`}>{'\u{1F30D}'}</span>
  }
  if (getContinentRegion(code)) {
    return (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`${size} leading-none shrink-0`} aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
    )
  }
  return <span className={`fi fi-${code.toLowerCase()} ${size} leading-none shrink-0 rounded-[2px]`} />
}