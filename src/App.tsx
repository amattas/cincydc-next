import { Route, Routes } from 'react-router-dom'
import { RequireAdmin, RequireMember } from './components/guards'
import SiteChrome from './components/SiteChrome'
import { AuthProvider } from './lib/auth'
import AdminMembers from './pages/AdminMembers'
import Conduct from './pages/Conduct'
import Faq from './pages/Faq'
import Home from './pages/Home'
import Join from './pages/Join'
import MemberProfile from './pages/MemberProfile'
import Members from './pages/Members'
import NotFound from './pages/NotFound'
import Schedule from './pages/Schedule'
import SignIn from './pages/SignIn'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<SiteChrome />}>
          <Route path="/" element={<Home />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/conduct" element={<Conduct />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/join" element={<Join />} />
          <Route path="/signin" element={<SignIn />} />
          <Route element={<RequireMember />}>
            <Route path="/members" element={<Members />} />
            <Route path="/members/profile" element={<MemberProfile />} />
          </Route>
          <Route element={<RequireAdmin />}>
            <Route path="/admin/members" element={<AdminMembers />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
