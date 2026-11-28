export default function BioField({ value, onChange }) {
  return (
    <section className="mb-10">
      <div className="flex items-end justify-between gap-4 mb-3">
        <h3 className="font-serif text-base font-semibold text-[var(--color-ink)]">Bio</h3>
        <span className="font-mono text-[10px] text-[var(--color-ink-faint)] tabular-nums">{value.length}/200</span>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={200}
        rows={3}
        placeholder="A little about you"
        className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors resize-y"
      />
      <p className="text-xs text-[var(--color-ink-faint)] mt-2">
        Shown on your profile.
      </p>
    </section>
  )
}
