import { useEffect, useState, type CSSProperties } from 'react'
import { AuthPending, ErrorLine, Page, SectionLabel } from '../components/PageShell'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Dialog } from '../ds/components/feedback/Dialog'
import { Toast } from '../ds/components/feedback/Toast'
import { Checkbox } from '../ds/components/forms/Checkbox'
import { Radio } from '../ds/components/forms/Radio'
import { useAuth } from '../lib/auth'
import {
  BALLOT_NOTICE,
  callCastVote,
  getOwnVote,
  listElectionsForMember,
  tallyQuestion,
  type ElectionRecord,
} from '../lib/elections'
import { formatEventDate, formatEventTime } from '../lib/events'
import type { BallotChoices, ElectionQuestion } from '../lib/types'

const ABSTAIN = 'abstain'

const META: CSSProperties = {
  font: 'var(--type-small)',
  fontSize: 'var(--text-xs)',
  color: 'var(--text-faint)',
}

function when(millis: number): string {
  return `${formatEventDate(millis)} · ${formatEventTime(millis)}`
}

function labelsFor(question: ElectionQuestion, chosen: string[]): string {
  if (chosen.length === 0) return ABSTAIN
  return question.options
    .filter((option) => chosen.includes(option.id))
    .map((option) => option.label)
    .join(', ')
}

/** Only questions with a selection are sent — an omitted question is an abstention. */
function toChoices(selections: Record<string, string[]>): BallotChoices {
  const choices: BallotChoices = {}
  for (const [questionId, optionIds] of Object.entries(selections)) {
    if (optionIds.length > 0) choices[questionId] = optionIds
  }
  return choices
}

function Ballot({
  election,
  busy,
  onCast,
}: {
  election: ElectionRecord
  busy: boolean
  onCast: (choices: BallotChoices) => void
}) {
  const [selections, setSelections] = useState<Record<string, string[]>>({})
  const [review, setReview] = useState(false)

  function pick(question: ElectionQuestion, optionId: string) {
    setSelections((current) => {
      const chosen = current[question.id] ?? []
      if (question.maxSelections <= 1) return { ...current, [question.id]: [optionId] }
      if (chosen.includes(optionId)) {
        return { ...current, [question.id]: chosen.filter((id) => id !== optionId) }
      }
      if (chosen.length >= question.maxSelections) return current
      return { ...current, [question.id]: [...chosen, optionId] }
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {election.questions.map((question) => {
        const chosen = selections[question.id] ?? []
        const single = question.maxSelections <= 1
        const atMax = !single && chosen.length >= question.maxSelections
        return (
          <fieldset
            key={question.id}
            style={{
              border: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }}
          >
            <legend
              style={{
                font: 'var(--type-h3)',
                fontSize: 'var(--text-md)',
                padding: 0,
                marginBottom: 'var(--space-2)',
              }}
            >
              {question.text}
            </legend>
            <span style={META}>
              {single ? 'pick one, or abstain' : `pick up to ${question.maxSelections}`}
            </span>
            {question.options.map((option) =>
              single ? (
                <Radio
                  key={option.id}
                  name={`${election.id}-${question.id}`}
                  value={option.id}
                  checked={chosen.includes(option.id)}
                  onChange={() => pick(question, option.id)}
                  label={option.label}
                />
              ) : (
                <Checkbox
                  key={option.id}
                  checked={chosen.includes(option.id)}
                  disabled={atMax && !chosen.includes(option.id)}
                  onChange={() => pick(question, option.id)}
                  label={option.label}
                />
              ),
            )}
            {single && (
              <Radio
                name={`${election.id}-${question.id}`}
                value={ABSTAIN}
                checked={chosen.length === 0}
                onChange={() => setSelections((current) => ({ ...current, [question.id]: [] }))}
                label={ABSTAIN}
              />
            )}
          </fieldset>
        )
      })}

      <div>
        <Button onClick={() => setReview(true)}>Review ballot</Button>
      </div>

      <Dialog
        open={review}
        title="confirm your ballot"
        onClose={() => setReview(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReview(false)}>
              Back
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setReview(false)
                onCast(toChoices(selections))
              }}
            >
              Cast ballot
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <span>{BALLOT_NOTICE}</span>
          {election.questions.map((question) => (
            <div
              key={question.id}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}
            >
              <span style={META}>{question.text}</span>
              <span style={{ color: 'var(--accent-text)' }}>
                {labelsFor(question, selections[question.id] ?? [])}
              </span>
            </div>
          ))}
          <span style={META}>You cannot change a ballot once it is cast.</span>
        </div>
      </Dialog>
    </div>
  )
}

/** What you picked, readable only by you. Rendered wherever you have voted. */
function OwnVote({ election, choices }: { election: ElectionRecord; choices: BallotChoices }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <SectionLabel>your vote</SectionLabel>
      {election.questions.map((question) => (
        <span key={question.id} style={META}>
          {`${question.text} — `}
          <span style={{ color: 'var(--accent-text)' }}>
            {labelsFor(question, choices[question.id] ?? [])}
          </span>
        </span>
      ))}
    </div>
  )
}

