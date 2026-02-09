// src/components/Student/StudentDashboard.js
import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import "./StudentDashboard.css";
import studentImage from "../../assets/student.png"; // keep or replace

function StudentDashboard() {
  const [approved, setApproved] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/student/login");
        return;
      }

      try {
        const approvalRes = await axios.get("http://localhost:5000/api/students/check-approval", {
          headers: { Authorization: `Bearer ${token}` },
        });

        setApproved(approvalRes.data.isApproved);

        if (approvalRes.data.isApproved) {
          const profileRes = await axios.get("http://localhost:5000/api/students/profile", {
            headers: { Authorization: `Bearer ${token}` },
          });
          setStudentName(`${profileRes.data.firstName || ''} ${profileRes.data.lastName || ''}`.trim() || 'Student');
        }
      } catch (err) {
        if (err.response?.status === 403) {
          alert("Account not approved yet.");
        }
        navigate("/student/login");
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/student/login");
  };

  if (loading) return <div className="loading-screen">Loading...</div>;

  if (!approved) {
    return (
      <div className="awaiting-approval">
        <h2>Awaiting Approval</h2>
        <p>Your account is waiting for teacher approval. Please check back later.</p>
      </div>
    );
  }

  return (
    <div className="student-dashboard">
      <header className="dashboard-header">
        <h1>Welcome, {studentName}!</h1>
        <button onClick={handleLogout} className="logout-button">Logout</button>
      </header>

      <div className="dashboard-grid">
        <Link to="/meeting-links" className="dashboard-card primary">
          <span className="icon">📡</span>
          <span>Meetings</span>
        </Link>

        <div className="dashboard-card">
          <span className="icon">🔔</span>
          <span>Notifications</span>
        </div>

        <div className="dashboard-card">
          <span className="icon">📚</span>
          <span>Assignments / Quizzes</span>
        </div>

        <div className="dashboard-card">
          <span className="icon">🏅</span>
          <span>Leaderboard</span>
        </div>

        <div className="dashboard-card">
          <span className="icon">📊</span>
          <span>Attendance</span>
        </div>
      </div>

      <div className="illustration-container">
        <img src={studentImage} alt="Student learning" className="student-illustration" />
      </div>
    </div>
  );
}

export default StudentDashboard;