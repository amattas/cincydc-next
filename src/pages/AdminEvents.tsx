import { useEffect, useState, type FormEvent } from 'react'
import { AuthPending, ErrorLine, Page, SectionLabel } from '../components/PageShell'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Dialog } from '../ds/components/feedback/Dialog'
import { Toast } from '../ds/components/feedback/Toast'
import { Field } from '../ds/components/forms/Field'
import { Input } from '../ds/components/forms/Input'
import { Select } from '../ds/components/forms/Select'
import { Textarea } from '../ds/components/forms/Textarea'
import { fromLocalInput, toLocalInput } from '../lib/datetime'
import {
  createEvent,
  deleteEvent,
  formatEventDate,
  formatEventTime,
  listEventsAdmin,
  updateEvent,
  type EventRecord,
} from '../lib/events'
import type { ChapterEvent, EventKind } from '../lib/types'

const META = {
  font: 'var(--type-small)',
  fontSize: 'var(--text-xs)',
  color: 'var(--text-faint)',
} as const

interface FormState {
  editingId: string | null
  title: string
  kind: EventKind
  startsAt: string
  venue: string
  blurb: string
  status: ChapterEvent['status']
}

const EMPTY: FormState = {
  editingId: null,
  title: '',
  kind: 'talk',
  startsAt: '',
  venue: '',
  blurb: '',
  status: 'draft',
}

export default function AdminEvents() {
  const [rows, setRows] = useState<EventRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<EventRecord | null>(null)
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    let live = true
    void listEventsAdmin().then((result) => {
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

  function refresh() {
    void listEventsAdmin().then((result) => {
      if (result.ok) setRows(result.value)
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const startsAt = fromLocalInput(form.startsAt)
    if (!form.title.trim()) {
      setFormError('give the event a title.')
      return
    }
    if (startsAt === null) {
      setFormError('set a start time.')
      return
    }
    if (!form.venue.trim()) {
      setFormError('say where it is. "tbd" is a venue.')
      return
    }
    const input: ChapterEvent = {
      title: form.title.trim(),
      kind: form.kind,
      startsAt,
      venue: form.venue.trim(),
      blurb: form.blurb.trim(),
      status: form.status,
    }
    setBusy(true)
    setFormError(null)
    const result = form.editingId
      ? await updateEvent(form.editingId, input)
      : await createEvent(input)
    setBusy(false)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setForm(EMPTY)
    setToast({ tone: 'success', message: form.editingId ? 'event saved.' : 'event created.' })
    refresh()
  }

  async function confirmDelete() {
    if (!pending) return
    setBusy(true)
    const result = await deleteEvent(pending.id)
    setBusy(false)
    const removed = pending
    setPending(null)
    if (!result.ok) {
      setToast({ tone: 'error', message: result.message })
      return
    }
    setToast({ tone: 'success', message: `${removed.title} deleted.` })
    refresh()
  }

  if (loading) return <AuthPending />

  return (
    <Page
      label="board"
      title="Schedule"
      intro="Drafts are invisible to the public. Publishing puts the event on /schedule immediately."
    >
      {error && <ErrorLine>{error}</ErrorLine>}

      <SectionLabel>{form.editingId ? 'edit event' : 'new event'}</SectionLabel>
      <Card header={<span>event_draft.json</span>} style={{ width: '100%', maxWidth: 720 }}>
        <form
          onSubmit={(event) => void submit(event)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
        >
          <Field label="Title" htmlFor="event-title" required>
            <Input
              id="event-title"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </Field>
          <Field label="Kind" htmlFor="event-kind">
            <Select
              id="event-kind"
              value={form.kind}
              options={['talk', 'lab', 'ctf']}
              onChange={(event) => setForm({ ...form, kind: event.target.value as EventKind })}
            />
          </Field>
          <Field label="Starts" htmlFor="event-starts" required>
            <Input
              id="event-starts"
              type="datetime-local"
              value={form.startsAt}
              onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
            />
          </Field>
          <Field label="Venue" htmlFor="event-venue" required>
            <Input
              id="event-venue"
              value={form.venue}
              onChange={(event) => setForm({ ...form, venue: event.target.value })}
            />
          </Field>
          <Field label="Blurb" htmlFor="event-blurb" hint="two sentences, tops.">
            <Textarea
              id="event-blurb"
              rows={3}
              value={form.blurb}
              onChange={(event) => setForm({ ...form, blurb: event.target.value })}
            />
          </Field>
          <Field label="Status" htmlFor="event-status">
            <Select
              id="event-status"
              value={form.status}
              options={['draft', 'published']}
              onChange={(event) =>
                setForm({ ...form, status: event.target.value as ChapterEvent['status'] })
              }
            />
          </Field>
          {formError && <ErrorLine>{formError}</ErrorLine>}
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <Button type="submit" disabled={busy}>
              {form.editingId ? 'Save event' : 'Create event'}
            </Button>
            {form.editingId && (
              <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>
                Cancel edit
              </Button>
            )}
          </div>
        </form>
      </Card>

      <SectionLabel>all events</SectionLabel>
      {rows.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          Nothing scheduled yet.
        </p>
      )}
      {rows.map((record) => (
        <Card
          key={record.id}
          header={
            <>
              <span>{`meetup_${record.id}.md`}</span>
              <Badge tone={record.status === 'published' ? 'accent' : 'neutral'}>
                {record.status}
              </Badge>
            </>
          }
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {record.title}
            </span>
            <span style={META}>
              {`${record.kind} · ${formatEventDate(record.startsAt)} · ${formatEventTime(
                record.startsAt,
              )} · ${record.venue}`}
            </span>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setForm({
                    editingId: record.id,
                    title: record.title,
                    kind: record.kind,
                    startsAt: toLocalInput(record.startsAt),
                    venue: record.venue,
                    blurb: record.blurb,
                    status: record.status,
                  })
                }
              >
                {`Edit ${record.title}`}
              </Button>
              <Button size="sm" variant="danger" onClick={() => setPending(record)}>
                {`Delete ${record.title}`}
              </Button>
            </div>
          </div>
        </Card>
      ))}

      <Dialog
        open={Boolean(pending)}
        title="delete event"
        onClose={() => setPending(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void confirmDelete()}>
              Delete
            </Button>
          </>
        }
      >
        {`Deleting ${pending?.title ?? ''} removes it from the schedule for good.`}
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
