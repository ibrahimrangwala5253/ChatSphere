// src/hooks/useSocket.js — Socket.io connection
// ChatSphere — Made by Ibrahim

import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

let socketInstance = null;

export function useSocket(token, handlers = {}) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!token) return;

    if (!socketInstance) {
      socketInstance = io('/', {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });
    }

    const s = socketInstance;

    const on = (ev, fn) => { s.on(ev, fn); return () => s.off(ev, fn); };

    const offs = [
      on('connect',        ()  => console.log('🔌 Socket connected')),
      on('disconnect',     ()  => console.log('🔌 Socket disconnected')),
      on('new_message',    msg => handlersRef.current.onMessage?.(msg)),
      on('message_deleted',d   => handlersRef.current.onDeleted?.(d)),
      on('message_read',   d   => handlersRef.current.onRead?.(d)),
      on('typing_start',   d   => handlersRef.current.onTypingStart?.(d)),
      on('typing_stop',    d   => handlersRef.current.onTypingStop?.(d)),
      on('user_online',    d   => handlersRef.current.onUserOnline?.(d)),
      on('user_offline',   d   => handlersRef.current.onUserOffline?.(d)),
      on('message_status_update', d => handlersRef.current.onStatusUpdate?.(d)),
    ];

    return () => offs.forEach(off => off());
  }, [token]);

  const joinConv  = useCallback(id => socketInstance?.emit('join_conversation', id), []);
  const leaveConv = useCallback(id => socketInstance?.emit('leave_conversation', id), []);
  const typingStart = useCallback(id => socketInstance?.emit('typing_start', { conversationId: id }), []);
  const typingStop  = useCallback(id => socketInstance?.emit('typing_stop', { conversationId: id }), []);
  const delivered   = useCallback(msgId => socketInstance?.emit('message_delivered', { messageId: msgId }), []);

  return { joinConv, leaveConv, typingStart, typingStop, delivered };
}

export function disconnectSocket() {
  socketInstance?.disconnect();
  socketInstance = null;
}
