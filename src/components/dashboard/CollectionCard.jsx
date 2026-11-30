import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import EmojiPicker from './EmojiPicker'
import Flag from '../ui/Flag'
import CollectionDescription from '../ui/CollectionDescription'
import { getRegion, WORLD } from '../../lib/regions'

const SKILL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export default function CollectionCard({ collection, username, onEdit, onDelete, onUpdateEmoji, onTogglePin, layout = 'list' }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  const region = getRegion(collection.region)
  const skill = collection.skillLevel ? SKILL_LABELS[collection.skillLevel] : null

  useEffect(() => {
    if (!menuOpen) return
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [menuOpen])

  if (layout === "cards") {
    return (
      <div className={`group card-hover relative flex min-h-[140px] items-center gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 transition-all hover:border-[var(--color-border-hover)] ${menuOpen ? 'z-20' : ''}`}>
        <Link to={`/${username}/${collection.name}`} className="absolute inset-0 rounded-lg z-0" tabIndex={-1} />
        <EmojiPicker value={collection.emoji || ""} onChange={(e) => onUpdateEmoji(collection.id, e)}>
          <div className="group/emoji relative z-10 flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/60 text-2xl transition-colors hover:bg-[var(--color-border)]/40" title="Change icon">
            {collection.emoji || (
              <svg width="26" height="26" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-[var(--color-ink-faint)]">
                <circle cx="10" cy="10" r="8" strokeDasharray="3 3" />
              </svg>
            )}
            {collection.emoji && (
              <span onClick={(e) => { e.stopPropagation(); onUpdateEmoji(collection.id, "") }} className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[10px] leading-none text-[var(--color-ink-muted)] opacity-0 transition-all hover:border-[var(--color-danger)]/30 hover:text-[var(--color-danger)] pointer-events-none group-hover/emoji:pointer-events-auto group-hover/emoji:opacity-100" title="Remove icon">&times;</span>
            )}
          </div>
        </EmojiPicker>
        <div className="pointer-events-none relative z-10 min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)]">{collection.name}</h3>
              <p className="mt-1 text-xs tabular-nums text-[var(--color-ink-faint)]">{collection.metaCount || 0} {collection.metaCount === 1 ? "meta" : "metas"}</p>
            </div>
            <div className="pointer-events-auto relative z-10 flex shrink-0 items-center gap-1" ref={menuRef}>
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTogglePin(collection.id) }}
                className={`group/pin flex h-6 w-6 items-center justify-center rounded opacity-0 transition-all cursor-pointer group-hover:opacity-100 ${collection.pinned ? "text-[var(--color-accent)]" : "text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"}`}
                title={collection.pinned ? "Unpin from dashboard" : "Pin to dashboard"}
                aria-label={collection.pinned ? "Unpin from dashboard" : "Pin to dashboard"}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-all ${collection.pinned ? "fill-current" : "group-hover/pin:fill-current"}`}>
                  <path d="M12 17v5" />
                  <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z" />
                </svg>
              </button>
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenuOpen((o) => !o) }}
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-ink-faint)] opacity-0 transition-all cursor-pointer hover:bg-[var(--color-border)]/40 hover:text-[var(--color-ink)] group-hover:opacity-100"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                  <circle cx="8" cy="3" r="1.5" />
                  <circle cx="8" cy="8" r="1.5" />
                  <circle cx="8" cy="13" r="1.5" />
                </svg>
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-20 mt-1 min-w-[120px] rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] py-1 shadow-sm">
                  <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenuOpen(false); onEdit(collection) }} className="w-full px-3 py-2 text-left text-sm text-[var(--color-ink)] transition-colors cursor-pointer hover:bg-[var(--color-border)]/30">Edit</button>
                  <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenuOpen(false); onDelete(collection) }} className="w-full px-3 py-2 text-left text-sm text-[var(--color-danger)] transition-colors cursor-pointer hover:bg-[var(--color-danger)]/5">Delete</button>
                </div>
              )}
            </div>
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-muted)]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {collection.visibility === "public" ? (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </>
              ) : (
                <>
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </>
              )}
            </svg>
            {collection.visibility === "public" ? "Public" : "Private"}
          </div>
          <CollectionDescription description={collection.description} className="mt-1.5" />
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
    <div className={`group card-hover relative bg-[var(--color-surface-raised)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-lg p-4 transition-all flex items-center gap-3 ${menuOpen ? 'z-20' : ''}`}>
      <Link
        to={`/${username}/${collection.name}`}
        className="absolute inset-0 rounded-lg z-0"
        tabIndex={-1}
      />
      <EmojiPicker
        value={collection.emoji || ''}
        onChange={(e) => onUpdateEmoji(collection.id, e)}
      >
        <div
          className="group/emoji relative z-10 w-10 h-10 flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/60 hover:bg-[var(--color-border)]/40 transition-colors text-xl shrink-0 cursor-pointer"
          title="Change icon"
        >
          {collection.emoji || (
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-[var(--color-ink-faint)]">
              <circle cx="10" cy="10" r="8" strokeDasharray="3 3"/>
            </svg>
          )}
          {collection.emoji && (
            <span
              onClick={(e) => { e.stopPropagation(); onUpdateEmoji(collection.id, '') }}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] hover:border-[var(--color-danger)]/30 flex items-center justify-center cursor-pointer text-[10px] leading-none transition-all opacity-0 group-hover/emoji:opacity-100 pointer-events-none group-hover/emoji:pointer-events-auto"
              title="Remove icon"
            >
              &times;
            </span>
          )}
        </div>
      </EmojiPicker>
      <div className="flex-1 min-w-0 relative z-10 pointer-events-none">
        <h3 className="text-sm font-medium text-[var(--color-ink)] truncate">
          {collection.name}
        </h3>
        <p className="text-xs text-[var(--color-ink-faint)] mt-0.5 tabular-nums flex items-center gap-1.5">
          <span>{collection.metaCount || 0} {collection.metaCount === 1 ? 'meta' : 'metas'}</span>
          {collection.visibility === 'public' && (
            <span className="inline-flex items-center gap-0.5 text-[var(--color-ink-faint)]">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
              Public
            </span>
          )}
          {collection.visibility !== 'public' && (
            <span className="inline-flex items-center gap-0.5 text-[var(--color-ink-faint)]">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              Private
            </span>
          )}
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
                {region.code === WORLD.code ? region.name : region.name}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="relative shrink-0 z-10 flex items-center gap-1" ref={menuRef}>
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onTogglePin(collection.id)
          }}
          className={`group/pin w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer opacity-0 group-hover:opacity-100 ${
            collection.pinned
              ? 'text-[var(--color-accent)]'
              : 'text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]'
          }`}
          title={collection.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
          aria-label={collection.pinned ? 'Unpin from dashboard' : 'Pin to dashboard'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-all ${
              collection.pinned ? 'fill-current' : 'group-hover/pin:fill-current'
            }`}>
            <path d="M12 17v5"/>
            <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z"/>
          </svg>
        </button>
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setMenuOpen((o) => !o)
          }}
          className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] hover:bg-[var(--color-border)]/40 transition-all cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
            <circle cx="8" cy="3" r="1.5"/>
            <circle cx="8" cy="8" r="1.5"/>
            <circle cx="8" cy="13" r="1.5"/>
          </svg>
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-full mt-1 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md shadow-sm py-1 min-w-[120px] z-20">
            <button
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setMenuOpen(false)
                onEdit(collection)
              }}
              className="w-full text-left px-3 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-border)]/30 transition-colors cursor-pointer"
            >
              Edit
            </button>
            <button
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setMenuOpen(false)
                onDelete(collection)
              }}
              className="w-full text-left px-3 py-2 text-sm text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5 transition-colors cursor-pointer"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  )
}