import { Routes, Route } from 'react-router-dom'

// Placeholder shell — real routes and SiteChrome land with the design-system import.
function Home() {
  return (
    <main>
      <h1>CincyDC</h1>
      <p>Cincinnati&apos;s DEF CON group. Site under construction.</p>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  )
}
