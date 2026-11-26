const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000';

function getAuthHeaders() {
  const token = localStorage.getItem('chatter_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const authApi = {
  async register(data) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Registration failed');
    return json;
  },

  async login(data) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Login failed');
    return json;
  },

  async forgotPassword(identifier) {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: identifier })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to dispatch reset code');
    return json;
  },

  async resetPassword(data) {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Password reset failed');
    return json;
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Not authenticated');
    return await res.json();
  },

  async listUsers() {
    const res = await fetch(`${API_BASE}/auth/users`);
    return await res.json();
  }
};

export const chatApi = {
  async getRooms() {
    const res = await fetch(`${API_BASE}/chats/rooms`);
    if (!res.ok) throw new Error('Failed to fetch chat rooms');
    return await res.json();
  },

  async createRoom(roomData) {
    const res = await fetch(`${API_BASE}/chats/rooms`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(roomData)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to create room');
    return json;
  },

  async getMessages(chatId) {
    const res = await fetch(`${API_BASE}/chats/rooms/${chatId}/messages`);
    if (!res.ok) throw new Error('Failed to fetch messages');
    return await res.json();
  },

  async sendMessage(chatId, messageData) {
    const res = await fetch(`${API_BASE}/chats/rooms/${chatId}/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(messageData)
    });
    return await res.json();
  },

  async reactToMessage(messageId, emoji) {
    const res = await fetch(`${API_BASE}/chats/messages/${messageId}/react`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ emoji })
    });
    return await res.json();
  }
};

export const mediaApi = {
  async uploadMedia(file) {
    const formData = new FormData();
    formData.append('media', file);

    const res = await fetch(`${API_BASE}/uploads/media`, {
      method: 'POST',
      body: formData
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Media upload failed');

    const fullUrl = json.url.startsWith('http') ? json.url : `${SERVER_URL}${json.url}`;
    return {
      ...json,
      url: fullUrl
    };
  }
};

export const cloudflareApi = {
  async getStatus() {
    const res = await fetch(`${API_BASE}/cloudflare/status`);
    return await res.json();
  },

  async syncChat(chatId) {
    const res = await fetch(`${API_BASE}/cloudflare/chats/${chatId}/sync`, { method: 'POST' });
    return await res.json();
  },

  async getChat(chatId) {
    const res = await fetch(`${API_BASE}/cloudflare/chats/${chatId}`);
    return await res.json();
  }
};
