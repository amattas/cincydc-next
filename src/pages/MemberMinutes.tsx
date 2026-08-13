import { useEffect, useState } from 'react'
import { MarkdownBody } from '../components/MarkdownPage'
import { AuthPending, ErrorLine, Page } from '../components/PageShell'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { formatEventDate } from '../lib/events'
import { getMinutesPdfUrl, listMinutes, type MinutesRecord } from '../lib/minutes'

export default function MemberMinutes() {
  const [rows, setRows] = useState<MinutesRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void listMinutes().then((result) => {
      if (!live) return
      setLoading(false)
      if (result.ok) {
        setRows(result.value)
        setError(null)
      } else {
        setError(result.message)
      }
    })
    return () => {
      live = false
    }
  }, [])

  async function openPdf(record: MinutesRecord) {
    if (!record.storagePath) return
    const result = await getMinutesPdfUrl(record.storagePath)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setError(null)
    window.open(result.value, '_blank', 'noopener,noreferrer')
  }

  if (loading) return <AuthPending />

  return (
    <Page
      label="members"
      title="Meeting minutes"
      intro="What the board decided, meeting by meeting. Newest first."
    >
      {error && <ErrorLine>{error}</ErrorLine>}
      {rows.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          No minutes posted yet.
        </p>
      )}
      {rows.map((record) => (
        <Card
          key={record.id}
          header={<span>{`minutes_${record.id}.md`}</span>}
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <span
              style={{
                font: 'var(--type-label)',
                letterSpacing: 'var(--tracking-caps)',
                textTransform: 'uppercase',
                color: 'var(--accent)',
              }}
            >
              {formatEventDate(record.meetingDate)}
            </span>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {record.title}
            </span>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              {record.body && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setExpanded((current) => (current === record.id ? null : record.id))
                  }
                >
                  {expanded === record.id ? `Hide ${record.title}` : `Read ${record.title}`}
                </Button>
              )}
              {record.storagePath && (
                <Button variant="ghost" size="sm" onClick={() => void openPdf(record)}>
                  {`Open pdf for ${record.title}`}
                </Button>
              )}
            </div>
            {expanded === record.id && record.body && <MarkdownBody markdown={record.body} />}
          </div>
        </Card>
      ))}
    </Page>
  )
}
