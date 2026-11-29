import { Link, Navigate } from 'react-router-dom'
import { MapContainer } from 'react-leaflet'
import MapTileLayer from '../components/collection/MapTileLayer'
import AreaOverlay from '../components/collection/AreaOverlay'
import { useAuth } from '../contexts/AuthContext'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import Button from '../components/ui/Button'
import Flag from '../components/ui/Flag'
import Logo from '../components/ui/Logo'
import { ArrowRight, ArrowLeft } from '../components/ui/Arrow'
import { usePageMeta } from '../lib/seo'

function Figure({ children }) {
  return (
    <div className="relative rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] overflow-hidden shadow-sm">
      <div className="pointer-events-none">{children}</div>
    </div>
  )
}

function DashboardMockup() {
  return (
    <div className="bg-[var(--color-surface)]">
      <div className="h-11 border-b border-[var(--color-border)] flex items-center px-5">
        <span className="flex items-center gap-1.5 text-xs font-semibold tracking-tight text-[var(--color-ink)]">
          <Logo size={13} />
          Meta Collections
        </span>
        <div className="ml-auto w-4 h-4 rounded-full bg-[var(--color-border)]/50" />
      </div>
      <div className="px-8 py-8">
        <h3 className="font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)] mb-5">Your collections</h3>
        <div className="space-y-3">
          <MockCard emoji={'\u{1F3F0}'} name="Europe" metas="2" visibility="Private" skill="Beginner" region="Estonia" regionCode="EE" />
          <MockCard emoji={'\u{1F310}'} name="Public" metas="157" visibility="Public" skill="Advanced" region="World" regionCode="world" />
          <MockCard emoji={'\u{1F510}'} name="Top Secret" metas="19" visibility="Private" />
          <div className="border border-dashed border-[var(--color-border)] rounded-lg p-4 flex items-center gap-3 text-[var(--color-ink-faint)]">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="shrink-0">
              <line x1="10" y1="4" x2="10" y2="16" />
              <line x1="4" y1="10" x2="16" y2="10" />
            </svg>
            <span className="text-[11px] font-medium">New collection</span>
          </div>
        </div>
<h3 className="text-sm font-semibold tracking-tight text-[var(--color-ink)] mt-8 mb-3">Saved collections</h3>
          <div className="space-y-3">
            <MockCard emoji={'\u{1F5FA}'} name="World" metas="83" skill="Intermediate" region="World" regionCode="world" by="pandazan_" />
            <MockCard emoji={'\u{1F3DD}'} name="Islands" metas="41" skill="Beginner" region="Greece" regionCode="GR" by="vikoisdumb" />
          </div>
      </div>
    </div>
  )
}

function CollectionMockup() {
  return (
    <div className="bg-[var(--color-surface)] relative">
      <div className="h-11 border-b border-[var(--color-border)] flex items-center justify-between gap-4 px-8">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center gap-1 text-xs text-[var(--color-ink-muted)] shrink-0">
            <ArrowLeft size={11} /> All
          </span>
          <span className="text-lg">{'\u{1F3F0}'}</span>
          <span className="text-xs font-semibold tracking-tight text-[var(--color-ink)] truncate">Europe</span>
          <span className="text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--color-border)] text-[var(--color-ink-faint)] shrink-0">
            Private
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-ink-faint)]">2 metas</span>
          <span className="text-[11px] font-medium text-[var(--color-surface)] bg-[var(--color-ink)] rounded-md px-2.5 py-1">
            + Add meta
          </span>
        </div>
      </div>
      <div className="px-8 py-6 space-y-3">
        <MockMeta
          number={1}
          text="Estonia uses red chevrons with white arrows."
          center={[58.65, 25.5]}
          zoom={5}
          area={{ level: 'country', code: 'EE', name: 'Estonia' }}
          pano="/mock-estonia.jpg?v=3"
          linkTitle="Estonia"
        />
        <MockMeta
          number={2}
          text="The Netherlands has long yellow license plates with a blue strip on the left."
          center={[52.15, 5.3]}
          zoom={5}
          area={{ level: 'country', code: 'NL', name: 'Netherlands' }}
          pano="/mock-netherlands.jpg?v=4"
          linkTitle="Netherlands"
        />
      </div>
    </div>
  )
}

