import { COUNTRIES } from '../../lib/regions'
import Flag from '../ui/Flag'

export default function CountryField({ value, onChange }) {
  return (
    <section className="mb-10">
      <h3 className="font-serif text-base font-semibold text-[var(--color-ink)] mb-3">Country</h3>
      <div className="flex items-center gap-3 max-w-xs">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-2 text-sm bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-ink)] transition-colors cursor-pointer"
        >
          <option value="">No country</option>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>{country.name}</option>
          ))}
        </select>
        {value && <Flag code={value} size="text-xl" />}
      </div>
      <p className="text-xs text-[var(--color-ink-faint)] mt-2">
        Shown as a flag on your profile.
      </p>
    </section>
  )
}
