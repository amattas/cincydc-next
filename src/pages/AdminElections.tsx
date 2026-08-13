import { useEffect, useRef, useState, type FormEvent } from 'react'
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
import { useAuth } from '../lib/auth'
import { fromLocalInput, toLocalInput } from '../lib/datetime'
import {
  callCloseElection,
  createElection,
  deleteDraft,
  extendCloseTime,
  listElectionsAdmin,
  BALLOT_NOTICE,
  openElection,
  updateDraftElection,
  type ElectionDraftInput,
  type ElectionRecord,
} from '../lib/elections'
import { formatEventDate, formatEventTime } from '../lib/events'
import type { BallotType, ElectionQuestion, ElectionStatus } from '../lib/types'

const STATUS_TONE: Record<ElectionStatus, 'neutral' | 'accent' | 'info'> = {
  draft: 'neutral',
  open: 'accent',
  closed: 'info',
}

const META = {
  font: 'var(--type-small)',
  fontSize: 'var(--text-xs)',
  color: 'var(--text-faint)',
} as const

function when(millis: number): string {
  return `${formatEventDate(millis)} · ${formatEventTime(millis)}`
}

/** Highest numeric suffix already in use, so edited drafts never reuse an id. */
function seedFrom(questions: ElectionQuestion[]): number {
  const ids = questions.flatMap((question) => [question.id, ...question.options.map((o) => o.id)])
  return ids.reduce((top, id) => Math.max(top, Number(id.replace(/\D/g, '')) || 0), 0)
}

interface FormState {
  editingId: string | null
  title: string
  description: string
  ballotType: BallotType
  opensAt: string
  closesAt: string
  questions: ElectionQuestion[]
}

const EMPTY: FormState = {
  editingId: null,
  title: '',
  description: '',
  ballotType: 'secret',
  opensAt: '',
  closesAt: '',
  questions: [],
}

/** The board sees the whole failure list at once rather than one field at a time. */
function validateDraft(form: FormState): string | null {
  if (!form.title.trim()) return 'give the election a title.'
  const opensAt = fromLocalInput(form.opensAt)
  const closesAt = fromLocalInput(form.closesAt)
  if (opensAt === null || closesAt === null) return 'set both an opening and a closing time.'
  if (closesAt <= opensAt) return 'voting has to close after it opens.'
  if (form.questions.length === 0) return 'add at least one question.'
  for (const question of form.questions) {
    if (!question.text.trim()) return 'every question needs text.'
    if (question.options.filter((option) => option.label.trim()).length < 2) {
      return 'every question needs at least two options.'
    }
    if (question.maxSelections < 1 || question.maxSelections > question.options.length) {
      return 'max selections has to be between one and the number of options.'
    }
  }
  return null
}

type PendingKind = 'open' | 'close' | 'delete'

