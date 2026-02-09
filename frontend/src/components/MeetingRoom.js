// src/components/MeetingRoom.js - UPDATED with Sidebar Tabs
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import {
  Mic, MicOff, Video, VideoOff, X, Send, Users, LogOut,
  Hand, ScreenShare, LayoutGrid, LayoutList, Lock, Unlock,
  Copy, Hash, Clock, Circle, Trash2, Pin, Grid, UserPlus,
  PenTool, PlayCircle, StopCircle, Download, Eraser, Save,
  Film, VolumeX, Volume2, User, MessageCircle,
  CameraOff, ThumbsUp, ChevronLeft
} from 'lucide-react';
import './MeetingRoom.css';

const MeetingRoom = ({ role = 'student' }) => {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  
  // States
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [activeSidebar, setActiveSidebar] = useState('chat'); // 'chat', 'participants', 'breakout', 'whiteboard'
  const [chatMessage, setChatMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [pinnedMessages, setPinnedMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState('00:00');
  const [recordings, setRecordings] = useState([]);
  const [breakoutRooms, setBreakoutRooms] = useState([]);
  const [whiteboardContent, setWhiteboardContent] = useState('');
  const [meetingTopic, setMeetingTopic] = useState('Virtual Classroom');
  const [meetingTime, setMeetingTime] = useState('00:00');
  const [layoutMode, setLayoutMode] = useState('grid');
  const [meetingLocked, setMeetingLocked] = useState(false);
  const [showLeaveOptions, setShowLeaveOptions] = useState(false);
  const [showBreakoutCreation, setShowBreakoutCreation] = useState(false);
  const [breakoutRoomCount, setBreakoutRoomCount] = useState(2);
  
  // Refs
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const chatEndRef = useRef(null);
  const screenStreamRef = useRef(null);
  const mediaStreamRef = useRef(null);

  // Initialize user
  useEffect(() => {
    if (role === 'teacher') {
      const teacherData = JSON.parse(localStorage.getItem('teacherUser') || '{}');
      const fullName = `${teacherData.firstName || ''} ${teacherData.lastName || ''}`.trim();
      setUserName(fullName || 'Teacher');
      setUserId(`teacher_${Date.now()}`);
    } else {
      const studentName = localStorage.getItem('currentStudentName') || 'Student';
      setUserName(studentName);
      setUserId(`student_${Date.now()}`);
    }
  }, [role, meetingId]);

  // Initialize socket
  useEffect(() => {
    const socket = io('http://localhost:5000', {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5
    });

    socketRef.current = socket;

    socket.emit('join-meeting', {
      meetingId,
      userId,
      userName,
      role
    });

    socket.on('meeting-joined', (data) => {
      if (data.participants) {
        setParticipants(data.participants.filter(p => p.userId !== userId));
      }
      
      setMessages(prev => [...prev, {
        id: 'welcome',
        type: 'system',
        text: `Welcome to the meeting, ${userName}!`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    socket.on('user-joined', (user) => {
      setParticipants(prev => [...prev, user]);
      
      setMessages(prev => [...prev, {
        id: `join-${Date.now()}`,
        type: 'system',
        text: `${user.userName} joined the meeting`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    socket.on('user-left', (userId) => {
      setParticipants(prev => prev.filter(p => p.userId !== userId));
      
      setMessages(prev => [...prev, {
        id: `leave-${Date.now()}`,
        type: 'system',
        text: 'A participant left the meeting',
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    socket.on('chat-message', (message) => {
      setMessages(prev => [...prev, message]);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [meetingId, userId, userName, role]);

  // Meeting time display
  useEffect(() => {
    const startTime = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const minutes = Math.floor(elapsed / 60000);
      const seconds = Math.floor((elapsed % 60000) / 1000);
      setMeetingTime(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Chat functions
  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;

    const message = {
      id: Date.now().toString(),
      userId,
      userName,
      text: chatMessage,
      timestamp: new Date().toLocaleTimeString(),
      type: 'chat'
    };

    if (socketRef.current) {
      socketRef.current.emit('chat-message', {
        meetingId,
        message
      });
    }

    setMessages(prev => [...prev, message]);
    setChatMessage('');
  };

  // Get current participant count
  const totalParticipants = participants.length + 1;

  // Auto scroll chat to bottom
  useEffect(() => {
    if (chatEndRef.current && activeSidebar === 'chat') {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeSidebar]);

  return (
    <div className="meeting-room">
      {/* Header */}
      <header className="meeting-header">
        <div className="header-left">
          <div className="meeting-info">
            <h2 className="meeting-title">{meetingTopic}</h2>
            <div className="meeting-details">
              <span className="meeting-id">
                <Hash size={10} />
                {meetingId}
              </span>
              <span className="meeting-time">
                <Clock size={10} />
                {meetingTime}
              </span>
            </div>
          </div>
        </div>

        <div className="header-center">
          <div className="participant-count">
            <Users size={12} />
            <span>{totalParticipants}</span>
          </div>
        </div>

        <div className="header-right">
          <button className="icon-btn" title="Copy meeting link">
            <Copy size={14} />
          </button>
          {role === 'teacher' && (
            <button className="icon-btn" title="Lock meeting">
              <Lock size={14} />
            </button>
          )}
          <button className="icon-btn" title="Fullscreen">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="meeting-main">
        <div className="main-content-wrapper">
          {/* Video Grid Area (3/4) */}
          <div className="video-grid-area">
            <div className="video-grid-container">
              <div className={`video-grid ${layoutMode}`}>
                {/* Local Video */}
                <div className="video-tile local">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="video-element"
                  />
                  <div className="video-overlay">
                    <div className="video-info">
                      <span className="user-name">
                        {userName} (You)
                        {!cameraOn && <CameraOff size={10} className="status-icon" />}
                        {!micOn && <MicOff size={10} className="status-icon" />}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Remote Participants */}
                {participants.map((participant) => (
                  <div key={participant.userId} className="video-tile remote">
                    <div className="video-placeholder">
                      <div className="avatar">
                        {participant.userName?.charAt(0) || 'U'}
                      </div>
                    </div>
                    <div className="video-overlay">
                      <div className="video-info">
                        <span className="user-name">
                          {participant.userName}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sidebar (1/4) */}
          <div className="right-sidebar">
            {/* Sidebar Tabs */}
            <div className="sidebar-tabs">
              <button 
                className={`sidebar-tab ${activeSidebar === 'chat' ? 'active' : ''}`}
                onClick={() => setActiveSidebar('chat')}
              >
                Chat {messages.length > 0 && <span className="sidebar-tab-badge">{messages.length}</span>}
              </button>
              <button 
                className={`sidebar-tab ${activeSidebar === 'participants' ? 'active' : ''}`}
                onClick={() => setActiveSidebar('participants')}
              >
                Participants <span className="sidebar-tab-badge">{totalParticipants}</span>
              </button>
              {role === 'teacher' && (
                <>
                  <button 
                    className={`sidebar-tab ${activeSidebar === 'breakout' ? 'active' : ''}`}
                    onClick={() => setActiveSidebar('breakout')}
                  >
                    Breakout
                  </button>
                  <button 
                    className={`sidebar-tab ${activeSidebar === 'whiteboard' ? 'active' : ''}`}
                    onClick={() => setActiveSidebar('whiteboard')}
                  >
                    Whiteboard
                  </button>
                </>
              )}
            </div>

            {/* Sidebar Content */}
            <div className="sidebar-content">
              
              {/* Chat Panel */}
              <div className={`sidebar-panel ${activeSidebar === 'chat' ? 'active' : ''}`}>
                <div className="panel-header">
                  <h3>Chat</h3>
                  <div className="panel-actions">
                    <button 
                      className="icon-btn small"
                      onClick={() => setMessages([])}
                      title="Clear chat"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="panel-content">
                  <div className="chat-messages-container">
                    {messages.map((message) => (
                      <div 
                        key={message.id} 
                        className={`message ${message.type} ${message.userId === userId ? 'sent' : ''}`}
                      >
                        {message.type === 'chat' && message.userId !== userId && (
                          <div className="message-sender">{message.userName}</div>
                        )}
                        <div className="message-content">{message.text}</div>
                        <div className="message-time">{message.timestamp}</div>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>
                </div>
                <div className="chat-input-area">
                  <form onSubmit={sendChatMessage} className="chat-input-form">
                    <input
                      type="text"
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      placeholder="Type a message..."
                      autoComplete="off"
                    />
                    <button type="submit" className="send-btn">
                      <Send size={16} />
                    </button>
                  </form>
                </div>
              </div>

              {/* Participants Panel */}
              <div className={`sidebar-panel ${activeSidebar === 'participants' ? 'active' : ''}`}>
                <div className="panel-header">
                  <h3>Participants ({totalParticipants})</h3>
                  <div className="panel-actions">
                    {role === 'teacher' && (
                      <button 
                        className="icon-btn small"
                        title="Mute All"
                      >
                        <VolumeX size={14} />
                      </button>
                    )}
                    <button 
                      className="back-to-chat-btn"
                      onClick={() => setActiveSidebar('chat')}
                    >
                      <ChevronLeft size={12} />
                      Back to Chat
                    </button>
                  </div>
                </div>
                <div className="panel-content">
                  <div className="participants-list">
                    <div className="participant-item local">
                      <div className="participant-avatar">
                        {userName.charAt(0)}
                      </div>
                      <div className="participant-info">
                        <span className="participant-name">
                          {userName} (You)
                        </span>
                        <span className="participant-status">
                          {micOn ? 'Audio On' : 'Muted'} • {cameraOn ? 'Video On' : 'Video Off'}
                        </span>
                      </div>
                    </div>
                    
                    {participants.map(participant => (
                      <div key={participant.userId} className="participant-item">
                        <div className="participant-avatar">
                          {participant.userName?.charAt(0) || 'U'}
                        </div>
                        <div className="participant-info">
                          <span className="participant-name">
                            {participant.userName}
                          </span>
                          <span className="participant-status">
                            Joined
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Breakout Rooms Panel */}
              {role === 'teacher' && (
                <div className={`sidebar-panel ${activeSidebar === 'breakout' ? 'active' : ''}`}>
                  <div className="panel-header">
                    <h3>Breakout Rooms</h3>
                    <div className="panel-actions">
                      <button 
                        className="back-to-chat-btn"
                        onClick={() => setActiveSidebar('chat')}
                      >
                        <ChevronLeft size={12} />
                        Back to Chat
                      </button>
                    </div>
                  </div>
                  <div className="panel-content">
                    <div className="empty-state">
                      <Grid size={24} />
                      <p>No breakout rooms created</p>
                      <button className="btn primary" onClick={() => setShowBreakoutCreation(true)}>
                        Create Breakout Rooms
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Whiteboard Panel */}
              {role === 'teacher' && (
                <div className={`sidebar-panel ${activeSidebar === 'whiteboard' ? 'active' : ''}`}>
                  <div className="panel-header">
                    <h3>Whiteboard</h3>
                    <div className="panel-actions">
                      <button 
                        className="back-to-chat-btn"
                        onClick={() => setActiveSidebar('chat')}
                      >
                        <ChevronLeft size={12} />
                        Back to Chat
                      </button>
                    </div>
                  </div>
                  <div className="panel-content">
                    <textarea
                      value={whiteboardContent}
                      onChange={(e) => setWhiteboardContent(e.target.value)}
                      placeholder="Write notes here..."
                      className="whiteboard-textarea"
                      rows={15}
                    />
                    <div className="whiteboard-hint">
                      💡 Students can view this whiteboard. Use it for explanations, notes, or instructions.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Layout Controls */}
        <div className="layout-controls">
          <button 
            className={`layout-btn ${layoutMode === 'grid' ? 'active' : ''}`}
            onClick={() => setLayoutMode('grid')}
            title="Grid View"
          >
            <LayoutGrid size={16} />
          </button>
          <button 
            className={`layout-btn ${layoutMode === 'speaker' ? 'active' : ''}`}
            onClick={() => setLayoutMode('speaker')}
            title="Speaker View"
          >
            <LayoutList size={16} />
          </button>
        </div>
      </main>

      {/* Footer Controls */}
      <footer className="controls-bar visible">
        <div className="controls-left">
          <div className="control-group">
            <button 
              className={`control-btn ${!micOn ? 'off' : ''}`}
              onClick={() => setMicOn(!micOn)}
              title={micOn ? 'Mute' : 'Unmute'}
            >
              {micOn ? <Mic size={18} /> : <MicOff size={18} />}
            </button>
            <button 
              className={`control-btn ${!cameraOn ? 'off' : ''}`}
              onClick={() => setCameraOn(!cameraOn)}
              title={cameraOn ? 'Turn off camera' : 'Turn on camera'}
            >
              {cameraOn ? <Video size={18} /> : <VideoOff size={18} />}
            </button>
            <button 
              className="control-btn"
              title="Share screen"
            >
              <ScreenShare size={18} />
            </button>
          </div>
        </div>

        <div className="controls-center">
          <div className="control-group">
            <button 
              className={`control-btn ${activeSidebar === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveSidebar('chat')}
              title="Chat"
            >
              <MessageCircle size={18} />
            </button>
            <button 
              className={`control-btn ${activeSidebar === 'participants' ? 'active' : ''}`}
              onClick={() => setActiveSidebar('participants')}
              title="Participants"
            >
              <Users size={18} />
            </button>
            
            {role === 'teacher' && (
              <>
                <button 
                  className={`control-btn ${activeSidebar === 'breakout' ? 'active' : ''}`}
                  onClick={() => setActiveSidebar('breakout')}
                  title="Breakout Rooms"
                >
                  <Grid size={18} />
                </button>
                <button 
                  className={`control-btn ${activeSidebar === 'whiteboard' ? 'active' : ''}`}
                  onClick={() => setActiveSidebar('whiteboard')}
                  title="Whiteboard"
                >
                  <PenTool size={18} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="controls-right">
          <button 
            className="leave-btn"
            onClick={() => setShowLeaveOptions(true)}
          >
            <LogOut size={16} />
            Leave
          </button>
        </div>
      </footer>
    </div>
  );
};

export default MeetingRoom;