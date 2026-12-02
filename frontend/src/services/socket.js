import { io } from 'socket.io-client';

function resolveSocketUrl() {
  const raw = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && raw.includes('localhost')) {
      return raw.replace('localhost', host);
    }
  }
  return raw;
}

export const socket = io(resolveSocketUrl(), {
  autoConnect: false,
  reconnectionAttempts: 10,
  transports: ['websocket', 'polling']
});
