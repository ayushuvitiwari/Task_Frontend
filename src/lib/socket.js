import { io } from 'socket.io-client';
import { API_BASE_URL, getStoredSession } from './api';

export function createPortalSocket(portal) {
  const session = getStoredSession(portal);
  if (!session?.access_token) return null;

  const baseUrl = API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const socket = io(baseUrl, {
    auth: { token: session.access_token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionAttempts: 20
  });

  return socket;
}
