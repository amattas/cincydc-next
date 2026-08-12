import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

// Keeps Firebase out of the render tree entirely: no init, no network, and the
// pages exercise their unconfigured/empty path.
vi.mock('./lib/firebase', () => ({ firebaseConfigured: false, db: {} }))
vi.mock('firebase/firestore', () => ({}))

const routes: [string, () => HTMLElement][] = [
  ['/', () => screen.getByRole('heading', { name: /def con group/i })],
  ['/schedule', () => screen.getByRole('heading', { level: 1, name: /^schedule$/i })],
  ['/conduct', () => screen.getByRole('heading', { level: 1, name: /code of conduct/i })],
  ['/faq', () => screen.getByRole('heading', { level: 1, name: /^faq$/i })],
  ['/join', () => screen.getByRole('heading', { level: 1, name: /join the chapter/i })],
  ['/members', () => screen.getByText(/members area under construction/i)],
  ['/nope', () => screen.getByText(/err 404: page not found/i)],
]

test.each(routes)('renders %s inside the site chrome', (path, findDistinctive) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  expect(findDistinctive()).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument()
})
