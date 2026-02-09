// src/components/AttendanceDashboard.js
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Download, Clock, User, Calendar } from 'lucide-react';

const AttendanceDashboard = () => {
  const { meetingId } = useParams();
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAttendance();
  }, [meetingId]);

  const fetchAttendance = async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/meeting/${meetingId}/attendance`);
      setAttendance(response.data);
    } catch (error) {
      console.error('Error fetching attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateDuration = (record) => {
    if (record.leaveTime) {
      return `${Math.floor(record.duration / 60)}m ${Math.floor(record.duration % 60)}s`;
    }
    const currentTime = new Date();
    const duration = (currentTime - new Date(record.joinTime)) / 1000;
    return `${Math.floor(duration / 60)}m ${Math.floor(duration % 60)}s`;
  };

  const exportToCSV = () => {
    const csv = [
      ['Name', 'Role', 'Join Time', 'Leave Time', 'Duration'],
      ...attendance.map(record => [
        record.userName,
        record.role,
        new Date(record.joinTime).toLocaleString(),
        record.leaveTime ? new Date(record.leaveTime).toLocaleString() : 'Still Present',
        calculateDuration(record)
      ])
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${meetingId}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="loading">Loading attendance data...</div>;
  }

  return (
    <div className="attendance-dashboard">
      <div className="dashboard-header">
        <h2>Attendance Report</h2>
        <button className="export-btn" onClick={exportToCSV}>
          <Download size={18} />
          Export CSV
        </button>
      </div>
      
      <div className="attendance-summary">
        <div className="summary-card">
          <User size={24} />
          <div>
            <h3>Total Participants</h3>
            <p>{attendance.length}</p>
          </div>
        </div>
        <div className="summary-card">
          <Clock size={24} />
          <div>
            <h3>Average Duration</h3>
            <p>
              {attendance.length > 0 
                ? `${Math.floor(attendance.reduce((acc, rec) => acc + (rec.duration || 0), 0) / attendance.length / 60)} minutes`
                : 'N/A'
              }
            </p>
          </div>
        </div>
        <div className="summary-card">
          <Calendar size={24} />
          <div>
            <h3>Meeting Date</h3>
            <p>{attendance.length > 0 ? new Date(attendance[0].joinTime).toLocaleDateString() : 'N/A'}</p>
          </div>
        </div>
      </div>
      
      <div className="attendance-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Join Time</th>
              <th>Leave Time</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {attendance.map((record, index) => (
              <tr key={index}>
                <td>{record.userName}</td>
                <td>
                  <span className={`role-badge ${record.role}`}>
                    {record.role}
                  </span>
                </td>
                <td>{new Date(record.joinTime).toLocaleString()}</td>
                <td>{record.leaveTime ? new Date(record.leaveTime).toLocaleString() : '-'}</td>
                <td>{calculateDuration(record)}</td>
                <td>
                  <span className={`status-badge ${record.leaveTime ? 'left' : 'present'}`}>
                    {record.leaveTime ? 'Left' : 'Present'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AttendanceDashboard;