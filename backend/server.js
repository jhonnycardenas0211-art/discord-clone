const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Message } = require('./models');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const MONGO_URI = "mongodb+srv://admin:admin123@cluster0.gglw0ub.mongodb.net/discord-clone?retryWrites=true&w=majority";
const JWT_SECRET = "mi_secreto_super_seguro_123";

mongoose.connect(MONGO_URI)
  .then(() => console.log("Conectado a MongoDB Atlas"))
  .catch(err => console.error("Error al conectar a MongoDB:", err));

// --- Rutas de Autenticación ---

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword });
    await user.save();
    res.status(201).json({ message: "Usuario creado con éxito" });
  } catch (error) {
    res.status(400).json({ error: "El usuario ya existe o hubo un error" });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }
    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET);
    res.json({ token, user: { id: user._id, username: user.username, avatar: user.avatar, status: user.status } });
  } catch (error) {
    res.status(500).json({ error: "Error en el servidor" });
  }
});

// --- Socket.io para tiempo real ---

io.on('connection', async (socket) => {
  console.log('Usuario conectado:', socket.id);

  // Cargar mensajes antiguos de la base de datos
  const oldMessages = await Message.find().sort({ timestamp: 1 }).limit(50);
  socket.emit('initial_messages', oldMessages);

  socket.on('send_message', async (msgData) => {
    const newMessage = new Message(msgData);
    await newMessage.save();
    io.emit('receive_message', newMessage);
  });

  // Señalización de Voz (WebRTC)
  socket.on('join_voice_channel', (data) => {
    socket.broadcast.emit('user_joined_voice', socket.id);
  });

  socket.on('webrtc_signal', (data) => {
    io.to(data.to).emit('webrtc_signal', { from: socket.id, signal: data.signal });
  });

  socket.on('disconnect', () => console.log('Usuario desconectado'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor corriendo en el puerto ${PORT}`));
