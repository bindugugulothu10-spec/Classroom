// server.js - Complete with all meeting features
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const { Server } = require('socket.io');

dotenv.config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors({
  origin: ["http://localhost:3000"],
  credentials: true
}));
app.use(express.json());

// Routes
const teacherRoutes = require('./routes/teacherRoutes');
const studentRoutes = require('./routes/studentRoutes');
app.use('/api/teachers', teacherRoutes);
app.use('/api/students', studentRoutes);

app.get('/', (req, res) => {
  res.send('Virtual Classroom Server Running');
});

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Store active meetings and data
const meetings = new Map();
const breakoutRooms = new Map();
const attendanceRecords = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join meeting
  socket.on('join-meeting', (data) => {
    const { meetingId, userId, userName, role } = data;
    
    // Join room
    socket.join(meetingId);
    socket.data = { meetingId, userId, userName, role };
    
    // Initialize meeting if not exists
    if (!meetings.has(meetingId)) {
      meetings.set(meetingId, {
        id: meetingId,
        participants: [],
        breakoutRooms: [],
        isRecording: false,
        whiteboardData: null,
        recordingStartTime: null,
        meetingStartTime: new Date(),
        createdBy: role === 'teacher' ? userId : null,
        createdAt: new Date()
      });
    }
    
    const meeting = meetings.get(meetingId);
    
    // Check if user already exists
    const existingParticipantIndex = meeting.participants.findIndex(p => p.userId === userId);
    
    if (existingParticipantIndex !== -1) {
      // Update existing participant
      meeting.participants[existingParticipantIndex].socketId = socket.id;
      meeting.participants[existingParticipantIndex].joinedAt = new Date();
      meeting.participants[existingParticipantIndex].leftAt = null;
      meeting.participants[existingParticipantIndex].handRaised = false;
      meeting.participants[existingParticipantIndex].isSharing = false;
    } else {
      // Add new participant
      meeting.participants.push({
        socketId: socket.id,
        userId,
        userName,
        role,
        joinedAt: new Date(),
        leftAt: null,
        micOn: true,
        cameraOn: true,
        isSharing: false,
        handRaised: false,
        inBreakoutRoom: null
      });
    }
    
    // Initialize attendance record if not exists
    if (!attendanceRecords.has(meetingId)) {
      attendanceRecords.set(meetingId, []);
    }
    
    // Check if attendance record exists
    const attendance = attendanceRecords.get(meetingId);
    const existingRecord = attendance.find(r => r.userId === userId && !r.leaveTime);
    
    if (!existingRecord) {
      attendance.push({
        userId,
        userName,
        role,
        joinTime: new Date(),
        leaveTime: null,
        duration: 0
      });
    } else {
      // Update join time if reconnecting
      existingRecord.joinTime = new Date();
      existingRecord.leaveTime = null;
    }
    
    // Get breakout rooms for this meeting
    const meetingBreakoutRooms = Array.from(breakoutRooms.values())
      .filter(room => room.meetingId === meetingId);
    
    // Send meeting data to new user
    socket.emit('meeting-joined', {
      meetingId,
      participants: meeting.participants.filter(p => p.userId !== userId),
      breakoutRooms: meetingBreakoutRooms,
      isRecording: meeting.isRecording,
      whiteboardData: meeting.whiteboardData
    });
    
    // Notify others
    socket.to(meetingId).emit('user-joined', {
      userId,
      userName,
      role,
      socketId: socket.id
    });
    
    console.log(`${userName} joined meeting ${meetingId}`);
  });

  // Chat message
  socket.on('chat-message', (data) => {
    const { meetingId, message } = data;
    
    const chatMessage = {
      id: Date.now().toString(),
      userId: socket.data.userId,
      userName: socket.data.userName,
      text: message.text,
      timestamp: new Date().toLocaleTimeString(),
      type: 'user'
    };
    
    io.to(meetingId).emit('chat-message', chatMessage);
  });

  // Raise hand
  socket.on('raise-hand', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting) {
      const participant = meeting.participants.find(p => p.userId === socket.data.userId);
      if (participant) {
        participant.handRaised = true;
        
        // Auto reset after 30 seconds
        setTimeout(() => {
          if (meetings.has(meetingId)) {
            const updatedMeeting = meetings.get(meetingId);
            const updatedParticipant = updatedMeeting.participants.find(p => p.userId === socket.data.userId);
            if (updatedParticipant) {
              updatedParticipant.handRaised = false;
            }
          }
        }, 30000);
      }
    }
    
    socket.to(meetingId).emit('raise-hand', {
      userId: socket.data.userId,
      userName: socket.data.userName
    });
    
    // Add system message
    io.to(meetingId).emit('chat-message', {
      id: Date.now().toString(),
      type: 'system',
      text: `${socket.data.userName} raised their hand`,
      timestamp: new Date().toLocaleTimeString()
    });
  });

  // Lower hand
  socket.on('lower-hand', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting) {
      const participant = meeting.participants.find(p => p.userId === socket.data.userId);
      if (participant) {
        participant.handRaised = false;
      }
    }
  });

  // Mute all (teacher only)
  socket.on('mute-all', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting && socket.data.role === 'teacher') {
      meeting.participants.forEach(p => {
        if (p.role === 'student') {
          p.micOn = false;
        }
      });
      
      io.to(meetingId).emit('all-muted', { 
        mutedBy: socket.data.userName 
      });
      
      // Add system message
      io.to(meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `${socket.data.userName} muted all students`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  });

  // Screen sharing
  socket.on('start-screen-share', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting) {
      // Stop any existing screen share
      meeting.participants.forEach(p => {
        p.isSharing = false;
      });
      
      // Start new screen share
      const participant = meeting.participants.find(p => p.userId === socket.data.userId);
      if (participant) {
        participant.isSharing = true;
      }
      
      io.to(meetingId).emit('screen-sharing-started', { 
        userId: socket.data.userId,
        userName: socket.data.userName
      });
    }
  });

  socket.on('stop-screen-share', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting) {
      const participant = meeting.participants.find(p => p.userId === socket.data.userId);
      if (participant) {
        participant.isSharing = false;
      }
      
      io.to(meetingId).emit('screen-sharing-stopped', { 
        userId: socket.data.userId 
      });
    }
  });

  // Recording
  socket.on('start-recording', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting && socket.data.role === 'teacher') {
      meeting.isRecording = true;
      meeting.recordingStartTime = new Date();
      
      io.to(meetingId).emit('recording-started', {
        startedBy: socket.data.userName,
        startTime: meeting.recordingStartTime
      });
      
      // Add system message
      io.to(meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `Recording started by ${socket.data.userName}`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  });

  socket.on('stop-recording', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting && socket.data.role === 'teacher') {
      meeting.isRecording = false;
      const recordingEndTime = new Date();
      const duration = meeting.recordingStartTime ? 
        (recordingEndTime - meeting.recordingStartTime) / 1000 : 0;
      
      io.to(meetingId).emit('recording-stopped', {
        stoppedBy: socket.data.userName,
        duration: duration
      });
      
      // Add system message
      io.to(meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `Recording stopped by ${socket.data.userName}. Duration: ${Math.floor(duration)} seconds`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  });

  // Whiteboard
  socket.on('whiteboard-draw', (data) => {
    const { meetingId, drawingData } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting) {
      meeting.whiteboardData = drawingData;
      socket.to(meetingId).emit('whiteboard-updated', drawingData);
    }
  });

  socket.on('whiteboard-clear', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting && socket.data.role === 'teacher') {
      meeting.whiteboardData = null;
      io.to(meetingId).emit('whiteboard-cleared');
    }
  });

  // Breakout rooms
  socket.on('create-breakout-room', (data) => {
    const { meetingId, roomName } = data;
    
    if (socket.data.role === 'teacher') {
      const breakoutRoomId = `breakout_${Date.now()}`;
      
      const breakoutRoom = {
        id: breakoutRoomId,
        meetingId,
        name: roomName,
        participants: [],
        createdBy: socket.data.userId,
        createdByName: socket.data.userName,
        createdAt: new Date()
      };
      
      breakoutRooms.set(breakoutRoomId, breakoutRoom);
      
      const meeting = meetings.get(meetingId);
      if (meeting) {
        if (!meeting.breakoutRooms.includes(breakoutRoomId)) {
          meeting.breakoutRooms.push(breakoutRoomId);
        }
      }
      
      io.to(meetingId).emit('breakout-room-created', breakoutRoom);
      
      // Add system message
      io.to(meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `${socket.data.userName} created breakout room: "${roomName}"`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  });

  socket.on('join-breakout-room', (data) => {
    const { breakoutRoomId } = data;
    const room = breakoutRooms.get(breakoutRoomId);
    
    if (room) {
      socket.join(breakoutRoomId);
      
      // Add to room participants if not already
      if (!room.participants.some(p => p.userId === socket.data.userId)) {
        room.participants.push({ 
          userId: socket.data.userId, 
          userName: socket.data.userName 
        });
      }
      
      // Update user's breakout room status
      const meeting = meetings.get(room.meetingId);
      if (meeting) {
        const participant = meeting.participants.find(p => p.userId === socket.data.userId);
        if (participant) {
          participant.inBreakoutRoom = breakoutRoomId;
        }
      }
      
      socket.emit('breakout-room-joined', room);
      socket.to(breakoutRoomId).emit('user-joined-breakout', { 
        userId: socket.data.userId, 
        userName: socket.data.userName 
      });
      
      // Update main meeting
      socket.to(room.meetingId).emit('breakout-room-updated', room);
      
      // Add system message
      io.to(room.meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `${socket.data.userName} joined breakout room: "${room.name}"`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  });

  socket.on('leave-breakout-room', (data) => {
    const { breakoutRoomId } = data;
    const room = breakoutRooms.get(breakoutRoomId);
    
    if (room) {
      room.participants = room.participants.filter(p => p.userId !== socket.data.userId);
      socket.leave(breakoutRoomId);
      
      // Update user's breakout room status
      const meeting = meetings.get(room.meetingId);
      if (meeting) {
        const participant = meeting.participants.find(p => p.userId === socket.data.userId);
        if (participant) {
          participant.inBreakoutRoom = null;
        }
      }
      
      socket.to(breakoutRoomId).emit('user-left-breakout', socket.data.userId);
      
      // Update main meeting
      socket.to(room.meetingId).emit('breakout-room-updated', room);
      
      // Add system message
      io.to(room.meetingId).emit('chat-message', {
        id: Date.now().toString(),
        type: 'system',
        text: `${socket.data.userName} left breakout room: "${room.name}"`,
        timestamp: new Date().toLocaleTimeString()
      });
      
      // Clean up empty breakout rooms
      if (room.participants.length === 0) {
        breakoutRooms.delete(breakoutRoomId);
        
        const meeting = meetings.get(room.meetingId);
        if (meeting) {
          meeting.breakoutRooms = meeting.breakoutRooms.filter(id => id !== breakoutRoomId);
        }
      }
    }
  });

  socket.on('assign-to-breakout', (data) => {
    const { meetingId, breakoutRoomId, userIds } = data;
    const room = breakoutRooms.get(breakoutRoomId);
    const meeting = meetings.get(meetingId);
    
    if (room && meeting && socket.data.role === 'teacher') {
      // Notify assigned users
      userIds.forEach(userId => {
        const participant = meeting.participants.find(p => p.userId === userId);
        if (participant) {
          io.to(participant.socketId).emit('assigned-to-breakout', {
            roomId: breakoutRoomId,
            roomName: room.name,
            assignedBy: socket.data.userName
          });
        }
      });
    }
  });

  // Get attendance
  socket.on('get-attendance', (data) => {
    const { meetingId } = data;
    const meeting = meetings.get(meetingId);
    
    if (meeting && socket.data.role === 'teacher') {
      const attendance = attendanceRecords.get(meetingId) || [];
      socket.emit('attendance-data', attendance);
    }
  });

  // Leave meeting
  socket.on('leave-meeting', (data) => {
    const { meetingId, userId } = data;
    
    const meeting = meetings.get(meetingId);
    if (meeting) {
      const participantIndex = meeting.participants.findIndex(p => p.userId === userId);
      if (participantIndex !== -1) {
        meeting.participants[participantIndex].leftAt = new Date();
        
        // Update attendance record
        const attendance = attendanceRecords.get(meetingId);
        if (attendance) {
          const record = attendance.find(r => r.userId === userId && !r.leaveTime);
          if (record) {
            record.leaveTime = new Date();
            record.duration = (record.leaveTime - record.joinTime) / 1000;
          }
        }
        
        // Leave breakout room if in one
        const participant = meeting.participants[participantIndex];
        if (participant.inBreakoutRoom) {
          const room = breakoutRooms.get(participant.inBreakoutRoom);
          if (room) {
            room.participants = room.participants.filter(p => p.userId !== userId);
            socket.to(participant.inBreakoutRoom).emit('user-left-breakout', userId);
          }
        }
        
        socket.to(meetingId).emit('user-left', userId);
        meeting.participants.splice(participantIndex, 1);
        
        // Clean up empty meetings
        if (meeting.participants.length === 0) {
          meetings.delete(meetingId);
          attendanceRecords.delete(meetingId);
          
          // Clean up associated breakout rooms
          breakoutRooms.forEach((room, roomId) => {
            if (room.meetingId === meetingId) {
              breakoutRooms.delete(roomId);
            }
          });
        }
      }
    }
    
    socket.leave(meetingId);
    console.log(`User ${userId} left meeting ${meetingId}`);
  });

  // Disconnect
  socket.on('disconnect', () => {
    const { meetingId, userId } = socket.data;
    
    if (meetingId && userId) {
      const meeting = meetings.get(meetingId);
      if (meeting) {
        const participantIndex = meeting.participants.findIndex(p => p.userId === userId);
        if (participantIndex !== -1) {
          meeting.participants[participantIndex].leftAt = new Date();
          
          // Update attendance
          const attendance = attendanceRecords.get(meetingId);
          if (attendance) {
            const record = attendance.find(r => r.userId === userId && !r.leaveTime);
            if (record) {
              record.leaveTime = new Date();
              record.duration = (record.leaveTime - record.joinTime) / 1000;
            }
          }
          
          // Leave breakout room if in one
          const participant = meeting.participants[participantIndex];
          if (participant.inBreakoutRoom) {
            const room = breakoutRooms.get(participant.inBreakoutRoom);
            if (room) {
              room.participants = room.participants.filter(p => p.userId !== userId);
              socket.to(participant.inBreakoutRoom).emit('user-left-breakout', userId);
            }
          }
          
          socket.to(meetingId).emit('user-left', userId);
          meeting.participants.splice(participantIndex, 1);
          
          // Clean up empty meetings
          if (meeting.participants.length === 0) {
            meetings.delete(meetingId);
            attendanceRecords.delete(meetingId);
            
            // Clean up associated breakout rooms
            breakoutRooms.forEach((room, roomId) => {
              if (room.meetingId === meetingId) {
                breakoutRooms.delete(roomId);
              }
            });
          }
        }
      }
    }
    
    console.log('User disconnected:', socket.id);
  });
});

// API endpoints for attendance and breakout rooms
app.get('/api/meeting/:meetingId/attendance', (req, res) => {
  const { meetingId } = req.params;
  const attendance = attendanceRecords.get(meetingId) || [];
  res.json(attendance);
});

app.get('/api/meeting/:meetingId/breakout-rooms', (req, res) => {
  const { meetingId } = req.params;
  const meeting = meetings.get(meetingId);
  
  if (meeting) {
    const rooms = meeting.breakoutRooms.map(roomId => breakoutRooms.get(roomId)).filter(Boolean);
    res.json(rooms);
  } else {
    res.json([]);
  }
});

// Database connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/virtual-classroom')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// Start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});