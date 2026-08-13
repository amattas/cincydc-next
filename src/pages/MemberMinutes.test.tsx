import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { getMinutesPdfUrl, listMinutes, type MinutesRecord } from '../lib/minutes'
import MemberMinutes from './MemberMinutes'

// The page reaches lib/events for date formatting; keep Firestore's transport,
// which does not load under jsdom, out of the graph entirely.
vi.mock('../lib/firebase', () => ({ firebaseConfigured: true, db: {}, storage: {} }))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/storage', () => ({}))
vi.mock('../lib/minutes', () => ({
  listMinutes: vi.fn(),
  getMinutesPdfUrl: vi.fn(),
}))

const ROWS: MinutesRecord[] = [
  {
    id: 'm2',
    title: 'August board meeting',
    meetingDate: Date.UTC(2026, 7, 20, 16),
    body: '## Decisions\n\nVenue renewed.',
    storagePath: 'minutes/2026-08-20.pdf',
    createdAt: 1,
  },
  {
    id: 'm1',
    title: 'July board meeting',
    meetingDate: Date.UTC(2026, 6, 16, 16),
    body: 'Nothing controversial.',
    createdAt: 1,
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listMinutes).mockResolvedValue({ ok: true, value: ROWS })
})

function renderPage() {
  render(
    <MemoryRouter>
      <MemberMinutes />
    </MemoryRouter>,
  )
}

test('lists minutes newest first and expands the markdown body', async () => {
  const user = userEvent.setup()
  renderPage()

  const headings = await screen.findAllByText(/^\w+ board meeting$/)
  expect(headings.map((node) => node.textContent)).toEqual([
    'August board meeting',
    'July board meeting',
  ])

  await user.click(screen.getByRole('button', { name: /read august board meeting/i }))
  expect(screen.getByRole('heading', { name: /decisions/i })).toBeInTheDocument()
})

test('opening a pdf resolves its download url', async () => {
  const user = userEvent.setup()
  const open = vi.fn()
  vi.stubGlobal('open', open)
  vi.mocked(getMinutesPdfUrl).mockResolvedValue({ ok: true, value: 'https://example.test/m2.pdf' })
  renderPage()

  await user.click(await screen.findByRole('button', { name: /open pdf for august/i }))
  expect(getMinutesPdfUrl).toHaveBeenCalledWith('minutes/2026-08-20.pdf')
  expect(open).toHaveBeenCalledWith('https://example.test/m2.pdf', '_blank', 'noopener,noreferrer')
  vi.unstubAllGlobals()
})
