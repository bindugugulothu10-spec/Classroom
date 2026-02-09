// src/components/BreakoutRoom.js
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import io from 'socket.io-client';
import {
  Mic, MicOff, Video, VideoOff, Monitor, MessageSquare,
  Users, Phone, X, Send, MoreVertical, LogOut
} from 'lucide-react';
import './MeetingRoom.css';

const BreakoutRoom = () => {
  const { breakoutId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  
  const { mainMeetingId, roomName, userName, userId, role } = location.state || {};
  
  // States
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [roomInfo, setRoomInfo] = useState({ name: roomName });
  
  // Refs
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const chatEndRef = useRef(null);
  const mediaStreamRef = useRef(null);

  // Initialize media
  useEffect(() => {
    const initMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: cameraOn,
          audio: micOn
        });
        
        mediaStreamRef.current = stream;
        
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.muted = true;
        }
      } catch (error) {
        console.log('Media access denied or not available');
      }
    };

    initMedia();

    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraOn, micOn]);

  // Initialize socket
  useEffect(() => {
    if (!breakoutId || !userId) return;

    const socket = io('http://localhost:5000', {
      transports: ['websocket'],
      reconnection: true
    });

    socketRef.current = socket;

    // Join breakout room
    socket.emit('join-breakout-room', {
      breakoutRoomId: breakoutId,
      userId,
      userName
    });

    // Socket listeners
    socket.on('breakout-room-joined', (room) => {
      console.log('Joined breakout room:', room);
      setRoomInfo(room);
      setParticipants(room.participants || []);
      
      setMessages(prev => [...prev, {
        id: 'welcome',
        type: 'system',
        text: `Welcome to breakout room "${room.name}"`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    socket.on('user-joined-breakout', (user) => {
      setParticipants(prev => [...prev, user]);
      
      setMessages(prev => [...prev, {
        id: `join-${Date.now()}`,
        type: 'system',
        text: `${user.userName} joined the breakout room`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    socket.on('user-left-breakout', (userId) => {
      setParticipants(prev => prev.filter(p => p.userId !== userId));
      
      setMessages(prev => [...prev, {
        id: `leave-${Date.now()}`,
        type: 'system',
        text: 'A participant left the breakout room',
        timestamp: new Date().toLocaleTimeString()
      }]);
    });

    // Cleanup
    return () => {
      if (socketRef.current) {
        socketRef.current.emit('leave-breakout-room', { breakoutRoomId: breakoutId, userId });
        socketRef.current.disconnect();
      }
    };
  }, [breakoutId, userId, userName]);

  // Control functions
  const toggleMic = () => {
    if (mediaStreamRef.current) {
      const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setMicOn(audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (mediaStreamRef.current) {
      const videoTrack = mediaStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setCameraOn(videoTrack.enabled);
      }
    }
  };

  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;

    const message = {
      id: Date.now().toString(),
      userId,
      userName,
      text: chatMessage,
      timestamp: new Date().toLocaleTimeString(),
      type: 'user'
    };

    // For breakout rooms, we'll implement a simpler chat
    setMessages(prev => [...prev, message]);
    setChatMessage('');
  };

  const leaveBreakoutRoom = () => {
    if (socketRef.current) {
      socketRef.current.emit('leave-breakout-room', { breakoutRoomId: breakoutId, userId });
    }
    navigate(`/meeting/${mainMeetingId}`);
  };

  const leaveEntireMeeting = () => {
    navigate('/student/dashboard');
  };

  // Auto scroll chat to bottom
  useEffect(() => {
    if (chatEndRef.current && showChat) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, showChat]);

  return (
    <div className="meeting-room">
      <header className="meeting-header">
        <div className="header-left">
          <div className="meeting-info">
            <h2>Breakout Room: {roomInfo.name}</h2>
            <div className="meeting-details">
              <span className="user-name">{userName}</span>
            </div>
          </div>
        </div>

        <div className="header-center">
          <div className="participant-count">
            <Users size={16} />
            <span>{participants.length}</span>
          </div>
        </div>

        <div className="header-right">
          <button className="icon-btn" onClick={() => navigate(`/meeting/${mainMeetingId}`)} title="Back to main meeting">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main className="meeting-main">
        <div className="video-grid">
          <div className="video-tile local-video">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="video-element"
            />
            <div className="video-label">
              <span className="user-label">{userName} (You)</span>
              <div className="media-status">
                {!micOn && <MicOff size={12} />}
                {!cameraOn && <VideoOff size={12} />}
              </div>
            </div>
          </div>

          {participants.map((participant) => (
            <div key={participant.userId} className="video-tile">
              <div className="video-placeholder">
                <div className="avatar">{participant.userName?.charAt(0) || 'U'}</div>
              </div>
              <div className="video-label">
                <span className="user-label">{participant.userName}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="side-panels" style={{
          transform: showParticipants || showChat ? 'translateX(0)' : 'translateX(100%)'
        }}>
          {showParticipants && (
            <div className="participants-panel">
              <div className="panel-header">
                <h3>Participants ({participants.length})</h3>
                <button className="close-btn" onClick={() => setShowParticipants(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="participants-list">
                <div className="participant-item you">
                  <div className="participant-avatar">{userName.charAt(0)}</div>
                  <div className="participant-info">
                    <span className="participant-name">{userName} (You)</span>
                  </div>
                  <div className="participant-controls">
                    {micOn ? <Mic size={14} /> : <MicOff size={14} />}
                    {cameraOn ? <Video size={14} /> : <VideoOff size={14} />}
                  </div>
                </div>
                
                {participants.map(participant => (
                  <div key={participant.userId} className="participant-item">
                    <div className="participant-avatar">{participant.userName?.charAt(0) || 'U'}</div>
                    <div className="participant-info">
                      <span className="participant-name">{participant.userName}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showChat && (
            <div className="chat-panel">
              <div className="panel-header">
                <h3>Breakout Chat</h3>
                <button className="close-btn" onClick={() => setShowChat(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="chat-messages">
                {messages.map((message) => (
                  <div 
                    key={message.id} 
                    className={`chat-message ${message.userId === userId ? 'sent' : ''} ${message.type === 'system' ? 'system' : ''}`}
                  >
                    {message.type === 'user' && message.userId !== userId && (
                      <div className="message-sender">{message.userName}</div>
                    )}
                    <div className="message-content">{message.text}</div>
                    <div className="message-time">{message.timestamp}</div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={sendChatMessage} className="chat-input">
                <input
                  type="text"
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  placeholder="Send a message in breakout room"
                  autoComplete="off"
                />
                <button type="submit" className="send-btn">
                  <Send size={18} />
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <footer className="controls-bar">
        <div className="controls-center">
          <button 
            className={`control-btn ${!micOn ? 'off' : ''}`} 
            onClick={toggleMic}
            title={micOn ? 'Mute' : 'Unmute'}
          >
            {micOn ? <Mic size={20} /> : <MicOff size={20} />}
          </button>
          
          <button 
            className={`control-btn ${!cameraOn ? 'off' : ''}`} 
            onClick={toggleCamera}
            title={cameraOn ? 'Turn off camera' : 'Turn on camera'}
          >
            {cameraOn ? <Video size={20} /> : <VideoOff size={20} />}
          </button>
          
          <button 
            className={`control-btn ${showParticipants ? 'active' : ''}`} 
            onClick={() => setShowParticipants(!showParticipants)}
            title="Participants"
          >
            <Users size={20} />
          </button>
          
          <button 
            className={`control-btn ${showChat ? 'active' : ''}`} 
            onClick={() => setShowChat(!showChat)}
            title="Chat"
          >
            <MessageSquare size={20} />
          </button>
          
          <button className="control-btn more-btn" title="More options">
            <MoreVertical size={20} />
          </button>
        </div>

        <div className="controls-right">
          <button 
            className="leave-btn" 
            onClick={leaveBreakoutRoom}
            title="Leave breakout room"
          >
            <Phone size={18} />
            Leave Breakout
          </button>
        </div>
      </footer>
    </div>
  );
};

export default BreakoutRoom;