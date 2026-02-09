// src/App.js
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Public / Auth Pages
import HomePage from './components/HomePage';
import TeacherRegister from './components/Teacher/TeacherRegister';
import TeacherLogin from './components/Teacher/TeacherLogin';
import StudentRegister from './components/Student/StudentRegister';
import StudentLogin from './components/Student/StudentLogin';
import ForgotPassword from './components/ForgotPassword';

// Protected Pages & Components
import TeacherDashboard from './components/Teacher/TeacherDashboard';
import CreateMeeting from './components/CreateMeeting';
import StudentDashboard from './components/Student/StudentDashboard';
import JoinMeeting from './components/JoinMeeting';
import MeetingRoom from './components/MeetingRoom';       // Combined teacher + student room
import MeetingHistory from './components/MeetingHistory'; // Combined student + teacher meetings list
import BreakoutRoom from './components/BreakoutRoom';
import AttendanceDashboard from './components/AttendanceDashboard';

// Simple Protected Route wrapper
const ProtectedRoute = ({ children, redirectTo }) => {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to={redirectTo} replace />;
};

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>

          {/* ────────────────────────────────────────────────
              Public Routes (no login required)
          ──────────────────────────────────────────────── */}
          <Route path="/" element={<HomePage />} />

          {/* Teacher Auth */}
          <Route path="/teacher/register" element={<TeacherRegister />} />
          <Route path="/teacher/login" element={<TeacherLogin />} />

          {/* Student Auth */}
          <Route path="/student/register" element={<StudentRegister />} />
          <Route path="/student/login" element={<StudentLogin />} />

          {/* Password Recovery */}
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Public Meeting Join Page (anyone with link can access) */}
          <Route path="/meeting/:meetingId" element={<JoinMeeting />} />

          {/* ────────────────────────────────────────────────
              Teacher Protected Routes
          ──────────────────────────────────────────────── */}
          <Route
            path="/teacher/dashboard"
            element={
              <ProtectedRoute redirectTo="/teacher/login">
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher/create-meeting"
            element={
              <ProtectedRoute redirectTo="/teacher/login">
                <CreateMeeting />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher/meeting/:meetingId"
            element={
              <ProtectedRoute redirectTo="/teacher/login">
                <MeetingRoom role="teacher" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher/my-meetings"
            element={
              <ProtectedRoute redirectTo="/teacher/login">
                <MeetingHistory role="teacher" />
              </ProtectedRoute>
            }
          />

          {/* ────────────────────────────────────────────────
              Student Protected Routes
          ──────────────────────────────────────────────── */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute redirectTo="/student/login">
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/meeting-links"
            element={
              <ProtectedRoute redirectTo="/student/login">
                <MeetingHistory role="student" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/meeting-room/:meetingId"
            element={
              <ProtectedRoute redirectTo="/student/login">
                <MeetingRoom role="student" />
              </ProtectedRoute>
            }
          />
          
<Route path="/meeting/:meetingId" element={<MeetingRoom role="student" />} />
<Route path="/teacher/meeting/:meetingId" element={<MeetingRoom role="teacher" />} />
          {/* ────────────────────────────────────────────────
              404 / Catch-all
          ──────────────────────────────────────────────── */}
          <Route path="*" element={<Navigate to="/" replace />} />
          <Route path="/meeting/:meetingId/attendance" element={<AttendanceDashboard />} />
        <Route path="/breakout-room/:breakoutId" element={<BreakoutRoom />} />

        </Routes>
      </div>
    </Router>
  );
}

export default App;





// App.js or your main routing file

