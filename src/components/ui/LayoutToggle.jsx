const options = [
  {
    value: 'cards',
    label: 'Cards',
    icon: (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <rect x="2" y="2" width="5" height="5" rx="0.75" />
        <rect x="9" y="2" width="5" height="5" rx="0.75" />
        <rect x="2" y="9" width="5" height="5" rx="0.75" />
        <rect x="9" y="9" width="5" height="5" rx="0.75" />
      </svg>
    ),
  },  {
    value: 'list',
    label: 'List',
    icon: (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <line x1="6" y1="4" x2="14" y2="4" />
        <line x1="6" y1="8" x2="14" y2="8" />
        <line x1="6" y1="12" x2="14" y2="12" />
        <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
        <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
        <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
      </svg>
    ),
  },

]

export default function LayoutToggle({ value, onChange }) {
  return (
    <div className="inline-flex shrink-0 overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Layout">
      {options.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            title={option.label + " view"}
            className={'flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ' + (
              active
                ? 'bg-[var(--color-ink)] text-[var(--color-surface)]'
                : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-border)]/30 hover:text-[var(--color-ink)]'
            )}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
