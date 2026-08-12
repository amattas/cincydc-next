import { Route, Routes } from 'react-router-dom'
import SiteChrome from './components/SiteChrome'
import Conduct from './pages/Conduct'
import Faq from './pages/Faq'
import Home from './pages/Home'
import Join from './pages/Join'
import Members from './pages/Members'
import NotFound from './pages/NotFound'
import Schedule from './pages/Schedule'

export default function App() {
  return (
    <Routes>
      <Route element={<SiteChrome />}>
        <Route path="/" element={<Home />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/conduct" element={<Conduct />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/join" element={<Join />} />
        <Route path="/members" element={<Members />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
