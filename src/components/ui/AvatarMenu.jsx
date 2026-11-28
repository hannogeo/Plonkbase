import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { avatarColorFromUsername } from '../../lib/avatar'
import Avatar from './Avatar'

const CLOSE_DELAY = 300
const ANIMATION_MS = 120
const FAR_DISTANCE = 28

function distanceToRect(x, y, rect) {
  const dx = Math.max(rect.left - x, 0, x - rect.right)
  const dy = Math.max(rect.top - y, 0, y - rect.bottom)
  return Math.hypot(dx, dy)
}

export default function AvatarMenu({ size = 30 }) {
  const { userProfile, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const ref = useRef(null)
  const closeTimer = useRef(null)
  const animationTimer = useRef(null)
  const menuRef = useRef(null)

  const username = userProfile?.username || ''
  const color = avatarColorFromUsername(username)

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [])

  const clearTimers = useCallback(() => {
    clearCloseTimer()
    if (animationTimer.current) {
      clearTimeout(animationTimer.current)
      animationTimer.current = null
    }
  }, [clearCloseTimer])

  const openMenu = useCallback(() => {
    clearTimers()
    setClosing(false)
    setOpen(true)
  }, [clearTimers])

  const beginClose = useCallback(() => {
    clearCloseTimer()
    if (!open || closing) return
    setClosing(true)
    animationTimer.current = setTimeout(() => {
      animationTimer.current = null
      setOpen(false)
      setClosing(false)
    }, ANIMATION_MS)
  }, [clearCloseTimer, open, closing])

  const scheduleClose = useCallback(() => {
    clearCloseTimer()
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      beginClose()
    }, CLOSE_DELAY)
  }, [clearCloseTimer, beginClose])

  useEffect(() => {
    if (!open) return
    function handlePointerDown(e) {
      if (ref.current && !ref.current.contains(e.target)) beginClose()
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') beginClose()
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, beginClose])

  useEffect(() => {
    if (!open || closing) return
    function handleMouseMove(e) {
      const menuRect = menuRef.current?.getBoundingClientRect()
      const triggerRect = ref.current?.getBoundingClientRect()
      if (!menuRect || !triggerRect) return
      const distance = Math.min(
        distanceToRect(e.clientX, e.clientY, menuRect),
        distanceToRect(e.clientX, e.clientY, triggerRect)
      )
      if (distance > FAR_DISTANCE) beginClose()
    }
    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [open, closing, beginClose])

  useEffect(() => () => clearTimers(), [clearTimers])

  function go(path) {
    beginClose()
    navigate(path)
  }

  return (
    <div
      className="relative flex items-center shrink-0"
      ref={ref}
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => (open && !closing ? beginClose() : openMenu())}
        className="inline-flex items-center justify-center leading-none rounded-full hover:ring-2 hover:ring-[var(--color-accent)]/40 transition-shadow cursor-pointer"
        title={username}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open && !closing}
      >
        <Avatar username={username} color={color} photoURL={userProfile?.photoURL} size={size} />
      </button>
      {open && (
        <>
          <div className="absolute right-0 top-full w-40 h-2" aria-hidden="true" />
          <div
            ref={menuRef}
            role="menu"
            className={`absolute right-0 top-full mt-2 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md shadow-sm py-1 w-40 z-50 ${
              closing ? 'animate-menu-pop-out pointer-events-none' : 'animate-menu-pop-in'
            }`}
          >
            <div className="px-3 py-1.5 text-xs text-[var(--color-ink-faint)] truncate border-b border-[var(--color-border)]/50 mb-1">
              {isAdmin ? `${username} · Admin` : username}
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => go(`/${username}`)}
              className="w-full text-left px-3 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-border)]/30 transition-colors cursor-pointer"
            >
              Profile
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => go('/settings')}
              className="w-full text-left px-3 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-border)]/30 transition-colors cursor-pointer"
            >
              Settings
            </button>
          </div>
        </>
      )}
    </div>
  )
}
