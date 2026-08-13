import { useEffect, useState, type CSSProperties } from 'react'
import { AuthPending, ErrorLine, Page } from '../components/PageShell'
import { StatusBadge } from '../components/StatusBadge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Dialog } from '../ds/components/feedback/Dialog'
import { Toast } from '../ds/components/feedback/Toast'
import {
  callApproveMember,
  callRevokeMember,
  listProfiles,
  type ProfileRecord,
} from '../lib/members'
import type { ProfileStatus } from '../lib/types'

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const CELL: CSSProperties = {
  padding: 'var(--space-4)',
  borderBottom: '1px solid var(--border-subtle)',
  font: 'var(--type-small)',
  fontSize: 'var(--text-xs)',
  textAlign: 'left',
  verticalAlign: 'top',
}

const HEAD: CSSProperties = {
  ...CELL,
  font: 'var(--type-label)',
  letterSpacing: 'var(--tracking-caps)',
  textTransform: 'uppercase',
  color: 'var(--text-muted)',
}

type Pending = { record: ProfileRecord; kind: 'approve' | 'revoke' }

export default function AdminMembers() {
  const [rows, setRows] = useState<ProfileRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    let live = true
    listProfiles().then((result) => {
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

  async function confirm() {
    if (!pending) return
    const { record, kind } = pending
    const nextStatus: ProfileStatus = kind === 'approve' ? 'approved' : 'revoked'
    const previous = record.status
    setBusy(true)
    // Optimistic: the queue is a working list, and a failed call puts the row
    // straight back with an error toast.
    setRows((current) =>
      current.map((row) => (row.uid === record.uid ? { ...row, status: nextStatus } : row)),
    )
    const result =
      kind === 'approve' ? await callApproveMember(record.uid) : await callRevokeMember(record.uid)
    setBusy(false)
    setPending(null)
    if (result.ok) {
      setToast({ tone: 'success', message: `${record.handle} is now ${nextStatus}.` })
      return
    }
    setRows((current) =>
      current.map((row) => (row.uid === record.uid ? { ...row, status: previous } : row)),
    )
    setToast({ tone: 'error', message: result.message })
  }

  if (loading) return <AuthPending />

  return (
    <Page
      label="board"
      title="Membership queue"
      intro="Approving grants a vote in board elections. Pending applications sort to the top."
    >
      {error && <ErrorLine>{error}</ErrorLine>}
      <Card header={<span>profiles.tsv</span>} style={{ width: '100%', overflowX: 'auto' }}>
        {rows.length === 0 ? (
          <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
            No applications yet.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <caption
              style={{
                captionSide: 'top',
                textAlign: 'left',
                font: 'var(--type-small)',
                fontSize: 'var(--text-xs)',
                color: 'var(--text-faint)',
                paddingBottom: 'var(--space-3)',
              }}
            >
              Membership applications, pending first
            </caption>
            <thead>
              <tr>
                {['Handle', 'Legal name', 'City', 'Phone', 'Email', 'Applied', 'Status', ''].map(
                  (label, index) => (
                    <th key={label || index} scope="col" style={HEAD}>
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.uid}>
                  <td style={{ ...CELL, color: 'var(--accent-text)' }}>{row.handle}</td>
                  <td style={CELL}>{row.legalName}</td>
                  <td style={CELL}>{`${row.address.city}, ${row.address.state}`}</td>
                  <td style={CELL}>{row.phone}</td>
                  <td style={CELL}>{row.email}</td>
                  <td style={CELL}>{DATE.format(new Date(row.createdAt))}</td>
                  <td style={CELL}>
                    <StatusBadge status={row.status} />
                  </td>
                  <td style={{ ...CELL, whiteSpace: 'nowrap' }}>
                    {row.status !== 'approved' && (
                      <Button
                        size="sm"
                        onClick={() => setPending({ record: row, kind: 'approve' })}
                      >
                        {`Approve ${row.handle}`}
                      </Button>
                    )}
                    {row.status === 'approved' && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setPending({ record: row, kind: 'revoke' })}
                      >
                        {`Revoke ${row.handle}`}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Dialog
        open={Boolean(pending)}
        title={pending?.kind === 'revoke' ? 'revoke membership' : 'approve member'}
        onClose={() => setPending(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              variant={pending?.kind === 'revoke' ? 'danger' : 'primary'}
              onClick={confirm}
              disabled={busy}
            >
              {pending?.kind === 'revoke' ? 'Revoke' : 'Approve'}
            </Button>
          </>
        }
      >
        {pending?.kind === 'revoke'
          ? `Revoking ${pending.record.handle} removes their vote immediately.`
          : `Approving ${pending?.record.handle ?? ''} grants a vote in board elections.`}
      </Dialog>

      {toast && (
        <div
          style={{ position: 'fixed', right: 'var(--gutter)', bottom: 'var(--gutter)', zIndex: 60 }}
        >
          <Toast
            tone={toast.tone}
            title={toast.tone === 'success' ? 'done' : 'failed'}
            message={toast.tone === 'error' ? `! ${toast.message}` : toast.message}
            onClose={() => setToast(null)}
          />
        </div>
      )}
    </Page>
  )
}
