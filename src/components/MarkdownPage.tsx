import type { CSSProperties, ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'

const body: CSSProperties = {
  font: 'var(--type-body)',
  color: 'var(--text-muted)',
  maxWidth: 'var(--max-measure)',
}

// Markdown ships no classnames, so the ds type scale is applied per element.
const components: Components = {
  h1: ({ children }) => (
    <h1 style={{ font: 'var(--type-h1)', margin: '0 0 var(--space-6)' }}>{children}</h1>
  ),
  h2: ({ children }) => (
    <h2
      style={{
        font: 'var(--type-h2)',
        fontSize: 'var(--text-xl)',
        margin: 'var(--space-8) 0 var(--space-4)',
      }}
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ font: 'var(--type-h3)', margin: 'var(--space-6) 0 var(--space-3)' }}>
      {children}
    </h3>
  ),
  p: ({ children }) => <p style={{ ...body, margin: '0 0 var(--space-5)' }}>{children}</p>,
  ul: ({ children }) => (
    <ul
      style={{
        listStyle: 'none',
        padding: 0,
        margin: '0 0 var(--space-5)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-3)',
      }}
    >
      {children}
    </ul>
  ),
  li: ({ children }) => (
    <li style={{ ...body, display: 'flex', gap: 'var(--space-3)' }}>
      <span style={{ color: 'var(--accent-text)' }} aria-hidden="true">
        ·
      </span>
      <span>{children}</span>
    </li>
  ),
  strong: ({ children }) => <strong style={{ color: 'var(--fg-1)' }}>{children}</strong>,
  code: ({ children }) => (
    <code style={{ font: 'var(--type-terminal)', color: 'var(--accent-text)' }}>{children}</code>
  ),
  a: ({ children, href }) => (
    <a href={href} style={{ color: 'var(--accent-text)' }}>
      {children}
    </a>
  ),
}

/** Markdown rendered with the ds type scale, without the page frame. */
export function MarkdownBody({ markdown }: { markdown: string }) {
  return <Markdown components={components}>{markdown}</Markdown>
}

export interface MarkdownPageProps {
  /** Uppercase eyebrow, rendered as `// label`. */
  label: string
  markdown: string
  /** Optional trailing block, e.g. a terminal note. */
  children?: ReactNode
}

export default function MarkdownPage({ label, markdown, children }: MarkdownPageProps) {
  return (
    <article
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-8) var(--gutter) 0',
      }}
    >
      <div
        style={{
          font: 'var(--type-label)',
          letterSpacing: 'var(--tracking-caps)',
          textTransform: 'uppercase',
          color: 'var(--accent-text)',
          marginBottom: 'var(--space-4)',
        }}
      >{`// ${label}`}</div>
      <MarkdownBody markdown={markdown} />
      {children}
    </article>
  )
}
