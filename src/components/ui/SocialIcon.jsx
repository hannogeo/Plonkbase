const BRAND_COLORS = {
  twitch: '#9146FF',
  youtube: '#FF0000',
  geoguessr: '#CF142B',
  website: 'var(--color-accent)',
}

function svgProps(size, className, color) {
  return {
    width: size,
    height: size,
    className,
    style: { color },
    'aria-hidden': 'true',
  }
}

export default function SocialIcon({ platform, size = 16, className = '' }) {
  const color = BRAND_COLORS[platform] || BRAND_COLORS.website

  if (platform === 'twitch') {
    return (
      <svg {...svgProps(size, className, color)} viewBox="0 0 24 24" fill="currentColor">
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
      </svg>
    )
  }

  if (platform === 'youtube') {
    return (
      <svg {...svgProps(size, className, color)} viewBox="0 0 24 24" fill="currentColor">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    )
  }

  if (platform === 'geoguessr') {
    return (
      <svg {...svgProps(size, className, color)} viewBox="3.55 0 295.89 346" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M151.495 0C70.1027 0 3.85529 64.0759 3.56303 142.938C3.27078 159.725 10.0552 226.772 120.214 333.458C128.856 341.816 140.181 346 151.495 346C162.809 346 174.124 341.816 182.766 333.458C292.945 226.772 299.73 159.725 299.438 142.938C299.145 64.0759 232.887 0 151.495 0" />
        <path fill="#fff" fillRule="evenodd" clipRule="evenodd" d="M255.225 143.456C255.225 87.8795 208.893 42.8242 151.496 42.8242C94.1208 42.8242 47.7883 87.8795 47.7883 143.456C47.7883 143.456 44.3126 199.386 151.496 303.181C258.69 199.386 255.225 143.456 255.225 143.456ZM178.738 117.078C178.727 131.622 166.536 143.436 151.506 143.436C136.476 143.436 124.295 131.622 124.295 117.078C124.295 102.444 136.476 90.6799 151.506 90.6799C166.546 90.6799 178.738 102.454 178.738 117.078Z" />
      </svg>
    )
  }

  return (
    <svg
      {...svgProps(size, className, color)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3z" />
    </svg>
  )
}
