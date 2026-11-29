import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import { usePageMeta } from '../lib/seo'

export default function NotFound() {
  usePageMeta({
    title: 'Page not found | Plonkbase',
    description: 'The page you are looking for does not exist.',
    noindex: true,
  })

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center">
        <p className="font-serif text-7xl font-semibold tracking-tighter text-[var(--color-ink-faint)] mb-2">404</p>
        <p className="text-sm text-[var(--color-ink-muted)] mb-8">Page not found</p>
        <Link to="/">
          <Button variant="secondary">Back home</Button>
        </Link>
      </div>
    </div>
  )
}
