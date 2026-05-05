import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import './App.css';

const BACKEND_URL = 'https://backend-discord-ltvv.onrender.com';
const socket = io(BACKEND_URL);

function App() {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  
  const [view, setView] = useState('server'); 
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [friends, setFriends] = useState([]);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  
  // Estados de Voz (WebRTC)
  const [inVoiceChannel, setInVoiceChannel] = useState(false);
  const localStream = useRef(null);
  const peerConnections = useRef({});
  const remoteAudiosRef = useRef({});

  const messagesEndRef = useRef(null);

  useEffect(() => {
    socket.on('initial_messages', (msgs) => setMessages(msgs));
    socket.on('receive_message', (msg) => setMessages((prev) => [...prev, msg]));
    
    // Señalización WebRTC
    socket.on('user_joined_voice', async (userId) => {
      if (inVoiceChannel) await createPeerConnection(userId, true);
    });

    socket.on('webrtc_signal', async ({ from, signal }) => {
      if (!peerConnections.current[from]) await createPeerConnection(from, false);
      await peerConnections.current[from].setRemoteDescription(new RTCSessionDescription(signal));
      if (signal.type === 'offer') {
        const answer = await peerConnections.current[from].createAnswer();
        await peerConnections.current[from].setLocalDescription(answer);
        socket.emit('webrtc_signal', { to: from, signal: answer });
      }
    });

    return () => {
      socket.off('initial_messages');
      socket.off('receive_message');
      socket.off('user_joined_voice');
      socket.off('webrtc_signal');
    };
  }, [inVoiceChannel]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, view]);

  // --- Lógica de Voz (WebRTC) ---

  const joinVoiceChannel = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStream.current = stream;
      setInVoiceChannel(true);
      socket.emit('join_voice_channel', { userId: user.id });
    } catch (err) { alert("No se pudo acceder al micrófono"); }
  };

  const createPeerConnection = async (userId, isOffer) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    peerConnections.current[userId] = pc;

    localStream.current.getTracks().forEach(track => pc.addTrack(track, localStream.current));

    pc.onicecandidate = (event) => {
      if (event.candidate) socket.emit('webrtc_signal', { to: userId, signal: event.candidate });
    };

    pc.ontrack = (event) => {
      const audio = new Audio();
      audio.srcObject = event.streams[0];
      audio.play();
      remoteAudiosRef.current[userId] = audio;
    };

    if (isOffer) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc_signal', { to: userId, signal: offer });
    }
  };

  const leaveVoiceChannel = () => {
    localStream.current?.getTracks().forEach(track => track.stop());
    Object.values(peerConnections.current).forEach(pc => pc.close());
    peerConnections.current = {};
    setInVoiceChannel(false);
  };

  // --- Autenticación y Perfil ---

  const [isLoading, setIsLoading] = useState(false);

  const handleAuth = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(`${BACKEND_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      
      if (data.error) {
        alert("Error: " + data.error);
        return;
      }
      
      if (!isRegistering) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.reload(); // Forzar recarga para asegurar conexión limpia
      } else {
        alert("¡Cuenta creada! Ahora introduce tus datos para entrar.");
        setIsRegistering(false);
      }
    } catch (err) {
      console.error(err);
      alert("No se pudo conectar con el servidor. Verifica que tu backend en Render esté activo.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateProfile = async (newAvatar) => {
    // Simulación de actualización de perfil
    const updatedUser = { ...user, avatar: newAvatar };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setIsEditingProfile(false);
  };

  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h2>{isRegistering ? 'Crear cuenta' : '¡Bienvenido!'}</h2>
          <form onSubmit={handleAuth}>
            <div className="input-group">
              <label>USUARIO</label>
              <input type="text" required onChange={(e) => setAuthForm({...authForm, username: e.target.value})} />
            </div>
            <div className="input-group">
              <label>CONTRASEÑA</label>
              <input type="password" required onChange={(e) => setAuthForm({...authForm, password: e.target.value})} />
            </div>
            <button type="submit" className="auth-btn">{isRegistering ? 'Registrarse' : 'Entrar'}</button>
          </form>
          <p className="auth-switch" onClick={() => setIsRegistering(!isRegistering)}>
            {isRegistering ? '¿Ya tienes cuenta? Entra' : '¿No tienes cuenta? Regístrate'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Sidebar de Servidores */}
      <div className="servers-sidebar">
        <div className={`server-icon ${view === 'dms' ? 'active' : ''}`} onClick={() => setView('dms')} style={{ backgroundColor: '#5865F2', color: 'white' }}>D</div>
        <div className="server-separator"></div>
        <div className={`server-icon ${view === 'server' ? 'active' : ''}`} onClick={() => setView('server')}>S1</div>
      </div>

      {/* Sidebar de Canales */}
      <div className="channels-sidebar">
        <div className="server-header header-shadow">Proyecto Final</div>
        <div className="channels-list">
          <div className="channel-category">Canales de Texto</div>
          <div className="channel-item active"># general</div>
          <div className="channel-category" style={{marginTop: '16px'}}>Canales de Voz</div>
          <div className={`channel-item ${inVoiceChannel ? 'active' : ''}`} onClick={inVoiceChannel ? leaveVoiceChannel : joinVoiceChannel}>
            🔊 Sala de Reuniones {inVoiceChannel && <span style={{color: '#23a559', marginLeft: 'auto', fontSize: '12px'}}>Conectado</span>}
          </div>
        </div>

        {/* User Bar */}
        <div className="user-controls">
          <div className="user-info" onClick={() => setShowProfileModal(true)}>
            <div className="user-avatar" style={{backgroundColor: user.avatar}}></div>
            <div className="user-name-tag">
              <span className="user-name">{user.username}</span>
              <span className="user-id">#Online</span>
            </div>
          </div>
          <div style={{ color: '#b9bbbe', fontSize: '18px', cursor: 'pointer' }} onClick={() => { localStorage.clear(); window.location.reload(); }}>🚪</div>
        </div>
      </div>

      {/* Área de Chat */}
      <div className="chat-area">
        <div className="chat-header header-shadow"># general</div>
        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div className="message" key={msg._id || i}>
              <div className="message-avatar" style={{ backgroundColor: msg.avatar }}></div>
              <div className="message-content">
                <div className="message-header">
                  <span className="message-author">{msg.author}</span>
                  <span className="message-timestamp">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="message-text">{msg.text}</div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="chat-input-wrapper">
          <div className="chat-input">
            <input type="text" placeholder="Escribir mensaje..." value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && inputValue.trim() && (socket.emit('send_message', { author: user.username, avatar: user.avatar, text: inputValue.trim() }), setInputValue(''))} />
          </div>
        </div>
      </div>

      {/* Modal de Perfil */}
      {showProfileModal && (
        <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="profile-modal" onClick={e => e.stopPropagation()}>
             <div className="profile-banner" style={{backgroundColor: user.avatar}}></div>
             <div className="profile-content">
                <div className="profile-avatar-large" style={{backgroundColor: user.avatar}}></div>
                {isEditingProfile ? (
                   <div style={{marginTop: '40px'}}>
                     <label style={{color: 'white', fontSize: '12px'}}>COLOR DE AVATAR (HEX)</label>
                     <input type="color" defaultValue={user.avatar} onChange={(e) => updateProfile(e.target.value)} style={{display: 'block', width: '100%', marginTop: '8px'}} />
                     <button className="auth-btn" style={{marginTop: '16px'}} onClick={() => setIsEditingProfile(false)}>Guardar</button>
                   </div>
                ) : (
                  <>
                    <h3>{user.username}</h3>
                    <p>Estado: {inVoiceChannel ? 'Hablando en voz' : 'Online'}</p>
                    <button className="auth-btn" style={{backgroundColor: '#4e5058'}} onClick={() => setIsEditingProfile(true)}>Editar Perfil</button>
                  </>
                )}
             </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
