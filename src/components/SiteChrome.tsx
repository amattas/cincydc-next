import { signOut } from 'firebase/auth'
import type { CSSProperties, ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Wordmark } from '../ds/components/core/Wordmark'
import { useAuth } from '../lib/auth'
import { auth } from '../lib/firebase'

const NAV_LINKS: [string, string][] = [
  ['/', 'Home'],
  ['/schedule', 'Schedule'],
  ['/conduct', 'Conduct'],
  ['/faq', 'FAQ'],
  ['/join', 'Join'],
  ['/members', 'Members'],
]

const labelStyle: CSSProperties = {
  font: 'var(--type-label)',
  letterSpacing: 'var(--tracking-caps)',
  textTransform: 'uppercase',
}

/** `$ exit` / `$ signin` — a shell affordance, not a second nav. */
function SessionLink() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  if (loading) return null

  const style: CSSProperties = {
    ...labelStyle,
    background: 'none',
    border: 'none',
    padding: '4px 0',
    cursor: 'pointer',
    color: 'var(--accent-text)',
    textTransform: 'none',
  }

  if (!user) {
    return (
      <NavLink to="/signin" style={style}>
        $ signin
      </NavLink>
    )
  }
  return (
    <button
      type="button"
      style={style}
      onClick={() => {
        void signOut(auth).then(() => navigate('/'))
      }}
    >
      $ exit
    </button>
  )
}

function NavBar() {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: 'rgba(4,7,5,.86)',
        backdropFilter: 'var(--blur-veil)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div
        style={{
          maxWidth: 'var(--max-width)',
          margin: '0 auto',
          padding: '0 var(--gutter)',
          minHeight: 64,
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-7)',
          flexWrap: 'wrap',
        }}
      >
        <NavLink to="/" aria-label="CincyDC home" style={{ border: 'none', display: 'flex' }}>
          <Wordmark size={20} showCaret={false} />
        </NavLink>
        <nav aria-label="Main" style={{ display: 'flex', gap: 'var(--space-6)', flexWrap: 'wrap' }}>
          {NAV_LINKS.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              style={({ isActive }) => ({
                ...labelStyle,
                padding: '4px 0',
                color: isActive ? 'var(--accent)' : 'var(--text-faint)',
                borderBottom: `1px solid ${isActive ? 'var(--accent)' : 'transparent'}`,
              })}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div style={{ marginLeft: 'auto' }}>
          <SessionLink />
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer
      style={{
        borderTop: '1px solid var(--border-subtle)',
        background: 'var(--surface-base)',
        marginTop: 'var(--space-10)',
      }}
    >
      <div
        style={{
          maxWidth: 'var(--max-width)',
          margin: '0 auto',
          padding: 'var(--space-8) var(--gutter)',
          display: 'flex',
          gap: 'var(--space-9)',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: 240,
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
          }}
        >
          <Wordmark size={22} tagline="DEF CON GROUP · CINCINNATI" />
          <p
            style={{
              margin: 0,
              font: 'var(--type-small)',
              color: 'var(--text-faint)',
              maxWidth: '42ch',
            }}
          >
            A non-profit security user group. Monthly meetups, an annual CTF, and a room full of
            people who will answer your question.
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
            minWidth: 150,
          }}
        >
          <span style={{ ...labelStyle, color: 'var(--text-faint)' }}>Chapter</span>
          {NAV_LINKS.slice(1).map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              style={{ font: 'var(--type-small)', color: 'var(--text-muted)', border: 'none' }}
            >
              {label}
            </NavLink>
          ))}
        </div>
      </div>
      <div
        style={{
          borderTop: '1px solid var(--border-subtle)',
          padding: 'var(--space-4) var(--gutter)',
          maxWidth: 'var(--max-width)',
          margin: '0 auto',
          ...labelStyle,
          fontSize: 'var(--text-2xs)',
          letterSpacing: 'var(--tracking-wide)',
          color: 'var(--text-faint)',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <span>501(c)(3) pending · Cincinnati, Ohio</span>
        <span>Not affiliated with DEF CON, LLC beyond the DC Groups program.</span>
      </div>
    </footer>
  )
}

export interface SectionProps {
  /** Eyebrow, rendered as `// label`. Lowercase. */
  label?: string
  title?: string
  children?: ReactNode
  style?: CSSProperties
}

export function Section({ label, title, children, style }: SectionProps) {
  return (
    <section
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-9) var(--gutter) 0',
        ...style,
      }}
    >
      {label && (
        <div
          style={{ ...labelStyle, color: 'var(--accent-text)', marginBottom: 'var(--space-4)' }}
        >{`// ${label}`}</div>
      )}
      {title && <h2 style={{ font: 'var(--type-h2)', marginBottom: 'var(--space-6)' }}>{title}</h2>}
      {children}
    </section>
  )
}

export default function SiteChrome() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <NavBar />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