export default function AdminElections() {
  const { user } = useAuth()
  const [rows, setRows] = useState<ElectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ kind: PendingKind; record: ElectionRecord } | null>(null)
  const [extending, setExtending] = useState<ElectionRecord | null>(null)
  const [extendAt, setExtendAt] = useState('')
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const seq = useRef(0)

  function nextId(prefix: string): string {
    seq.current += 1
    return `${prefix}${seq.current}`
  }

  useEffect(() => {
    let live = true
    void listElectionsAdmin().then((result) => {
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
    void listElectionsAdmin().then((result) => {
      if (result.ok) setRows(result.value)
    })
  }

  function patchQuestion(id: string, patch: Partial<ElectionQuestion>) {
    setForm((current) => ({
      ...current,
      questions: current.questions.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    }))
  }

  function startEdit(record: ElectionRecord) {
    seq.current = Math.max(seq.current, seedFrom(record.questions))
    setForm({
      editingId: record.id,
      title: record.title,
      description: record.description,
      ballotType: record.ballotType,
      opensAt: toLocalInput(record.opensAt),
      closesAt: toLocalInput(record.closesAt),
      questions: record.questions,
    })
    setFormError(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const problem = validateDraft(form)
    if (problem) {
      setFormError(problem)
      return
    }
    if (!user) return
    const input: ElectionDraftInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      ballotType: form.ballotType,
      opensAt: fromLocalInput(form.opensAt) as number,
      closesAt: fromLocalInput(form.closesAt) as number,
      questions: form.questions.map((question) => ({
        id: question.id,
        text: question.text.trim(),
        maxSelections: question.maxSelections,
        options: question.options
          .filter((option) => option.label.trim())
          .map((option) => ({ id: option.id, label: option.label.trim() })),
      })),
    }
    setBusy(true)
    setFormError(null)
    const result = form.editingId
      ? await updateDraftElection(form.editingId, input)
      : await createElection(input, user.uid)
    setBusy(false)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setForm(EMPTY)
    setToast({ tone: 'success', message: form.editingId ? 'draft saved.' : 'draft created.' })
    refresh()
  }

  async function confirm() {
    if (!pending) return
    const { kind, record } = pending
    setBusy(true)
    const result =
      kind === 'open'
        ? await openElection(record.id)
        : kind === 'close'
          ? await callCloseElection(record.id)
          : await deleteDraft(record.id)
    setBusy(false)
    setPending(null)
    if (!result.ok) {
      setToast({ tone: 'error', message: result.message })
      return
    }
    setToast({
      tone: 'success',
      message:
        kind === 'open'
          ? `${record.title} is open for voting.`
          : kind === 'close'
            ? `${record.title} is closed. results are posted.`
            : `${record.title} deleted.`,
    })
    refresh()
  }

  async function saveExtension() {
    if (!extending) return
    const closesAt = fromLocalInput(extendAt)
    if (closesAt === null || closesAt <= extending.closesAt) {
      setToast({ tone: 'error', message: 'pick a time later than the current close time.' })
      return
    }
    setBusy(true)
    const result = await extendCloseTime(extending.id, closesAt)
    setBusy(false)
    setExtending(null)
    if (!result.ok) {
      setToast({ tone: 'error', message: result.message })
      return
    }
    setToast({ tone: 'success', message: `${extending.title} now closes ${when(closesAt)}.` })
    refresh()
  }

  if (loading) return <AuthPending />

  return (
    <Page
      label="board"
      title="Elections"
      intro="Drafts are editable. Once voting opens the questions are frozen — only the close time can move."
    >
      {error && <ErrorLine>{error}</ErrorLine>}

      <SectionLabel>{form.editingId ? 'edit draft' : 'new election'}</SectionLabel>
      <Card header={<span>election_draft.json</span>} style={{ width: '100%', maxWidth: 720 }}>
        <form
          onSubmit={(event) => void submit(event)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
        >
          <Field label="Title" htmlFor="election-title" required>
            <Input
              id="election-title"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="election-description">
            <Textarea
              id="election-description"
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </Field>
          <Field label="Ballot type" htmlFor="election-ballot-type">
            <Select
              id="election-ballot-type"
              value={form.ballotType}
              options={[
                { value: 'secret', label: 'secret' },
                { value: 'recorded', label: 'recorded' },
              ]}
              onChange={(event) =>
                setForm({ ...form, ballotType: event.target.value as BallotType })
              }
            />
          </Field>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <span style={META}>{`secret — ${BALLOT_NOTICE.secret}`}</span>
            <span style={META}>{`recorded — ${BALLOT_NOTICE.recorded}`}</span>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <Field label="Opens" htmlFor="election-opens" required>
              <Input
                id="election-opens"
                type="datetime-local"
                value={form.opensAt}
                onChange={(event) => setForm({ ...form, opensAt: event.target.value })}
              />
            </Field>
            <Field label="Closes" htmlFor="election-closes" required>
              <Input
                id="election-closes"
                type="datetime-local"
                value={form.closesAt}
                onChange={(event) => setForm({ ...form, closesAt: event.target.value })}
              />
            </Field>
          </div>

          <SectionLabel>questions</SectionLabel>
          {form.questions.map((question, index) => (
            <Card key={question.id} variant="inset">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <Field label={`Question ${index + 1}`} htmlFor={`q-${question.id}`} required>
                  <Input
                    id={`q-${question.id}`}
                    value={question.text}
                    onChange={(event) => patchQuestion(question.id, { text: event.target.value })}
                  />
                </Field>
                <Field label="Max selections" htmlFor={`q-${question.id}-max`}>
                  <Input
                    id={`q-${question.id}-max`}
                    type="number"
                    min={1}
                    value={String(question.maxSelections)}
                    onChange={(event) =>
                      patchQuestion(question.id, {
                        maxSelections: Math.max(1, Number(event.target.value) || 1),
                      })
                    }
                  />
                </Field>
                {question.options.map((option, optionIndex) => (
                  <div
                    key={option.id}
                    style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-end' }}
                  >
                    <Field
                      label={`Option ${optionIndex + 1}`}
                      htmlFor={`o-${option.id}`}
                      style={{ flex: 1 }}
                    >
                      <Input
                        id={`o-${option.id}`}
                        value={option.label}
                        onChange={(event) =>
                          patchQuestion(question.id, {
                            options: question.options.map((entry) =>
                              entry.id === option.id
                                ? { ...entry, label: event.target.value }
                                : entry,
                            ),
                          })
                        }
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        patchQuestion(question.id, {
                          options: question.options.filter((entry) => entry.id !== option.id),
                        })
                      }
                    >
                      {`Remove option ${optionIndex + 1} of question ${index + 1}`}
                    </Button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      patchQuestion(question.id, {
                        options: [...question.options, { id: nextId('o'), label: '' }],
                      })
                    }
                  >
                    {`Add option to question ${index + 1}`}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        questions: current.questions.filter((entry) => entry.id !== question.id),
                      }))
                    }
                  >
                    {`Remove question ${index + 1}`}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  questions: [
                    ...current.questions,
                    {
                      id: nextId('q'),
                      text: '',
                      maxSelections: 1,
                      options: [
                        { id: nextId('o'), label: '' },
                        { id: nextId('o'), label: '' },
                      ],
                    },
                  ],
                }))
              }
            >
              Add question
            </Button>
          </div>

          {formError && <ErrorLine>{formError}</ErrorLine>}
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <Button type="submit" disabled={busy}>
              {form.editingId ? 'Save draft' : 'Create draft'}
            </Button>
            {form.editingId && (
              <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>
                Cancel edit
              </Button>
            )}
          </div>
        </form>
      </Card>

      <SectionLabel>all elections</SectionLabel>
      {rows.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          Nothing on the board yet.
        </p>
      )}
      {rows.map((record) => (
        <Card
          key={record.id}
          header={
            <>
              <span>{`ballot_${record.id}.md`}</span>
              <Badge tone={STATUS_TONE[record.status]}>{record.status}</Badge>
            </>
          }
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {record.title}
            </span>
            <span style={META}>{`${record.ballotType} ballot · opens ${when(
              record.opensAt,
            )} · closes ${when(record.closesAt)}`}</span>
            <span style={META}>
              {record.turnout === undefined
                ? `${record.questions.length} ${
                    record.questions.length === 1 ? 'question' : 'questions'
                  }`
                : `turnout ${record.turnout} ${record.turnout === 1 ? 'ballot' : 'ballots'}`}
            </span>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              {record.status === 'draft' && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => startEdit(record)}>
                    {`Edit ${record.title}`}
                  </Button>
                  <Button size="sm" onClick={() => setPending({ kind: 'open', record })}>
                    {`Open voting on ${record.title}`}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setPending({ kind: 'delete', record })}
                  >
                    {`Delete ${record.title}`}
                  </Button>
                </>
              )}
              {record.status === 'open' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setExtending(record)
                      setExtendAt(toLocalInput(record.closesAt))
                    }}
                  >
                    {`Extend ${record.title}`}
                  </Button>
                  <Button size="sm" onClick={() => setPending({ kind: 'close', record })}>
                    {`Close ${record.title} now`}
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      ))}

      <Dialog
        open={Boolean(pending)}
        title={
          pending?.kind === 'open'
            ? 'open voting'
            : pending?.kind === 'close'
              ? 'close voting'
              : 'delete draft'
        }
        onClose={() => setPending(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              variant={pending?.kind === 'delete' ? 'danger' : 'primary'}
              disabled={busy}
              onClick={() => void confirm()}
            >
              {pending?.kind === 'open'
                ? 'Open voting'
                : pending?.kind === 'close'
                  ? 'Close now'
                  : 'Delete'}
            </Button>
          </>
        }
      >
        {pending?.kind === 'open'
          ? 'Opening freezes the questions, the options and the opening time. Only the close time can move after this.'
          : pending?.kind === 'close'
            ? 'Closing tallies every ballot and publishes the results to members. It cannot be reopened.'
            : 'Deleting a draft removes it for good. Only drafts can be deleted.'}
      </Dialog>

      <Dialog
        open={Boolean(extending)}
        title="extend voting"
        onClose={() => setExtending(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setExtending(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={() => void saveExtension()}>
              Save close time
            </Button>
          </>
        }
      >
        <Field label="New close time" htmlFor="extend-closes">
          <Input
            id="extend-closes"
            type="datetime-local"
            value={extendAt}
            onChange={(event) => setExtendAt(event.target.value)}
          />
        </Field>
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
