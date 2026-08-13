import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import {
  callCastVote,
  getOwnVote,
  listElectionsForMember,
  type ElectionRecord,
} from '../lib/elections'
import type { Vote } from '../lib/types'
import MemberElections from './MemberElections'

// Firebase never loads: the service module keeps its real pure helpers (tallies,
// ballot notices) while every call that would touch the network is a spy.
vi.mock('../lib/firebase', () => ({
  firebaseConfigured: true,
  db: {},
  functions: {},
  storage: {},
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/functions', () => ({}))
vi.mock('../lib/auth', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, role: 'member', loading: false }),
}))
vi.mock('../lib/elections', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/elections')>()),
  listElectionsForMember: vi.fn(),
  getOwnVote: vi.fn(),
  callCastVote: vi.fn(),
}))

function question(id: string, maxSelections = 1, options = 2) {
  return {
    id,
    text: `Who should be ${id}?`,
    maxSelections,
    options: Array.from({ length: options }, (_, index) => ({
      id: `${id}o${index + 1}`,
      label: `${id} candidate ${index + 1}`,
    })),
  }
}

function election(overrides: Partial<ElectionRecord> = {}): ElectionRecord {
  return {
    id: 'e1',
    title: 'Board 2026',
    description: 'Two seats are up.',
    status: 'open',
    opensAt: 1_770_000_000_000,
    closesAt: 1_770_600_000_000,
    createdBy: 'admin1',
    questions: [question('q1')],
    ...overrides,
  }
}

const CLOSED = election({
  status: 'closed',
  results: { q1: { q1o1: 3, q1o2: 1 } },
  turnout: 4,
})

function renderPage() {
  render(
    <MemoryRouter>
      <MemberElections />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

const MY_VOTE: Vote = { choices: { q1: ['q1o1'] }, votedAt: 1_770_100_000_000 }

// The third element is what getOwnVote returns: its presence is both "I voted"
// and "here is what I picked" — there is no separate marker any more.
const states: [string, ElectionRecord, Vote | null, () => Promise<void>][] = [
  [
    'open and not yet voted offers the ballot under the one ballot notice',
    election(),
    null,
    async () => {
      expect(await screen.findByRole('button', { name: /vote in board 2026/i })).toBeInTheDocument()
      expect(screen.getByText(/your vote is tied to your account/i)).toBeInTheDocument()
      expect(screen.getByText(/never who voted for what/i)).toBeInTheDocument()
    },
  ],
  [
    'open and already voted replaces the ballot with your own choices',
    election(),
    MY_VOTE,
    async () => {
      expect(await screen.findByText(/your ballot is in/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /vote in board 2026/i })).toBeNull()
      expect(screen.getByText('voted')).toBeInTheDocument()
      expect(screen.getByText(/\/\/ your vote/i)).toBeInTheDocument()
      expect(screen.getByText('q1 candidate 1')).toBeInTheDocument()
      expect(getOwnVote).toHaveBeenCalledWith('e1', 'u1')
    },
  ],
  [
    'closed shows the tallies, the turnout and your own vote',
    CLOSED,
    MY_VOTE,
    async () => {
      expect(await screen.findByText('3 votes')).toBeInTheDocument()
      expect(screen.getByText('1 vote')).toBeInTheDocument()
      expect(screen.getByText(/turnout: 4 ballots cast\./i)).toBeInTheDocument()
      // Once in the published tally, once again as "this is what you picked".
      expect(screen.getAllByText('q1 candidate 1')).toHaveLength(2)
    },
  ],
]

test.each(states)('%s', async (_name, record, vote, assert) => {
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [record] })
  vi.mocked(getOwnVote).mockResolvedValue({ ok: true, value: vote })
  renderPage()
  await assert()
})

test('a failed vote lookup says so instead of passing for "not voted"', async () => {
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [election()] })
  vi.mocked(getOwnVote).mockResolvedValue({ ok: false, code: 'permission-denied', message: 'nope' })
  renderPage()

  expect(await screen.findByText(/could not check which elections/i)).toBeInTheDocument()
  // castVote is the authority on one-vote-per-member, so voting stays open.
  expect(screen.getByRole('button', { name: /vote in board 2026/i })).toBeInTheDocument()
})

test('voting enforces max selections, confirms the summary, and casts the exact ballot', async () => {
  const user = userEvent.setup()
  const multi = election({ questions: [question('q1'), question('q2', 2, 3)] })
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [multi] })
  vi.mocked(getOwnVote).mockResolvedValue({ ok: true, value: null })
  vi.mocked(callCastVote).mockResolvedValue({ ok: true, value: undefined })
  renderPage()

  await user.click(await screen.findByRole('button', { name: /vote in board 2026/i }))
  await user.click(screen.getByRole('radio', { name: 'q1 candidate 2' }))
  await user.click(screen.getByRole('checkbox', { name: 'q2 candidate 1' }))
  await user.click(screen.getByRole('checkbox', { name: 'q2 candidate 2' }))
  // maxSelections is 2, so the third option is out of reach until one is freed.
  expect(screen.getByRole('checkbox', { name: 'q2 candidate 3' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: /review ballot/i }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('q1 candidate 2')).toBeInTheDocument()
  expect(within(dialog).getByText('q2 candidate 1, q2 candidate 2')).toBeInTheDocument()

  await user.click(within(dialog).getByRole('button', { name: /cast ballot/i }))
  expect(callCastVote).toHaveBeenCalledWith('e1', {
    q1: ['q1o2'],
    q2: ['q2o1', 'q2o2'],
  })
  expect(await screen.findByText(/ballot cast/i)).toBeInTheDocument()
})
