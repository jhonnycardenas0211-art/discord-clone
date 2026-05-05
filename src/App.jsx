import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import './App.css';

// URL del backend: cámbiala cuando despliegues el backend a producción (ej. Render o Railway)
const BACKEND_URL = process.env.NODE_ENV === 'production' ? 'https://tu-backend.onrender.com' : 'http://localhost:3000';
const socket = io(BACKEND_URL);

const MOCK_USERS = [
  { id: 101, name: 'GamerX', tag: '#1111', avatar: '#e91e63' },
  { id: 102, name: 'CodeNinja', tag: '#2222', avatar: '#9c27b0' },
  { id: 103, name: 'PixelArt', tag: '#3333', avatar: '#3f51b5' },
  { id: 104, name: 'LofiBeats', tag: '#4444', avatar: '#00bcd4' },
];

function App() {
  const [view, setView] = useState('server'); // 'server' or 'dms'
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [friends, setFriends] = useState([{ id: 101, name: 'GamerX', tag: '#1111', avatar: '#e91e63' }]);
  const [searchQuery, setSearchQuery] = useState('');
  const [callActive, setCallActive] = useState(false);
  const [incomingCall, setIncomingCall] = useState(false);
  
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    // Socket.io connection logic
    socket.on('initial_messages', (initialMessages) => {
      setMessages(initialMessages);
    });

    socket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on('incoming_call', () => {
      setIncomingCall(true);
    });

    socket.on('call_answered', () => {
      setCallActive(true);
    });

    socket.on('call_ended', () => {
      setCallActive(false);
      setIncomingCall(false);
    });

    return () => {
      socket.off('initial_messages');
      socket.off('receive_message');
      socket.off('incoming_call');
      socket.off('call_answered');
      socket.off('call_ended');
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, view, searchQuery]);

  const handleSendMessage = (e) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      const newMessage = {
        id: Date.now(),
        author: 'Usuario',
        avatar: '#f1c40f',
        timestamp: 'Hoy a las ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        text: inputValue.trim()
      };
      // Send to backend via Socket.io
      socket.emit('send_message', newMessage);
      setInputValue('');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const isVideo = file.type.startsWith('video/');
      const newMessage = {
        id: Date.now(),
        author: 'Usuario',
        avatar: '#f1c40f',
        timestamp: 'Hoy a las ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        text: '',
        mediaUrl: event.target.result,
        mediaType: isVideo ? 'video' : 'image'
      };
      socket.emit('send_message', newMessage);
    };
    reader.readAsDataURL(file);
    e.target.value = null; // reset input
  };

  const handleAddFriend = (user) => {
    if (!friends.find(f => f.id === user.id)) {
      setFriends([...friends, user]);
    }
    setSearchQuery('');
  };

  const startCall = () => {
    if (!callActive) {
      socket.emit('call_user', { from: 'Usuario' });
      setCallActive(true);
    } else {
      socket.emit('end_call');
      setCallActive(false);
    }
  };

  const answerCall = () => {
    socket.emit('answer_call', { answerer: 'Usuario' });
    setIncomingCall(false);
    setCallActive(true);
  };

  const filteredUsers = MOCK_USERS.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
    !friends.find(f => f.id === u.id)
  );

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
              <div className="channel-item active">
                <span className="channel-icon">#</span> general
              </div>
              <div className="channel-category" style={{marginTop: '16px'}}>Canales de Voz</div>
              <div className="channel-item">
                <span className="channel-icon">🔊</span> Sala de Reuniones
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="server-header header-shadow">
              Amigos
            </div>
            <div className="channels-list">
              <div className="channel-category">Mensajes Directos</div>
              {friends.map(f => (
                <div className="channel-item" key={f.id}>
                   <div className="user-avatar" style={{backgroundColor: f.avatar, width: '24px', height: '24px', marginRight: '8px'}}></div>
                   {f.name}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="user-controls">
          <div className="user-info">
            <div className="user-avatar" style={{backgroundColor: '#f1c40f'}}>
              <div className="user-status"></div>
            </div>
            <div className="user-name-tag">
              <span className="user-name">Usuario</span>
              <span className="user-id">#1234</span>
            </div>
          </div>
          <div style={{ color: '#b9bbbe', display: 'flex', gap: '8px', padding: '0 4px', fontSize: '18px', cursor: 'pointer' }}>
            <span>🎤</span>
            <span>🎧</span>
            <span>⚙️</span>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="chat-area">
        {view === 'dms' && (
           <div className="chat-header header-shadow" style={{ justifyContent: 'space-between' }}>
             <div style={{ display: 'flex', alignItems: 'center' }}>
               <span className="channel-icon" style={{ color: '#80848e' }}>@</span>
               Buscar Amigos
             </div>
             <div className="search-bar">
               <input 
                 type="text" 
                 placeholder="Buscar usuario..." 
                 value={searchQuery}
                 onChange={e => setSearchQuery(e.target.value)}
                 className="friend-search-input"
               />
             </div>
           </div>
        )}

        {view === 'server' && (
          <div className="chat-header header-shadow" style={{ justifyContent: 'space-between' }}>
            <div>
              <span className="channel-icon" style={{ color: '#80848e' }}>#</span>
              general
            </div>
            <div className="chat-actions">
               <button className="call-btn" onClick={startCall} style={{ backgroundColor: callActive ? '#da373c' : 'var(--accent-green)' }}>
                 {callActive ? '📞 Colgar' : '📞 Llamar'}
               </button>
            </div>
          </div>
        )}
        
        {view === 'dms' && searchQuery ? (
          <div className="search-results" style={{ padding: '20px', flex: 1, overflowY: 'auto' }}>
             <h3 style={{ color: 'var(--text-header)', marginBottom: '16px' }}>Resultados de la búsqueda</h3>
             {filteredUsers.length > 0 ? filteredUsers.map(u => (
               <div key={u.id} className="search-user-card">
                 <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                   <div className="user-avatar" style={{backgroundColor: u.avatar}}></div>
                   <div>
                     <div style={{ color: 'var(--text-header)', fontWeight: 500 }}>{u.name}</div>
                     <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{u.tag}</div>
                   </div>
                 </div>
                 <button className="add-friend-btn" onClick={() => handleAddFriend(u)}>
                   Añadir
                 </button>
               </div>
             )) : (
               <div style={{ color: 'var(--text-muted)' }}>No se encontraron usuarios con ese nombre.</div>
             )}
          </div>
        ) : (
          <>
            {incomingCall && !callActive && (
              <div className="active-call-banner" style={{ backgroundColor: '#f1c40f', color: '#000', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
                <span>¡Alguien te está llamando!</span>
                <button onClick={answerCall} style={{ padding: '4px 12px', background: 'var(--accent-green)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Contestar</button>
                <button onClick={() => { setIncomingCall(false); socket.emit('end_call'); }} style={{ padding: '4px 12px', background: '#da373c', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Rechazar</button>
              </div>
            )}
            {callActive && (
              <div className="active-call-banner">
                Llamada de voz en curso... (conectado vía Socket.io)
              </div>
            )}
            <div className="chat-messages">
              {messages.map((msg, index) => (
                <div className="message" key={msg.id || index}>
                  <div className="message-avatar" style={{ backgroundColor: msg.avatar || '#5865F2' }}></div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-author">{msg.author}</span>
                      <span className="message-timestamp">{msg.timestamp}</span>
                    </div>
                    <div className="message-text">
                      {msg.text}
                      {msg.mediaUrl && (
                        <div className="message-media" style={{ marginTop: '8px' }}>
                          {msg.mediaType === 'image' ? (
                            <img src={msg.mediaUrl} alt="uploaded" style={{ maxWidth: '400px', borderRadius: '8px' }} />
                          ) : (
                            <video src={msg.mediaUrl} controls style={{ maxWidth: '400px', borderRadius: '8px' }} />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            
            <div className="chat-input-wrapper">
              <div className="chat-input">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  style={{ display: 'none' }} 
                  onChange={handleFileUpload}
                  accept="image/*,video/*"
                />
                <span 
                  style={{color: '#b9bbbe', marginRight: '16px', fontSize: '20px', cursor: 'pointer'}}
                  onClick={() => fileInputRef.current?.click()}
                  title="Enviar multimedia"
                >
                  +
                </span>
                <input 
                  type="text" 
                  placeholder={view === 'server' ? "Enviar mensaje a #general" : "Enviar mensaje directo"} 
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleSendMessage}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Members Sidebar */}
      {view === 'server' && (
        <div className="members-sidebar hidden-on-mobile">
          <div className="member-category">En línea — 3</div>
          <div className="member-item">
            <div className="member-avatar" style={{backgroundColor: '#23a559'}}>
              <div className="user-status"></div>
            </div>
            <span className="member-name" style={{color: '#23a559'}}>DevLead</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
