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
  const [searchQuery, setSearchQuery] = useState('');
  const [callActive, setCallActive] = useState(false);
  const [incomingCall, setIncomingCall] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    socket.on('initial_messages', (msgs) => setMessages(msgs));
    socket.on('receive_message', (msg) => setMessages((prev) => [...prev, msg]));
    socket.on('incoming_call', () => setIncomingCall(true));
    socket.on('call_answered', () => setCallActive(true));
    socket.on('call_ended', () => { setCallActive(false); setIncomingCall(false); });

    return () => {
      socket.off('initial_messages');
      socket.off('receive_message');
      socket.off('incoming_call');
      socket.off('call_answered');
      socket.off('call_ended');
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, view, searchQuery]);

  // --- Funciones de Autenticación ---

  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(`${BACKEND_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      if (data.error) return alert(data.error);
      
      if (!isRegistering) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);
      } else {
        alert("¡Registro exitoso! Ahora inicia sesión.");
        setIsRegistering(false);
      }
    } catch (err) { alert("Error al conectar con el servidor"); }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.clear();
  };

  // --- Funciones de Chat y Llamadas ---

  const handleSendMessage = (e) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      const newMessage = {
        author: user.username,
        avatar: user.avatar,
        timestamp: 'Hoy a las ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        text: inputValue.trim()
      };
      socket.emit('send_message', newMessage);
      setInputValue('');
    }
  };

  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h2>{isRegistering ? 'Crear una cuenta' : '¡Hola de nuevo!'}</h2>
          <p>{isRegistering ? 'Regístrate para empezar a chatear' : '¡Nos alegra verte otra vez!'}</p>
          <form onSubmit={handleAuth}>
            <div className="input-group">
              <label>NOMBRE DE USUARIO</label>
              <input type="text" required onChange={(e) => setAuthForm({...authForm, username: e.target.value})} />
            </div>
            <div className="input-group">
              <label>CONTRASEÑA</label>
              <input type="password" required onChange={(e) => setAuthForm({...authForm, password: e.target.value})} />
            </div>
            <button type="submit" className="auth-btn">{isRegistering ? 'Continuar' : 'Iniciar sesión'}</button>
          </form>
          <p className="auth-switch">
            {isRegistering ? '¿Ya tienes una cuenta?' : '¿Necesitas una cuenta?'}
            <span onClick={() => setIsRegistering(!isRegistering)}> {isRegistering ? 'Iniciar sesión' : 'Registrarse'}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Servers Sidebar */}
      <div className="servers-sidebar">
        <div className={`server-icon ${view === 'dms' ? 'active' : ''}`} onClick={() => setView('dms')} style={{ backgroundColor: '#5865F2', color: 'white' }}>
          D
        </div>
        <div className="server-separator"></div>
        <div className={`server-icon ${view === 'server' ? 'active' : ''}`} onClick={() => setView('server')}>
          S1
        </div>
        <div className="server-icon" style={{ backgroundColor: '#23a559', color: 'white' }}>
          +
        </div>
      </div>

      {/* Channels/Friends Sidebar */}
      <div className="channels-sidebar">
        {view === 'server' ? (
          <>
            <div className="server-header header-shadow">
              Proyecto Final
              <span style={{ fontSize: '12px' }}>▼</span>
            </div>
            <div className="channels-list">
              <div className="channel-category">Canales de Texto</div>
              <div className="channel-item active"><span className="channel-icon">#</span> general</div>
              <div className="channel-category" style={{marginTop: '16px'}}>Canales de Voz</div>
              <div className="channel-item"><span className="channel-icon">🔊</span> Sala de Reuniones</div>
            </div>
          </>
        ) : (
          <>
            <div className="server-header header-shadow">Amigos</div>
            <div className="channels-list">
              <div className="channel-category">Mensajes Directos</div>
              {friends.map(f => (
                <div className="channel-item" key={f.id}>
                   <div className="user-avatar" style={{backgroundColor: f.avatar, width: '24px', height: '24px', marginRight: '8px'}}></div>
                   {f.username}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="user-controls">
          <div className="user-info" onClick={() => setShowProfileModal(true)}>
            <div className="user-avatar" style={{backgroundColor: user.avatar}}>
              <div className="user-status"></div>
            </div>
            <div className="user-name-tag">
              <span className="user-name">{user.username}</span>
              <span className="user-id">#En línea</span>
            </div>
          </div>
          <div style={{ color: '#b9bbbe', display: 'flex', gap: '8px', fontSize: '18px', cursor: 'pointer' }}>
            <span onClick={handleLogout} title="Cerrar sesión">🚪</span>
            <span>⚙️</span>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="chat-area">
        {/* Header y Chat igual que antes... pero con mensajes persistentes */}
        <div className="chat-header header-shadow">
          <span className="channel-icon">#</span> general
          <button className="call-btn" style={{marginLeft: 'auto'}} onClick={() => socket.emit('call_user', {from: user.username})}>
            {callActive ? '📞 Colgar' : '📞 Llamar'}
          </button>
        </div>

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
            <span style={{color: '#b9bbbe', marginRight: '16px', fontSize: '20px', cursor: 'pointer'}}>+</span>
            <input 
              type="text" 
              placeholder="Enviar mensaje..." 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleSendMessage}
            />
          </div>
        </div>
      </div>

      {/* Modal de Perfil (Opcional) */}
      {showProfileModal && (
        <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="profile-modal" onClick={e => e.stopPropagation()}>
             <div className="profile-banner" style={{backgroundColor: user.avatar}}></div>
             <div className="profile-content">
                <div className="profile-avatar-large" style={{backgroundColor: user.avatar}}></div>
                <h3>{user.username}</h3>
                <p>Miembro de Discord Clone</p>
                <button className="logout-btn" onClick={handleLogout}>Cerrar sesión</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