function MockCard({ emoji, name, metas, visibility, skill, region, regionCode, by }) {
  const lockIcon = visibility === 'Private' ? (
    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  ) : (
    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="2" y1="12" x2="22" y2="12"/>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
    </svg>
  )
  return (
    <div className="bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-lg p-4 flex items-center gap-3">
      <span className="text-lg shrink-0">{emoji}</span>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-[var(--color-ink)] truncate">{name}</div>
        <div className="text-[11px] text-[var(--color-ink-faint)] mt-0.5 flex items-center gap-1.5">
          <span>{metas} metas</span>
          {visibility && (
            <span className="inline-flex items-center gap-0.5 text-[var(--color-ink-faint)]">
              {lockIcon}
              {visibility}
            </span>
          )}
          {by && (
            <span className="inline-flex items-center gap-0.5 text-[var(--color-ink-faint)]">
              by <span className="text-[var(--color-ink-muted)]">{by}</span>
            </span>
          )}
        </div>
        {(skill || region) && (
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {skill && (
              <span className="px-1.5 py-0.5 text-[9px] font-medium rounded bg-[var(--color-border)]/40 text-[var(--color-ink-muted)]">
                {skill}
              </span>
            )}
            {region && (
              <span className="px-1.5 py-0.5 text-[9px] font-medium rounded bg-[var(--color-border)]/40 text-[var(--color-ink-muted)] inline-flex items-center gap-1">
                <Flag code={regionCode || 'world'} size="text-[10px]" />
                {region}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MockMeta({ number, text, center, zoom, area, pano, linkTitle }) {
  return (
    <div className="bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-lg p-4">
      <div className="flex gap-3">
        <div className="w-5 shrink-0 pt-0.5">
          <span className="text-[11px] font-medium text-[var(--color-ink-faint)]">{number}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-[var(--color-ink)] leading-relaxed">{text}</p>
          <div className="mt-3 flex h-44 rounded-md border border-[var(--color-border)] overflow-hidden pointer-events-none">
            <div className="relative w-1/2 min-w-0 h-full border-r border-[var(--color-border)]">
              <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} attributionControl={false} zoomControl={false} dragging={false} doubleClickZoom={false} touchZoom={false} keyboard={false} style={{ height: '100%', width: '100%' }} className="mock-map">
                <MapTileLayer />
                <AreaOverlay areas={[area]} />
              </MapContainer>
            </div>
            <div className="w-1/2 min-w-0 h-full bg-[var(--color-surface-sunken)]">
              <img src={pano} alt={linkTitle} className="w-full h-full object-cover" />
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-[var(--color-ink-muted)]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-60">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
            <span className="truncate">{linkTitle}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  )
}

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3"/>
      <circle cx="6" cy="12" r="3"/>
      <circle cx="18" cy="19" r="3"/>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
    </svg>
  )
}

function CompassIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  )
}

function Feature({ index, icon, title, description }) {
  return (
    <div className="bg-[var(--color-surface-raised)] p-6 sm:p-7">
      <div className="flex items-center justify-between mb-8">
        <span className="w-9 h-9 rounded-md border border-[var(--color-border)] flex items-center justify-center text-[var(--color-ink-muted)]">
          {icon}
        </span>
        <span className="font-mono text-[11px] text-[var(--color-ink-faint)]">0{index}</span>
      </div>
      <h3 className="text-sm font-medium text-[var(--color-ink)] mb-1.5">{title}</h3>
      <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">{description}</p>
    </div>
  )
}

export default function Home() {
  const { user, loading: authLoading } = useAuth()

  usePageMeta({
    title: 'Meta Collections - GeoGuessr metas, in one place',
    description: 'Store your GeoGuessr metas in one place - organize tips and tricks by region and skill level, search them, and reference them while you play.',
  })

  if (authLoading) return <LoadingSpinner />
  if (user) return <Navigate to="/dashboard" replace />

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--color-ink)]">
            <Logo />
            Meta Collections
          </span>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors">
              Log in
            </Link>
            <Link to="/signup">
              <Button>Sign up</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 dot-grid-fade opacity-70 pointer-events-none" aria-hidden="true" />
          <div className="relative max-w-5xl mx-auto px-6 pt-16 pb-20 sm:pt-24 sm:pb-24">
            <div className="max-w-3xl">
              <p className="eyebrow mb-6">GeoGuessr meta organizer</p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[var(--color-ink)] leading-[1.02]">
                Your GeoGuessr metas,<br />in one place.
              </h1>
              <p className="text-base sm:text-lg text-[var(--color-ink-muted)] mt-6 leading-relaxed max-w-lg">
                Your metas are scattered across Discord, notes apps, and
                bookmarks you'll never open again. Put them somewhere
                you can actually find them.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-9">
                <Link to="/signup">
                  <Button>Get started</Button>
                </Link>
                <Link to="/login" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors px-3 py-2">
                  I already have an account
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-16 sm:pb-20">
          <Link
            to="/discover"
            className="group relative flex items-center justify-between gap-4 w-full bg-[var(--color-surface-raised)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] rounded-xl pl-5 pr-6 py-5 transition-colors overflow-hidden"
          >
            <span className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--color-accent)]" aria-hidden="true" />
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[var(--color-ink)] text-[var(--color-surface)] flex items-center justify-center shrink-0">
                <CompassIcon />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-medium text-[var(--color-ink)]">Browse public collections</h3>
                  <span className="hidden sm:inline font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--color-accent)]">No sign-in</span>
                </div>
                <p className="text-sm text-[var(--color-ink-muted)] line-clamp-2 sm:truncate">
                  Check out the most saved metas right away.
                </p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)] transition-colors shrink-0">
              Discover
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-24">
          <div className="flex items-end justify-between mb-4">
            <span className="eyebrow">The dashboard</span>
            <span className="font-mono text-[11px] text-[var(--color-ink-faint)]">Fig. 01</span>
          </div>
          <Figure>
            <DashboardMockup />
          </Figure>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-24">
          <div className="flex items-end justify-between gap-6 mb-10 border-t border-[var(--color-border)] pt-6">
            <div>
              <p className="eyebrow mb-3">What you get</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
                Maps, Street View, and a share link.
              </h2>
            </div>
            <span className="hidden sm:block font-mono text-[11px] text-[var(--color-ink-faint)] shrink-0 pb-1">01 &mdash; 03</span>
          </div>
          <div className="grid sm:grid-cols-3 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-xl overflow-hidden">
            <Feature
              index={1}
              icon={<PinIcon />}
              title="Mark things on a map"
              description="Explain your meta, then drop pins or highlight the countries and regions it applies to."
            />
            <Feature
              index={2}
              icon={<LinkIcon />}
              title="Add Street View links"
              description="Pick the exact Street View frame for each card, so the view is never up for interpretation."
            />
            <Feature
              index={3}
              icon={<ShareIcon />}
              title="Go public or stay private"
              description="Public collections give anyone read-only access with just a URL. Private ones stay yours."
            />
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-24">
          <div className="flex items-end justify-between mb-4">
            <span className="eyebrow">A collection</span>
            <span className="font-mono text-[11px] text-[var(--color-ink-faint)]">Fig. 02</span>
          </div>
          <Figure>
            <CollectionMockup />
          </Figure>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-xs text-[var(--color-ink-faint)]">
            <Logo size={16} />
            <span className="font-medium text-[var(--color-ink-muted)]">Meta Collections</span>
          </span>
          <span className="text-xs text-[var(--color-ink-faint)]">
            Made by{' '}
            <Link to="/hannogeo" className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors">
              hannogeo
            </Link>
          </span>
          <span className="text-xs text-[var(--color-ink-faint)]">
            Bugs or ideas? DM <span className="text-[var(--color-ink-muted)]">hannogeo</span> on Discord.
          </span>
          <a href="https://github.com/hannogeo/meta-collections" target="_blank" rel="noopener noreferrer" className="text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-colors">
            GitHub
          </a>
        </div>
      </footer>
    </div>
  )
}
