import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { createEvent, deleteEvent, listEventsAdmin, type EventRecord } from '../lib/events'
import AdminEvents from './AdminEvents'

vi.mock('../lib/firebase', () => ({ firebaseConfigured: true, db: {} }))
vi.mock('firebase/firestore', () => ({}))
vi.mock('../lib/events', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/events')>()),
  listEventsAdmin: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}))

const EXISTING: EventRecord = {
  id: 'ev1',
  title: 'Lockpicking lab',
  kind: 'lab',
  startsAt: new Date(2026, 7, 20, 19).getTime(),
  venue: 'Union Hall',
  blurb: 'Bring a laptop or do not.',
  status: 'published',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listEventsAdmin).mockResolvedValue({ ok: true, value: [EXISTING] })
})

test('creating and deleting an event calls the service with the right shape', async () => {
  const user = userEvent.setup()
  vi.mocked(createEvent).mockResolvedValue({ ok: true, value: 'ev2' })
  vi.mocked(deleteEvent).mockResolvedValue({ ok: true, value: undefined })
  render(
    <MemoryRouter>
      <AdminEvents />
    </MemoryRouter>,
  )

  const submit = await screen.findByRole('button', { name: /create event/i })
  fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: 'Intro to Ghidra' } })
  fireEvent.change(screen.getByLabelText(/kind/i), { target: { value: 'talk' } })
  fireEvent.change(screen.getByLabelText(/starts/i), { target: { value: '2026-09-17T19:00' } })
  fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: 'Union Hall' } })
  fireEvent.change(screen.getByLabelText(/blurb/i), { target: { value: 'Decompilers, plainly.' } })
  fireEvent.change(screen.getByLabelText(/status/i), { target: { value: 'published' } })
  await user.click(submit)

  expect(createEvent).toHaveBeenCalledWith({
    title: 'Intro to Ghidra',
    kind: 'talk',
    startsAt: new Date(2026, 8, 17, 19).getTime(),
    venue: 'Union Hall',
    blurb: 'Decompilers, plainly.',
    status: 'published',
  })

  await user.click(screen.getByRole('button', { name: /delete lockpicking lab/i }))
  await user.click(screen.getByRole('button', { name: /^delete$/i }))
  expect(deleteEvent).toHaveBeenCalledWith('ev1')
})
