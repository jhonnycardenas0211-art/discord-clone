const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

// Initialize Socket.io with CORS
const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for Vercel deploy later
    methods: ["GET", "POST"]
  }
});

let messages = [
  { id: 1, author: 'System', avatar: '#5865F2', timestamp: 'Hoy a las 10:00', text: '¡Bienvenido al servidor de Discord Clone!' }
];

// Mock database
let users = [];

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Send previous messages to the new user
  socket.emit('initial_messages', messages);

  // Handle new messages
  socket.on('send_message', (msg) => {
    messages.push(msg);
    // Broadcast to all clients
    io.emit('receive_message', msg);
  });

  // WebRTC Signaling
  socket.on('call_user', (data) => {
    socket.broadcast.emit('incoming_call', data);
  });

  socket.on('answer_call', (data) => {
    socket.broadcast.emit('call_answered', data);
  });

  socket.on('end_call', () => {
    socket.broadcast.emit('call_ended');
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

app.get('/', (req, res) => {
  res.send('Discord Clone Backend is running!');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
