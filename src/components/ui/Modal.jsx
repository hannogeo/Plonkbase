import { useEffect } from 'react'

export default function Modal({ open, onClose, title, children, wide, extraWide, dense }) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open])

  useEffect(() => {
    function handleEscape(e) {
      if (e.key === 'Escape' && open) onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className={`relative flex flex-col bg-[var(--color-surface-raised)] border border-[var(--color-border)] shadow-lg rounded-xl w-full ${extraWide ? 'max-w-7xl' : wide ? 'max-w-2xl' : 'max-w-md'} ${dense ? 'max-h-[calc(100vh-2rem)] overflow-hidden' : 'max-h-[92vh] overflow-y-auto'}`}>
        <div className={`flex shrink-0 items-center justify-between ${dense ? 'px-6 py-3.5 border-b border-[var(--color-border)]' : 'px-6 pt-6 pb-4'}`}>
          <h2 className="font-serif text-lg font-semibold text-[var(--color-ink)]">{title}</h2>
          <button
            onClick={onClose}
            className="text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] transition-colors text-lg leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>
        <div className={`${dense ? 'min-h-0 flex-1 overflow-y-auto px-6 py-5' : 'px-6 pb-6'}`}>
          {children}
        </div>
      </div>
    </div>
  )
}
