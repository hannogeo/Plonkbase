import { SOCIAL_PLATFORMS, normalizeSocialValue } from '../../lib/links'
import SocialIcon from '../ui/SocialIcon'

export default function SocialLinksEditor({ links, onChange }) {
  function update(key, value) {
    const next = { ...links }
    if (value) next[key] = value
    else delete next[key]
    onChange(next)
  }

  return (
    <section className="mb-10">
      <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-1">Links</h3>
      <p className="text-xs text-[var(--color-ink-faint)] mb-4">
        Add your profiles below. Use a full URL for your website.
      </p>
      <div className="space-y-3 max-w-md">
        {SOCIAL_PLATFORMS.map((platform) => (
          <div key={platform.key} className="flex items-center gap-3">
            <span className="w-5 flex justify-center shrink-0">
              <SocialIcon platform={platform.key} size={16} />
            </span>
            <input
              type="text"
              inputMode={platform.key === 'website' ? 'url' : 'text'}
              value={links[platform.key] || ''}
              onChange={(e) => update(platform.key, e.target.value)}
              onBlur={(e) => update(platform.key, normalizeSocialValue(platform.key, e.target.value))}
              placeholder={platform.placeholder}
              className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
            />
            <span className="w-20 text-xs text-[var(--color-ink-faint)] shrink-0">{platform.label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
