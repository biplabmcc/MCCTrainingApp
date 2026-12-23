import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout, Protected } from './components/Layout'
import { AuthProvider } from './lib/auth'
import { About, Contact, Home, NotFound } from './pages/Public'
import { ForgotPassword, Login, Register, ResetPassword } from './pages/Account'
import { CoursePage, Dashboard, Search } from './pages/Courses'
import { Player } from './pages/Player'
import { TopicPdfs, TopicVideos } from './pages/Training'
import { Assignment } from './pages/Assignment'
import { MyAssignments } from './pages/MyAssignments'
import { Evaluate, MyResults, SubmissionPage } from './pages/Submissions'
import { Admin } from './pages/Admin'
import { CourseEditor } from './pages/CourseEditor'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route element={<Protected />}>
              <Route path="search" element={<Search />} />
              <Route path="training/:slug/pdf" element={<TopicPdfs />} />
              <Route path="training/:slug/video" element={<TopicVideos />} />
              <Route path="courses/:courseId" element={<CoursePage />} />
              <Route path="courses/:courseId/sessions/:sessionId" element={<Player />} />
              <Route path="courses/:courseId/assignment" element={<Assignment />} />
              <Route path="submissions/:id" element={<SubmissionPage />} />
            </Route>
            <Route element={<Protected notFor="Administrator" />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="assignments" element={<MyAssignments />} />
              <Route path="submissions" element={<MyResults />} />
            </Route>
            <Route element={<Protected roles={['Evaluator', 'Administrator']} />}>
              <Route path="evaluate" element={<Evaluate />} />
            </Route>
            <Route element={<Protected roles={['Administrator']} />}>
              <Route path="admin" element={<Admin />} />
              <Route path="admin/courses/:courseId" element={<CourseEditor />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
