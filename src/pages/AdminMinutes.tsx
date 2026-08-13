import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AuthPending, ErrorLine, Page, SectionLabel } from '../components/PageShell'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Dialog } from '../ds/components/feedback/Dialog'
import { Toast } from '../ds/components/feedback/Toast'
import { Field } from '../ds/components/forms/Field'
import { Input } from '../ds/components/forms/Input'
import { Textarea } from '../ds/components/forms/Textarea'
import { fromDateInput } from '../lib/datetime'
import { formatEventDate } from '../lib/events'
import {
  createMinutes,
  deleteMinutes,
  isValidMinutesFilename,
  listMinutes,
  uploadMinutesPdf,
  MINUTES_MAX_BYTES,
  type MinutesRecord,
} from '../lib/minutes'

const META = {
  font: 'var(--type-small)',
  fontSize: 'var(--text-xs)',
  color: 'var(--text-faint)',
} as const

/** Mirrors the Storage rules — a rejected upload is a worse message than this one. */
function checkPdf(file: File): string | null {
  if (!isValidMinutesFilename(file.name)) {
    return 'pdf filenames may only use letters, digits, dot, dash and underscore, must end in .pdf, and stay under 128 characters.'
  }
  if (file.type !== 'application/pdf') return 'that file is not a pdf.'
  if (file.size >= MINUTES_MAX_BYTES) return 'pdfs have to be under 20 mb.'
  return null
}

export default function AdminMinutes() {
  const [rows, setRows] = useState<MinutesRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [meetingDate, setMeetingDate] = useState('')
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<MinutesRecord | null>(null)
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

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

  function refresh() {
    void listMinutes().then((result) => {
      if (result.ok) setRows(result.value)
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setFormError('give the minutes a title.')
      return
    }
    const date = fromDateInput(meetingDate)
    if (date === null) {
      setFormError('pick the meeting date.')
      return
    }
    if (!body.trim() && !file) {
      setFormError('post a markdown body, a pdf, or both.')
      return
    }
    if (file) {
      const problem = checkPdf(file)
      if (problem) {
        setFormError(problem)
        return
      }
    }

    setBusy(true)
    setFormError(null)
    let storagePath: string | undefined
    if (file) {
      const upload = await uploadMinutesPdf(file)
      if (!upload.ok) {
        setBusy(false)
        setFormError(upload.message)
        return
      }
      storagePath = upload.value
    }
    const result = await createMinutes({
      title: title.trim(),
      meetingDate: date,
      body: body.trim() || undefined,
      storagePath,
    })
    setBusy(false)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setTitle('')
    setMeetingDate('')
    setBody('')
    setFile(null)
    if (fileInput.current) fileInput.current.value = ''
    setToast({ tone: 'success', message: 'minutes posted.' })
    refresh()
  }

  async function confirmDelete() {
    if (!pending) return
    setBusy(true)
    const result = await deleteMinutes(pending.id)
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
      title="Meeting minutes"
      intro="Members read these. Post the markdown body, the signed pdf, or both."
    >
      {error && <ErrorLine>{error}</ErrorLine>}

      <SectionLabel>new minutes</SectionLabel>
      <Card header={<span>minutes_draft.md</span>} style={{ width: '100%', maxWidth: 720 }}>
        <form
          onSubmit={(event) => void submit(event)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
        >
          <Field label="Title" htmlFor="minutes-title" required>
            <Input
              id="minutes-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field label="Meeting date" htmlFor="minutes-date" required>
            <Input
              id="minutes-date"
              type="date"
              value={meetingDate}
              onChange={(event) => setMeetingDate(event.target.value)}
            />
          </Field>
          <Field label="Body" htmlFor="minutes-body" hint="markdown. headings, lists, links.">
            <Textarea
              id="minutes-body"
              rows={10}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </Field>
          <Field
            label="Pdf"
            htmlFor="minutes-pdf"
            hint="optional. letters, digits, dot, dash, underscore. under 20 mb."
          >
            <input
              id="minutes-pdf"
              ref={fileInput}
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              style={{ font: 'var(--type-small)', color: 'var(--text-body)' }}
            />
          </Field>
          {formError && <ErrorLine>{formError}</ErrorLine>}
          <div>
            <Button type="submit" disabled={busy}>
              Post minutes
            </Button>
          </div>
        </form>
      </Card>

      <SectionLabel>posted</SectionLabel>
      {rows.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          Nothing posted yet.
        </p>
      )}
      {rows.map((record) => (
        <Card
          key={record.id}
          header={<span>{`minutes_${record.id}.md`}</span>}
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {record.title}
            </span>
            <span style={META}>
              {`${formatEventDate(record.meetingDate)} · ${
                record.storagePath ? 'pdf attached' : 'markdown only'
              }`}
            </span>
            <div>
              <Button size="sm" variant="danger" onClick={() => setPending(record)}>
                {`Delete ${record.title}`}
              </Button>
            </div>
          </div>
        </Card>
      ))}

      <Dialog
        open={Boolean(pending)}
        title="delete minutes"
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
        {`Deleting ${pending?.title ?? ''} removes it from the members area for good.`}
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
