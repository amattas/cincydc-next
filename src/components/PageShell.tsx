import type { CSSProperties, ReactNode } from 'react'

const wrapper: CSSProperties = {
  maxWidth: 'var(--max-width)',
  margin: '0 auto',
  padding: 'var(--space-8) var(--gutter) 0',
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--space-6)',
  alignItems: 'flex-start',
}

export interface PageProps {
  /** Eyebrow, rendered as `// label`. Lowercase, per ds voice. */
  label?: string
  title: string
  /** One or two sentences under the h1. */
  intro?: ReactNode
  children?: ReactNode
  style?: CSSProperties
}

/** The one decorative tic in the system: a `// label` eyebrow above a section. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        font: 'var(--type-label)',
        letterSpacing: 'var(--tracking-caps)',
        textTransform: 'uppercase',
        color: 'var(--accent-text)',
      }}
    >
      {'// '}
      {children}
    </div>
  )
}

/** Standard single-column page: eyebrow, h1, intro, content. */
export function Page({ label, title, intro, children, style }: PageProps) {
  return (
    <div style={{ ...wrapper, ...style }}>
      {label && <SectionLabel>{label}</SectionLabel>}
      <h1 style={{ font: 'var(--type-h1)', margin: 0 }}>{title}</h1>
      {intro && (
        <p
          style={{
            margin: 0,
            font: 'var(--type-body)',
            color: 'var(--text-muted)',
            maxWidth: 'var(--max-measure)',
          }}
        >
          {intro}
        </p>
      )}
      {children}
    </div>
  )
}

/**
 * Auth and profile reads resolve asynchronously on every load. Rendering a
 * redirect or a "not a member" page in that window would flicker, so hold a
 * bare caret instead.
 */
export function AuthPending() {
  return (
    <div
      aria-busy="true"
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-8) var(--gutter) 0',
        font: 'var(--type-terminal)',
        color: 'var(--accent-text)',
      }}
    >
      <span aria-hidden="true">$ _</span>
      <span
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
        }}
      >
        checking your session
      </span>
    </div>
  )
}

/** Errors always pair red with a `!` prefix — color alone never carries state. */
export function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      style={{
        margin: 0,
        font: 'var(--type-small)',
        color: 'var(--red-400)',
        maxWidth: 'var(--max-measure)',
      }}
    >
      {'! '}
      {children}
    </p>
  )
}
