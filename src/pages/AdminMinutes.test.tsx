import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { createMinutes, listMinutes, uploadMinutesPdf } from '../lib/minutes'
import AdminMinutes from './AdminMinutes'

vi.mock('../lib/firebase', () => ({
  firebaseConfigured: true,
  db: {},
  functions: {},
  storage: {},
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/storage', () => ({}))
vi.mock('../lib/minutes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/minutes')>()),
  listMinutes: vi.fn(),
  createMinutes: vi.fn(),
  uploadMinutesPdf: vi.fn(),
  deleteMinutes: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listMinutes).mockResolvedValue({ ok: true, value: [] })
})

async function renderPage() {
  render(
    <MemoryRouter>
      <AdminMinutes />
    </MemoryRouter>,
  )
  return screen.findByRole('button', { name: /post minutes/i })
}

function pdf(name: string) {
  return new File(['%PDF-1.4'], name, { type: 'application/pdf' })
}

// The Storage rules only accept [A-Za-z0-9_.-]+\.pdf, so the form has to catch
// everything else before an upload starts.
const filenames: [string, boolean][] = [
  ['2026-08-20_board.pdf', true],
  ['august board.pdf', false],
  ['minutes.docx', false],
]

test.each(filenames)('a pdf named %s is accepted: %s', async (name, allowed) => {
  const user = userEvent.setup()
  vi.mocked(uploadMinutesPdf).mockResolvedValue({ ok: true, value: `minutes/${name}` })
  vi.mocked(createMinutes).mockResolvedValue({ ok: true, value: 'm1' })
  const submit = await renderPage()

  fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'August board meeting' } })
  fireEvent.change(screen.getByLabelText(/meeting date/i), { target: { value: '2026-08-20' } })
  await user.upload(screen.getByLabelText(/pdf/i), pdf(name))
  await user.click(submit)

  if (allowed) {
    expect(uploadMinutesPdf).toHaveBeenCalledTimes(1)
    expect(createMinutes).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'August board meeting', storagePath: `minutes/${name}` }),
    )
  } else {
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(uploadMinutesPdf).not.toHaveBeenCalled()
    expect(createMinutes).not.toHaveBeenCalled()
  }
})

test('markdown-only minutes post without an upload', async () => {
  const user = userEvent.setup()
  vi.mocked(createMinutes).mockResolvedValue({ ok: true, value: 'm1' })
  const submit = await renderPage()

  fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'July board meeting' } })
  fireEvent.change(screen.getByLabelText(/meeting date/i), { target: { value: '2026-07-16' } })
  fireEvent.change(screen.getByLabelText(/body/i), { target: { value: '## Decisions' } })
  await user.click(submit)

  expect(uploadMinutesPdf).not.toHaveBeenCalled()
  expect(createMinutes).toHaveBeenCalledWith({
    title: 'July board meeting',
    meetingDate: new Date(2026, 6, 16).getTime(),
    body: '## Decisions',
    storagePath: undefined,
  })
})
