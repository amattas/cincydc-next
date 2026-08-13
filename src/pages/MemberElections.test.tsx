import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import {
  callCastVote,
  getOwnRecordedVote,
  getVoterMarker,
  listElectionsForMember,
  type ElectionRecord,
} from '../lib/elections'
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
  getVoterMarker: vi.fn(),
  getOwnRecordedVote: vi.fn(),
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
    ballotType: 'secret',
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
  vi.mocked(getOwnRecordedVote).mockResolvedValue({ ok: true, value: null })
})

const states: [string, ElectionRecord, boolean, () => Promise<void>][] = [
  [
    'open and not yet voted offers the ballot',
    election(),
    false,
    async () => {
      expect(await screen.findByRole('button', { name: /vote in board 2026/i })).toBeInTheDocument()
      expect(screen.getByText(/your ballot is anonymous/i)).toBeInTheDocument()
    },
  ],
  [
    'open and already voted shows the voted state instead',
    election(),
    true,
    async () => {
      expect(await screen.findByText(/your ballot is in/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /vote in board 2026/i })).toBeNull()
      expect(screen.getByText('voted')).toBeInTheDocument()
    },
  ],
  [
    'closed shows the tallies and the turnout',
    CLOSED,
    true,
    async () => {
      expect(await screen.findByText('3 votes')).toBeInTheDocument()
      expect(screen.getByText('1 vote')).toBeInTheDocument()
      expect(screen.getByText(/turnout: 4 ballots cast\./i)).toBeInTheDocument()
    },
  ],
]

test.each(states)('%s', async (_name, record, voted, assert) => {
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [record] })
  vi.mocked(getVoterMarker).mockResolvedValue({
    ok: true,
    value: voted ? { votedAt: 1_770_100_000_000 } : null,
  })
  renderPage()
  await assert()
})

test('voting enforces max selections, confirms the summary, and casts the exact ballot', async () => {
  const user = userEvent.setup()
  const multi = election({ questions: [question('q1'), question('q2', 2, 3)] })
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [multi] })
  vi.mocked(getVoterMarker).mockResolvedValue({ ok: true, value: null })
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

test('a recorded ballot shows the member their own past vote', async () => {
  const recorded = { ...CLOSED, ballotType: 'recorded' as const }
  vi.mocked(listElectionsForMember).mockResolvedValue({ ok: true, value: [recorded] })
  vi.mocked(getVoterMarker).mockResolvedValue({ ok: true, value: { votedAt: 1 } })
  vi.mocked(getOwnRecordedVote).mockResolvedValue({
    ok: true,
    value: { choices: { q1: ['q1o1'] }, votedAt: 1 },
  })
  renderPage()

  expect(await screen.findByText(/\/\/ your vote/i)).toBeInTheDocument()
  // Once in the published tally, once again as "this is what you picked".
  expect(screen.getAllByText('q1 candidate 1')).toHaveLength(2)
  expect(getOwnRecordedVote).toHaveBeenCalledWith('e1', 'u1')
})
