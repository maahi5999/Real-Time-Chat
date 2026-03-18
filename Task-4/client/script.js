// Configuration
const API_URL = 'http://localhost:5001/api';
const SOCKET_URL = 'http://localhost:5001';

// State
const state = {
  currentUser: null,
  selectedRoom: null,
  selectedUser: null,
  socket: null,
  token: localStorage.getItem('authToken') || null,
  rooms: [],
  messages: [],
  onlineUsers: [],
  typingUsers: {},
  threads: {},
  theme: localStorage.getItem('theme') || 'light',
};

// DOM Elements
const authContainer = document.getElementById('authContainer');
const chatContainer = document.getElementById('chatContainer');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const tabButtons = document.querySelectorAll('.tab-button');
const tabOptions = document.querySelectorAll('.tab-option');
const sidebarSections = document.querySelectorAll('.sidebar-section');
const roomsList = document.getElementById('roomsList');
const dmList = document.getElementById('dmList');
const messagesContainer = document.getElementById('messagesContainer');
const messageForm = document.querySelector('.message-form');
const messageInput = document.getElementById('messageInput');
const messageTextarea = document.getElementById('messageInput');
const createRoomBtn = document.getElementById('createRoomBtn');
const createRoomModal = document.getElementById('createRoomModal');
const createRoomForm = document.getElementById('createRoomForm');
const logoutBtn = document.getElementById('logoutBtn');
const searchInput = document.getElementById('searchInput');
const onlineUsers = document.getElementById('onlineUsers');
const welcomeScreen = document.getElementById('welcomeScreen');
const chatScreen = document.getElementById('chatScreen');
const themeToggle = document.getElementById('themeToggle');
const userMenuBtn = document.getElementById('userMenuBtn');
const dropdownMenu = document.querySelector('.dropdown-menu');
const viewProfileBtn = document.getElementById('viewProfileBtn');
const chatTitle = document.getElementById('chatTitle');
const chatSubtitle = document.getElementById('chatSubtitle');
const emojiBtn = document.getElementById('emojiBtn');
const fileBtn = document.getElementById('fileBtn');
const fileInput = document.getElementById('fileInput');
const infoPanelBtn = document.getElementById('infoPanelBtn');
const infoPanel = document.getElementById('infoPanel');
const typingIndicator = document.getElementById('typingIndicator');
const loadingSpinner = document.getElementById('loadingSpinner');
const userAvatar = document.getElementById('userAvatar');

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  loadTheme();
  initializeEventListeners();
  
  if (state.token) {
    showSpinner(true);
    initializeSocket();
    fetchCurrentUser().then(() => {
      showSpinner(false);
    });
  }
});

// Event Listeners
function initializeEventListeners() {
  // Auth
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.tab));
  });

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = loginForm.querySelector('input[type="email"]').value;
    const password = loginForm.querySelector('input[type="password"]').value;
    handleLogin(email, password);
  });

  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const inputs = registerForm.querySelectorAll('input');
    const username = inputs[0].value;
    const email = inputs[1].value;
    const password = inputs[2].value;
    const confirmPassword = inputs[3].value;
    handleRegister(username, email, password, confirmPassword);
  });

  // Chat
  messageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  messageTextarea.addEventListener('input', () => {
    autoResizeTextarea();
    emitTyping();
  });

  createRoomBtn.addEventListener('click', () => {
    createRoomModal.classList.remove('hidden');
  });

  createRoomForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleCreateRoom();
  });

  logoutBtn.addEventListener('click', handleLogout);

  tabOptions.forEach(option => {
    option.addEventListener('click', () => {
      const tab = option.dataset.tab;
      switchSidebarTab(tab);
    });
  });

  searchInput.addEventListener('input', (e) => {
    handleSearch(e.target.value);
  });

  themeToggle.addEventListener('click', toggleTheme);

  userMenuBtn.addEventListener('click', () => {
    dropdownMenu.classList.toggle('show');
  });

  document.addEventListener('click', (e) => {
    if (!userMenuBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
      dropdownMenu.classList.remove('show');
    }
  });

  viewProfileBtn.addEventListener('click', showProfile);

  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.target.closest('.modal').classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.add('hidden');
      }
    });
  });

  emojiBtn.addEventListener('click', showEmojiPicker);
  fileBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileUpload);

  infoPanelBtn.addEventListener('click', toggleInfoPanel);
  document.getElementById('closePanelBtn')?.addEventListener('click', closeInfoPanel);

  // Auto-scroll messages
  const observer = new MutationObserver(() => {
    scrollToBottom();
  });
  observer.observe(messagesContainer, { childList: true });
}

