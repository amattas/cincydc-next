import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { createElection, listElectionsAdmin } from '../lib/elections'
import AdminElections from './AdminElections'

vi.mock('../lib/firebase', () => ({
  firebaseConfigured: true,
  db: {},
  functions: {},
  storage: {},
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/functions', () => ({}))
vi.mock('../lib/auth', () => ({
  useAuth: () => ({ user: { uid: 'admin1' }, role: 'admin', loading: false }),
}))
vi.mock('../lib/elections', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/elections')>()),
  listElectionsAdmin: vi.fn(),
  createElection: vi.fn(),
  updateDraftElection: vi.fn(),
  openElection: vi.fn(),
  extendCloseTime: vi.fn(),
  deleteDraft: vi.fn(),
  callCloseElection: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listElectionsAdmin).mockResolvedValue({ ok: true, value: [] })
})

function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

async function renderForm() {
  render(
    <MemoryRouter>
      <AdminElections />
    </MemoryRouter>,
  )
  return screen.findByRole('button', { name: /create draft/i })
}

/** Each case fills the form up to the point the rule under test should bite. */
const invalid: [string, () => void][] = [
  ['give the election a title.', () => {}],
  [
    'set both an opening and a closing time.',
    () => {
      set(/title/i, 'Board 2026')
    },
  ],
  [
    'voting has to close after it opens.',
    () => {
      set(/title/i, 'Board 2026')
      set(/opens/i, '2026-09-01T19:00')
      set(/closes/i, '2026-08-01T19:00')
    },
  ],
  [
    'add at least one question.',
    () => {
      set(/title/i, 'Board 2026')
      set(/opens/i, '2026-08-01T19:00')
      set(/closes/i, '2026-09-01T19:00')
    },
  ],
]

test.each(invalid)('the create form refuses to submit: %s', async (message, fill) => {
  const user = userEvent.setup()
  const submit = await renderForm()
  fill()
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(createElection).not.toHaveBeenCalled()
})

test('a question with fewer than two filled options is rejected', async () => {
  const user = userEvent.setup()
  const submit = await renderForm()
  set(/title/i, 'Board 2026')
  set(/opens/i, '2026-08-01T19:00')
  set(/closes/i, '2026-09-01T19:00')
  await user.click(screen.getByRole('button', { name: /add question/i }))
  set(/question 1/i, 'Who chairs?')
  set(/option 1/i, 'Ada')
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent('every question needs at least two options.')
  expect(createElection).not.toHaveBeenCalled()
})

test('a valid form creates a draft with no server-written keys in the payload', async () => {
  const user = userEvent.setup()
  vi.mocked(createElection).mockResolvedValue({ ok: true, value: 'e1' })
  const submit = await renderForm()

  set(/title/i, 'Board 2026')
  set(/description/i, 'Two seats are up.')
  set(/opens/i, '2026-08-01T19:00')
  set(/closes/i, '2026-09-01T19:00')
  await user.click(screen.getByRole('button', { name: /add question/i }))
  set(/question 1/i, 'Who chairs?')
  set(/option 1/i, 'Ada')
  set(/option 2/i, 'Grace')
  await user.click(submit)

  expect(createElection).toHaveBeenCalledTimes(1)
  const [payload, uid] = vi.mocked(createElection).mock.calls[0]
  expect(uid).toBe('admin1')
  expect(payload).toMatchObject({
    title: 'Board 2026',
    description: 'Two seats are up.',
    ballotType: 'secret',
    questions: [
      {
        text: 'Who chairs?',
        maxSelections: 1,
        options: [{ label: 'Ada' }, { label: 'Grace' }],
      },
    ],
  })
  expect(payload.closesAt).toBeGreaterThan(payload.opensAt)
  // results/turnout/closedAt are server-written; the rules reject a create that
  // carries them, so the form must never send them.
  for (const key of ['results', 'turnout', 'closedAt', 'status', 'createdBy']) {
    expect(payload).not.toHaveProperty(key)
  }
})
