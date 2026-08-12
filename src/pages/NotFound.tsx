import { useNavigate } from 'react-router-dom'
import { Button } from '../ds/components/core/Button'
import { Terminal } from '../ds/components/core/Terminal'

export default function NotFound() {
  const navigate = useNavigate()
  return (
    <div
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-9) var(--gutter) 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-6)',
        alignItems: 'flex-start',
      }}
    >
      <h1 style={{ font: 'var(--type-h1)', margin: 0 }}>Nothing at this path</h1>
      <Terminal
        title="cincydc@dc513:~"
        style={{ width: '100%', maxWidth: 560 }}
        lines={[
          { text: 'cat $REQUESTED_PAGE' },
          { text: 'err 404: page not found', prompt: false, tone: 'danger' },
          { text: 'try /schedule, /faq, or /join', prompt: false, tone: 'muted' },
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
        Either we moved it or you typed it. Both are fixable.
      </p>
      <Button onClick={() => navigate('/')}>Back to home</Button>
    </div>
  )
}