// Auth Functions
async function handleLogin(email, password) {
  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!data.success) {
      showError('loginForm', data.message);
      return;
    }

    state.token = data.token;
    state.currentUser = data.user;
    localStorage.setItem('authToken', state.token);
    loginForm.reset();
    showChatApp();
    initializeSocket();
  } catch (error) {
    showError('loginForm', error.message);
  }
}

async function handleRegister(username, email, password, confirmPassword) {
  try {
    if (password !== confirmPassword) {
      showError('registerForm', 'Passwords do not match');
      return;
    }

    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, confirmPassword }),
    });

    const data = await response.json();

    if (!data.success) {
      showError('registerForm', data.message);
      return;
    }

    state.token = data.token;
    state.currentUser = data.user;
    localStorage.setItem('authToken', state.token);
    registerForm.reset();
    switchAuthTab('login');
    showChatApp();
    initializeSocket();
  } catch (error) {
    showError('registerForm', error.message);
  }
}

async function handleLogout() {
  state.currentUser = null;
  state.token = null;
  state.selectedRoom = null;
  state.selectedUser = null;
  localStorage.removeItem('authToken');
  if (state.socket) {
    state.socket.disconnect();
  }
  showAuthApp();
}

function switchAuthTab(tab) {
  tabButtons.forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
  
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById(`${tab}Form`).classList.add('active');
}

// Chat Functions
function showChatApp() {
  authContainer.classList.add('hidden');
  chatContainer.classList.remove('hidden');
  fetchRooms();
  loadUserAvatar();
}

function showAuthApp() {
  authContainer.classList.remove('hidden');
  chatContainer.classList.add('hidden');
}