function Results({ election }: { election: ElectionRecord }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {election.questions.map((question) => {
        const { tallies, max } = tallyQuestion(question, election.results)
        return (
          <div
            key={question.id}
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
          >
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-md)' }}>
              {question.text}
            </span>
            {tallies.map((tally) => (
              <div
                key={tally.id}
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}
              >
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 'var(--space-4)',
                    font: 'var(--type-small)',
                    color: tally.winner ? 'var(--accent-text)' : 'var(--text-body)',
                  }}
                >
                  <span>{tally.label}</span>
                  <span>{`${tally.count} ${tally.count === 1 ? 'vote' : 'votes'}`}</span>
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    display: 'block',
                    height: 4,
                    background: 'var(--surface-inset)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      height: '100%',
                      width: `${max > 0 ? (tally.count / max) * 100 : 0}%`,
                      background: tally.winner ? 'var(--accent)' : 'var(--accent-dim)',
                    }}
                  />
                </span>
              </div>
            ))}
          </div>
        )
      })}
      <span style={META}>
        {election.turnout === undefined
          ? 'Turnout was not recorded.'
          : `Turnout: ${election.turnout} ${election.turnout === 1 ? 'ballot' : 'ballots'} cast.`}
      </span>
    </div>
  )
}

export default function MemberElections() {
  const { user, loading: authLoading } = useAuth()
  const uid = user?.uid ?? null
  const [elections, setElections] = useState<ElectionRecord[]>([])
  // One map does both jobs: a present entry means you voted, and it holds what
  // you picked. Nothing else about anyone else's ballot is readable.
  const [ownVotes, setOwnVotes] = useState<Record<string, BallotChoices>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openBallot, setOpenBallot] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    if (authLoading || !uid) return
    let live = true
    void (async () => {
      const result = await listElectionsForMember()
      if (!result.ok) {
        if (live) {
          setError(result.message)
          setLoading(false)
        }
        return
      }
      const list = result.value
      // Your own ballot document is the record that you voted and of what you
      // picked; it is the only ballot any client is allowed to read.
      const votes = await Promise.all(list.map((item) => getOwnVote(item.id, uid)))
      const voteMap: Record<string, BallotChoices> = {}
      // A lookup that failed is not the same as "you have not voted": showing a
      // vote button on a ballot already cast sends the member through a whole
      // form only to be told they voted. Say so instead.
      const unread = votes.some((vote) => !vote.ok)
      list.forEach((item, index) => {
        const vote = votes[index]
        if (vote.ok && vote.value) voteMap[item.id] = vote.value.choices
      })
      if (!live) return
      setElections(list)
      setOwnVotes(voteMap)
      // Voting stays available: castVote is the authority on one-vote-per-member
      // and refuses a second ballot on its own.
      setError(
        unread
          ? 'We could not check which elections you have already voted in. You can still vote — a second ballot is refused automatically.'
          : null,
      )
      setLoading(false)
    })()
    return () => {
      live = false
    }
  }, [uid, authLoading])

  async function cast(election: ElectionRecord, choices: BallotChoices) {
    setBusy(true)
    const result = await callCastVote(election.id, choices)
    setBusy(false)
    if (!result.ok) {
      setToast({ tone: 'error', message: result.message })
      return
    }
    setOwnVotes((current) => ({ ...current, [election.id]: choices }))
    setOpenBallot(null)
    setToast({ tone: 'success', message: 'ballot cast. thanks for voting.' })
  }

  if (authLoading || loading) return <AuthPending />

  const open = elections.filter((item) => item.status === 'open')
  const closed = elections.filter((item) => item.status === 'closed')

  return (
    <Page
      label="members"
      title="Elections"
      intro="Approved members get one vote per ballot. Leave a question empty to abstain from it."
    >
      {error && <ErrorLine>{error}</ErrorLine>}

      <SectionLabel>open ballots</SectionLabel>
      {open.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          Nothing to vote on right now.
        </p>
      )}
      {open.map((election) => (
        <Card
          key={election.id}
          header={
            <>
              <span>{`ballot_${election.id}.md`}</span>
              {ownVotes[election.id] ? (
                <Badge tone="accent">
                  <Icon name="check" size={12} />
                  {' voted'}
                </Badge>
              ) : (
                <Badge tone="accent" dot>
                  open
                </Badge>
              )}
            </>
          }
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {election.title}
            </span>
            <span
              style={{
                font: 'var(--type-small)',
                color: 'var(--text-muted)',
                maxWidth: 'var(--max-measure)',
              }}
            >
              {election.description}
            </span>
            <span style={META}>{BALLOT_NOTICE}</span>
            <span style={META}>{`closes ${when(election.closesAt)}`}</span>
            {ownVotes[election.id] ? (
              <>
                <span style={{ font: 'var(--type-small)', color: 'var(--accent-text)' }}>
                  Your ballot is in. Results post when the board closes voting.
                </span>
                <OwnVote election={election} choices={ownVotes[election.id]} />
              </>
            ) : openBallot === election.id ? (
              <Ballot
                election={election}
                busy={busy}
                onCast={(choices) => void cast(election, choices)}
              />
            ) : (
              <div>
                <Button onClick={() => setOpenBallot(election.id)}>
                  {`Vote in ${election.title}`}
                </Button>
              </div>
            )}
          </div>
        </Card>
      ))}

      <SectionLabel>closed</SectionLabel>
      {closed.length === 0 && (
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          No results yet.
        </p>
      )}
      {closed.map((election) => (
        <Card
          key={election.id}
          header={
            <>
              <span>{`ballot_${election.id}.md`}</span>
              <Badge tone="neutral">closed</Badge>
            </>
          }
          style={{ width: '100%' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
              {election.title}
            </span>
            <Results election={election} />
            {ownVotes[election.id] && (
              <OwnVote election={election} choices={ownVotes[election.id]} />
            )}
          </div>
        </Card>
      ))}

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
