import { Link } from 'react-router-dom'
import Flag from '../ui/Flag'
import CollectionDescription from '../ui/CollectionDescription'
import { getRegion, WORLD } from '../../lib/regions'
import { publicMetaCount } from '../../hooks/useCollections'

const SKILL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export default function SavedCollectionCard({ saved, ownerPrivate = false, onUnsave, onTogglePin, layout = 'list' }) {
  const region = getRegion(saved.region)
  const skill = saved.skillLevel ? SKILL_LABELS[saved.skillLevel] : null
  const hideOwner = !!ownerPrivate
  const ownerSegment = hideOwner ? saved.ownerUid : saved.ownerUsername

  if (layout === 'cards') {
    return (
      <div className="group card-hover relative flex min-h-[140px] items-center gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 transition-all hover:border-[var(--color-border-hover)]">
        <Link to={`/${ownerSegment}/${saved.name}`} className="absolute inset-0 rounded-lg z-0" tabIndex={-1} />
        <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/60 text-2xl">{saved.emoji}</div>
        <div className="pointer-events-none relative z-10 min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)]">{saved.name}</h3>
              <p className="mt-1 text-xs tabular-nums text-[var(--color-ink-faint)]">{publicMetaCount(saved)} {publicMetaCount(saved) === 1 ? 'meta' : 'metas'}</p>
            </div>
            <div className="pointer-events-auto relative z-10 flex shrink-0 items-center gap-1">
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTogglePin(saved.id) }}
                className={`group/pin flex h-6 w-6 items-center justify-center rounded opacity-0 transition-all cursor-pointer group-hover:opacity-100 ${saved.pinned ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]'}`}
                title={saved.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
                aria-label={saved.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-all ${saved.pinned ? 'fill-current' : 'group-hover/pin:fill-current'}`}>
                  <path d="M12 17v5" />
                  <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z" />
                </svg>
              </button>
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); onUnsave(saved) }}
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-ink-faint)] transition-all cursor-pointer hover:bg-[var(--color-border)]/40 hover:text-[var(--color-danger)]"
                title="Remove from saved"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-[var(--color-ink-faint)]">
            by 
            {hideOwner ? (
              <span className="text-[var(--color-ink-muted)]">Private profile</span>
            ) : (
              <Link to={`/${ownerSegment}`} onClick={(e) => e.stopPropagation()} className="pointer-events-auto text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline underline-offset-2 transition-colors">{saved.ownerUsername}</Link>
            )}
          </p>
          <CollectionDescription description={saved.description} className="mt-1.5" />
          {(skill || region) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {skill && (<span className="inline-flex items-center rounded bg-[var(--color-border)]/40 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-muted)]">{skill}</span>)}
              {region && (<span className="inline-flex items-center gap-1 rounded bg-[var(--color-border)]/40 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-muted)]"><Flag code={region.code} size="text-[11px]" />{region.name}</span>)}
            </div>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="group card-hover relative bg-[var(--color-surface-raised)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-lg p-4 transition-all flex items-center gap-3">
      <Link
        to={`/${ownerSegment}/${saved.name}`}
        className="absolute inset-0 rounded-lg z-0"
        tabIndex={-1}
      />
      <div className="w-10 h-10 flex items-center justify-center rounded-lg text-xl shrink-0 border border-[var(--color-border)] bg-[var(--color-surface)]/60">
        {saved.emoji}
      </div>
      <div className="flex-1 min-w-0 relative z-10 pointer-events-none">
        <h3 className="text-sm font-medium text-[var(--color-ink)] truncate">
          {saved.name}
        </h3>
        <p className="text-xs text-[var(--color-ink-faint)] mt-0.5 tabular-nums flex items-center gap-1.5">
          <span>{publicMetaCount(saved)} {publicMetaCount(saved) === 1 ? 'meta' : 'metas'}</span>
          <span className="inline-flex items-center gap-0.5 text-[var(--color-ink-faint)]">
            by{' '}
            {hideOwner ? (
              <span className="text-[var(--color-ink-muted)]">Private profile</span>
            ) : (
              <Link
                to={`/${ownerSegment}`}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline underline-offset-2 transition-colors"
              >
                {saved.ownerUsername}
              </Link>
            )}
          </span>
        </p>
        <CollectionDescription description={saved.description} lines={1} className="mt-1" />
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
                {region.code === WORLD.code ? region.name : region.name}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="relative shrink-0 z-10 flex items-center gap-1">
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onTogglePin(saved.id)
          }}
          className={`group/pin w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer opacity-0 group-hover:opacity-100 ${
            saved.pinned
              ? 'text-[var(--color-accent)]'
              : 'text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]'
          }`}
          title={saved.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
          aria-label={saved.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-all ${
              saved.pinned ? 'fill-current' : 'group-hover/pin:fill-current'
            }`}>
            <path d="M12 17v5"/>
            <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z"/>
          </svg>
        </button>
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onUnsave(saved)
          }}
          className="opacity-100 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-border)]/40 transition-all cursor-pointer"
          title="Remove from saved"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
          </svg>
        </button>
      </div>
    </div>
  )
}