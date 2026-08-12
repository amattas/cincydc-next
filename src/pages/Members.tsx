import { Terminal } from '../ds/components/core/Terminal'

export default function Members() {
  return (
    <div
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-8) var(--gutter) 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-6)',
        alignItems: 'flex-start',
      }}
    >
      <h1 style={{ font: 'var(--type-h1)', margin: 0 }}>Members area</h1>
      <Terminal
        title="cincydc@dc513:~/members"
        style={{ width: '100%', maxWidth: 560 }}
        lines={[
          { text: 'ls members/' },
          { text: 'members area under construction', prompt: false, tone: 'accent' },
          { text: 'elections  minutes  roster', prompt: false, tone: 'muted' },
          { text: 'sign-in lands with the next release', prompt: false, tone: 'muted' },
        ]}
      />
      <p
        style={{
          margin: 0,
          font: 'var(--type-body)',
          color: 'var(--text-muted)',
          maxWidth: 'var(--max-measure)',
        }}
      >
        Nothing here is required to attend. Membership exists so members can elect the board and
        read the minutes — meetups stay open to everyone either way.
      </p>
    </div>
  )
}
