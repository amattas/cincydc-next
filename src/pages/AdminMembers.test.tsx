import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { callApproveMember, listProfiles, type ProfileRecord } from '../lib/members'
import AdminMembers from './AdminMembers'

vi.mock('../lib/members', () => ({
  listProfiles: vi.fn(),
  callApproveMember: vi.fn(),
  callRevokeMember: vi.fn(),
}))

function record(uid: string, handle: string, status: ProfileRecord['status']): ProfileRecord {
  return {
    uid,
    handle,
    legalName: `${handle} realname`,
    birthdate: '1990-12-10',
    address: { street: '1311 Vine St', city: 'Cincinnati', state: 'OH', zip: '45202' },
    phone: '513 555 0134',
    email: `${handle}@example.com`,
    status,
    createdAt: 1_700_000_000_000,
  }
}

// listProfiles already sorts pending first; the page must not resort it away.
const ROWS = [record('u2', 'pending1', 'pending'), record('u1', 'approved1', 'approved')]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listProfiles).mockResolvedValue({ ok: true, value: ROWS })
})

test('lists profiles with pending applications first', async () => {
  render(
    <MemoryRouter>
      <AdminMembers />
    </MemoryRouter>,
  )
  const rows = await screen.findAllByRole('row')
  // rows[0] is the header.
  expect(within(rows[1]).getByText('pending1')).toBeInTheDocument()
  expect(within(rows[1]).getByText('pending')).toBeInTheDocument()
  expect(within(rows[2]).getByText('approved1')).toBeInTheDocument()
  expect(within(rows[2]).getByRole('button', { name: /revoke approved1/i })).toBeInTheDocument()
})

test('approving confirms, calls the function, and reports the result', async () => {
  const user = userEvent.setup()
  vi.mocked(callApproveMember).mockResolvedValue({ ok: true, value: undefined })
  render(
    <MemoryRouter>
      <AdminMembers />
    </MemoryRouter>,
  )

  await user.click(await screen.findByRole('button', { name: /approve pending1/i }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/grants a vote/i)).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: /^approve$/i }))

  expect(callApproveMember).toHaveBeenCalledWith('u2')
  expect(await screen.findByText(/pending1 is now approved\./i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /revoke pending1/i })).toBeInTheDocument()
})