async function fetchCurrentUser() {
  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${state.token}` },
    });

    const data = await response.json();
    if (data.success) {
      state.currentUser = data.user;
      loadUserAvatar();
    }
  } catch (error) {
    console.error('Error fetching current user:', error);
  }
}

async function fetchRooms() {
  try {
    const response = await fetch(`${API_URL}/rooms`, {
      headers: { 'Authorization': `Bearer ${state.token}` },
    });

    const data = await response.json();
    if (data.success) {
      state.rooms = data.rooms;
      renderRooms();
    }
  } catch (error) {
    console.error('Error fetching rooms:', error);
  }
}

async function handleCreateRoom() {
  try {
    const name = document.getElementById('roomName').value;
    const description = document.getElementById('roomDescription').value;
    const isPrivate = document.getElementById('roomPrivate').checked;

    const response = await fetch(`${API_URL}/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`,
      },
      body: JSON.stringify({ name, description, isPrivate }),
    });

    const data = await response.json();
    if (data.success) {
      state.rooms.push(data.room);
      renderRooms();
      createRoomModal.classList.add('hidden');
      createRoomForm.reset();
      selectRoom(data.room);
    }
  } catch (error) {
    console.error('Error creating room:', error);
  }
}

function renderRooms() {
  roomsList.innerHTML = '';
  
  const userRooms = state.rooms.filter(room => 
    room.members.some(m => m.user._id === state.currentUser._id)
  );

  if (userRooms.length === 0) {
    roomsList.innerHTML = '<div class="placeholder"><p>No rooms yet. Create or join one!</p></div>';
    return;
  }

  userRooms.forEach(room => {
    const roomEl = createRoomElement(room);
    roomsList.appendChild(roomEl);
    roomEl.addEventListener('click', () => selectRoom(room));
  });
}

function createRoomElement(room) {
  const div = document.createElement('div');
  div.className = 'room-item';
  if (state.selectedRoom?._id === room._id) {
    div.classList.add('active');
  }

  const lastMessage = room.lastMessage?.content || 'No messages yet';
  const avatar = room.avatar || '🎉';

  div.innerHTML = `
    <img src="${avatar}" class="room-avatar" onerror="this.style.display='none'" />
    <div class="room-info">
      <div class="room-name">${room.name}</div>
      <div class="room-last-message">${lastMessage}</div>
    </div>
  `;

  return div;
}

async function selectRoom(room) {
  state.selectedRoom = room;
  state.selectedUser = null;
  state.messages = [];
  renderRooms();
  updateChatHeader();
  fetchMessages();
  state.socket?.emit('join_room', room._id);
  showChatScreen();
}

async function selectUser(user) {
  state.selectedUser = user;
  state.selectedRoom = null;
  state.messages = [];
  renderOnlineUsers();
  updateChatHeader();
  fetchMessages();
  showChatScreen();
}

async function fetchMessages() {
  try {
    const query = state.selectedRoom 
      ? `?roomId=${state.selectedRoom._id}`
      : `?recipientId=${state.selectedUser._id}`;

    const response = await fetch(`${API_URL}/messages${query}&limit=50`, {
      headers: { 'Authorization': `Bearer ${state.token}` },
    });

    const data = await response.json();
    if (data.success) {
      state.messages = data.messages;
      renderMessages();
    }
  } catch (error) {
    console.error('Error fetching messages:', error);
  }
}

async function sendMessage() {
  const content = messageInput.value.trim();
  if (!content && !state.pendingFile) return;

  try {
    const payload = {
      content,
      roomId: state.selectedRoom?._id,
      recipientId: state.selectedUser?._id,
    };

    if (state.pendingFile) {
      payload.fileUrl = state.pendingFile.url;
      payload.fileType = state.pendingFile.type;
      payload.fileName = state.pendingFile.name;
    }

    const response = await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (data.success) {
      messageInput.value = '';
      messageTextarea.style.height = 'auto';
      state.pendingFile = null;
      stopTyping();
    }
  } catch (error) {
    console.error('Error sending message:', error);
  }
}

function renderMessages() {
  messagesContainer.innerHTML = '';
  
  state.messages.forEach(msg => {
    const msgEl = createMessageElement(msg);
    messagesContainer.appendChild(msgEl);
  });

  scrollToBottom();
}

function createMessageElement(msg) {
  const div = document.createElement('div');
  div.className = `message ${msg.sender._id === state.currentUser._id ? 'own' : ''}`;

  const date = new Date(msg.createdAt);
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  let content = `
    <img src="${msg.sender.avatar}" class="message-avatar" />
    <div class="message-content">
      <div class="message-header">
        <span>${msg.sender.username}</span>
        <span class="message-time">${time}</span>
      </div>
  `;

  if (msg.fileUrl) {
    const fileIcon = getFileIcon(msg.fileType);
    content += `
      <div class="message-file">
        <span class="file-icon">${fileIcon}</span>
        <div class="file-info">
          <div class="file-name">${msg.fileName}</div>
        </div>
      </div>
    `;
  }

  if (msg.content) {
    content += `
      <div class="message-bubble">
        ${escapeHtml(msg.content)}
        ${msg.isEdited ? '<span class="message-edited">(edited)</span>' : ''}
      </div>
    `;
  }

  if (msg.reactions && msg.reactions.size > 0) {
    content += '<div class="message-reactions">';
    msg.reactions.forEach((users, emoji) => {
      content += `<div class="reaction">${emoji} ${users.length}</div>`;
    });
    content += '</div>';
  }

  content += '</div>';
  div.innerHTML = content;

  return div;
}

function getFileIcon(fileType) {
  const icons = {
    'image': '🖼️',
    'video': '🎥',
    'audio': '🎵',
    'document': '📄',
  };
  return icons[fileType] || '📎';
}

function updateChatHeader() {
  if (state.selectedRoom) {
    chatTitle.textContent = state.selectedRoom.name;
    chatSubtitle.textContent = `${state.selectedRoom.members.length} members`;
  } else if (state.selectedUser) {
    chatTitle.textContent = state.selectedUser.username;
    chatSubtitle.textContent = state.selectedUser.status === 'online' ? 'Online' : 'Offline';
  }
}

function showChatScreen() {
  welcomeScreen.classList.add('hidden');
  chatScreen.classList.remove('hidden');
}

function switchSidebarTab(tab) {
  tabOptions.forEach(opt => opt.classList.remove('active'));
  sidebarSections.forEach(sec => sec.classList.remove('active'));

  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

  if (tab === 'rooms') {
    document.getElementById('roomsList').classList.add('active');
  } else if (tab === 'dm') {
    document.getElementById('dmList').classList.add('active');
  }
}

function renderOnlineUsers() {
  onlineUsers.innerHTML = '';

  if (state.onlineUsers.length === 0) {
    onlineUsers.innerHTML = '<div class="placeholder"><p>No users online</p></div>';
    return;
  }

  state.onlineUsers.forEach(user => {
    if (user._id !== state.currentUser._id) {
      const userEl = document.createElement('div');
      userEl.className = 'user-item';
      if (state.selectedUser?._id === user._id) {
        userEl.classList.add('active');
      }

      userEl.innerHTML = `
        <img src="${user.avatar}" class="user-avatar" />
        <div class="user-info">
          <div class="user-name">${user.username}</div>
          <div class="user-status online"></div>
        </div>
      `;

      userEl.addEventListener('click', () => selectUser(user));
      onlineUsers.appendChild(userEl);
    }
  });
}

// Socket.io
function initializeSocket() {
  state.socket = io(SOCKET_URL, {
    auth: { token: state.token },
  });

  state.socket.on('connect', () => {
    console.log('Connected to server');
  });

  state.socket.on('receive_message', (message) => {
    if (
      (state.selectedRoom && message.room === state.selectedRoom._id) ||
      (state.selectedUser && 
        ((message.sender._id === state.selectedUser._id && message.recipient._id === state.currentUser._id) ||
         (message.sender._id === state.currentUser._id && message.recipient._id === state.selectedUser._id)))
    ) {
      state.messages.push(message);
      renderMessages();
    }
  });

  state.socket.on('user_typing', (data) => {
    if (data.isTyping) {
      state.typingUsers[data.userId] = true;
      updateTypingIndicator();
    } else {
      delete state.typingUsers[data.userId];
      updateTypingIndicator();
    }
  });

  state.socket.on('user_online', (data) => {
    fetchRooms();
  });

  state.socket.on('user_offline', (data) => {
    fetchRooms();
  });

  state.socket.on('user_joined', (data) => {
    if (state.selectedRoom) {
      updateChatHeader();
    }
  });

  state.socket.on('user_left', (data) => {
    if (state.selectedRoom) {
      updateChatHeader();
    }
  });
}

function emitTyping() {
  if (state.selectedRoom) {
    state.socket?.emit('typing', { roomId: state.selectedRoom._id });
  } else if (state.selectedUser) {
    state.socket?.emit('typing', { recipientId: state.selectedUser._id });
  }
}

function stopTyping() {
  if (state.selectedRoom) {
    state.socket?.emit('stop_typing', { roomId: state.selectedRoom._id });
  } else if (state.selectedUser) {
    state.socket?.emit('stop_typing', { recipientId: state.selectedUser._id });
  }
}

function updateTypingIndicator() {
  const typingUsers = Object.keys(state.typingUsers);
  
  if (typingUsers.length === 0) {
    typingIndicator.classList.add('hidden');
    return;
  }

  typingIndicator.classList.remove('hidden');
  const typingText = typingUsers.length === 1 
    ? `${typingUsers[0]} is typing...`
    : `${typingUsers.length} people are typing...`;
  document.querySelector('.typing-text').textContent = typingText;
}

// Search
async function handleSearch(query) {
  const searchResults = document.getElementById('searchResults');

  if (!query.trim()) {
    searchResults.classList.add('hidden');
    return;
  }

  try {
    const response = await fetch(`${API_URL}/auth/search?query=${query}`, {
      headers: { 'Authorization': `Bearer ${state.token}` },
    });

    const data = await response.json();
    if (data.success) {
      displaySearchResults(data.users);
      searchResults.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Error searching users:', error);
  }
}

function displaySearchResults(users) {
  const searchResults = document.getElementById('searchResults');
  searchResults.innerHTML = '';

  users.forEach(user => {
    const resultEl = document.createElement('div');
    resultEl.className = 'search-result-item';
    resultEl.innerHTML = `
      <img src="${user.avatar}" class="user-avatar" style="width: 30px; height: 30px;" />
      <div>
        <div>${user.username}</div>
        <small>${user.email}</small>
      </div>
    `;
    resultEl.addEventListener('click', () => {
      selectUser(user);
      searchInput.value = '';
      searchResults.classList.add('hidden');
    });
    searchResults.appendChild(resultEl);
  });
}

// Theme
function loadTheme() {
  if (state.theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeToggle.textContent = '☀️';
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('theme', state.theme);
  document.documentElement.setAttribute('data-theme', state.theme);
  themeToggle.textContent = state.theme === 'dark' ? '☀️' : '🌙';
}

// File Upload
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      state.pendingFile = {
        url: event.target.result,
        type: getFileType(file.type),
        name: file.name,
      };
    };
    reader.readAsDataURL(file);
  }
}

function getFileType(mimeType) {
  if (mimeType.startsWith('image')) return 'image';
  if (mimeType.startsWith('video')) return 'video';
  if (mimeType.startsWith('audio')) return 'audio';
  return 'document';
}

// Emoji Picker
function showEmojiPicker() {
  const emojiPicker = document.getElementById('emojiPicker');
  const emojis = ['😀', '😂', '❤️', '👍', '🎉', '🚀', '✨', '😍', '🎊', '💯', '👌', '😎'];
  const emojiContent = document.getElementById('emojiContent');
  emojiContent.innerHTML = '';

  emojis.forEach(emoji => {
    const emojiEl = document.createElement('div');
    emojiEl.className = 'emoji-item';
    emojiEl.textContent = emoji;
    emojiEl.addEventListener('click', () => {
      insertEmoji(emoji);
      emojiPicker.classList.add('hidden');
    });
    emojiContent.appendChild(emojiEl);
  });

  emojiPicker.classList.toggle('hidden');
}

function insertEmoji(emoji) {
  messageInput.value += emoji;
  messageInput.focus();
}

// Info Panel
function toggleInfoPanel() {
  infoPanel.classList.toggle('hidden');
  if (!infoPanel.classList.contains('hidden')) {
    updateInfoPanel();
  }
}

function closeInfoPanel() {
  infoPanel.classList.add('hidden');
}

function updateInfoPanel() {
  const infoPanelContent = document.getElementById('infoPanelContent');
  
  if (state.selectedRoom) {
    infoPanelContent.innerHTML = `
      <div class="info-section">
        <h4>Room Info</h4>
        <div class="profile-field-value">${state.selectedRoom.name}</div>
      </div>
      <div class="info-section">
        <h4>Members (${state.selectedRoom.members.length})</h4>
        <div class="members-list">
          ${state.selectedRoom.members.map(m => `
            <div class="member-item">
              <img src="${m.user.avatar}" class="user-avatar" style="width: 30px; height: 30px;" />
              <div>${m.user.username}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
}

// Profile
function showProfile() {
  const profileModal = document.getElementById('profileModal');
  const profileContent = document.getElementById('profileContent');

  profileContent.innerHTML = `
    <div class="profile-header">
      <img src="${state.currentUser.avatar}" class="profile-avatar" />
      <h3>${state.currentUser.username}</h3>
    </div>
    <div class="profile-field">
      <label>Email</label>
      <div class="profile-field-value">${state.currentUser.email}</div>
    </div>
    <div class="profile-field">
      <label>Status</label>
      <div class="profile-field-value">${state.currentUser.status}</div>
    </div>
  `;

  profileModal.classList.remove('hidden');
  dropdownMenu.classList.remove('show');
}

// Utility Functions
function autoResizeTextarea() {
  messageTextarea.style.height = 'auto';
  messageTextarea.style.height = Math.min(messageTextarea.scrollHeight, 150) + 'px';
}

function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function showError(formId, message) {
  const form = document.getElementById(formId);
  const errorEl = form.querySelector('.error-message');
  errorEl.textContent = message;
  errorEl.classList.add('show');
  setTimeout(() => {
    errorEl.classList.remove('show');
  }, 5000);
}

function showSpinner(show = true) {
  if (show) {
    loadingSpinner.classList.remove('hidden');
  } else {
    loadingSpinner.classList.add('hidden');
  }
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

function loadUserAvatar() {
  if (state.currentUser) {
    userAvatar.textContent = state.currentUser.username.charAt(0).toUpperCase();
  }
}
