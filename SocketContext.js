import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { io } from 'socket.io-client';
import config from '../config';
import { useAuth } from './AuthContext';
import { getStoredTokens } from '../services/api';

// Initial state
const initialState = {
  socket: null,
  isConnected: false,
  activeGroups: new Set(),
  liveLocations: {},
  emergencies: [],
  messages: {},
  onlineMembers: {},
  error: null
};

// Action types
const SocketActionTypes = {
  CONNECT: 'CONNECT',
  DISCONNECT: 'DISCONNECT',
  JOIN_GROUP: 'JOIN_GROUP',
  LEAVE_GROUP: 'LEAVE_GROUP',
  LOCATION_UPDATE: 'LOCATION_UPDATE',
  EMERGENCY_UPDATE: 'EMERGENCY_UPDATE',
  MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
  MEMBER_STATUS_UPDATE: 'MEMBER_STATUS_UPDATE',
  ERROR: 'ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR'
};

// Reducer
const socketReducer = (state, action) => {
  switch (action.type) {
    case SocketActionTypes.CONNECT:
      return {
        ...state,
        socket: action.payload,
        isConnected: true,
        error: null
      };
    
    case SocketActionTypes.DISCONNECT:
      return {
        ...state,
        socket: null,
        isConnected: false,
        activeGroups: new Set(),
        liveLocations: {},
        onlineMembers: {}
      };
    
    case SocketActionTypes.JOIN_GROUP:
      return {
        ...state,
        activeGroups: new Set([...state.activeGroups, action.payload])
      };
    
    case SocketActionTypes.LEAVE_GROUP:
      const newActiveGroups = new Set(state.activeGroups);
      newActiveGroups.delete(action.payload);
      return {
        ...state,
        activeGroups: newActiveGroups
      };
    
    case SocketActionTypes.LOCATION_UPDATE:
      return {
        ...state,
        liveLocations: {
          ...state.liveLocations,
          [action.payload.userId]: action.payload
        }
      };
    
    case SocketActionTypes.EMERGENCY_UPDATE:
      return {
        ...state,
        emergencies: [action.payload, ...state.emergencies.filter(e => e.id !== action.payload.id)]
      };
    
    case SocketActionTypes.MESSAGE_RECEIVED:
      const { groupId, message } = action.payload;
      return {
        ...state,
        messages: {
          ...state.messages,
          [groupId]: [
            ...(state.messages[groupId] || []),
            message
          ].slice(-100) // Keep only last 100 messages per group
        }
      };
    
    case SocketActionTypes.MEMBER_STATUS_UPDATE:
      const { groupId: gId, userId, status } = action.payload;
      return {
        ...state,
        onlineMembers: {
          ...state.onlineMembers,
          [gId]: {
            ...state.onlineMembers[gId],
            [userId]: status
          }
        }
      };
    
    case SocketActionTypes.ERROR:
      return {
        ...state,
        error: action.payload
      };
    
    case SocketActionTypes.CLEAR_ERROR:
      return {
        ...state,
        error: null
      };
    
    default:
      return state;
  }
};

// Create context
const SocketContext = createContext();

// SocketProvider component
export const SocketProvider = ({ children }) => {
  const [state, dispatch] = useReducer(socketReducer, initialState);
  const { isAuthenticated, user } = useAuth();
  
  // Connect to socket when authenticated
  useEffect(() => {
    if (isAuthenticated && user && !state.socket) {
      connectSocket();
    } else if (!isAuthenticated && state.socket) {
      disconnectSocket();
    }
    
    return () => {
      if (state.socket) {
        disconnectSocket();
      }
    };
  }, [isAuthenticated, user]);
  
  const connectSocket = () => {
    const { accessToken } = getStoredTokens();
    
    if (!accessToken) {
      console.error('No access token available for socket connection');
      return;
    }
    
    const socket = io(config.SOCKET_URL, {
      auth: {
        token: accessToken
      },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });
    
    // Connection events
    socket.on('connect', () => {
      console.log('✅ Socket connected:', socket.id);
      dispatch({
        type: SocketActionTypes.CONNECT,
        payload: socket
      });
    });
    
    socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      dispatch({ type: SocketActionTypes.DISCONNECT });
    });
    
    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      dispatch({
        type: SocketActionTypes.ERROR,
        payload: 'Connection failed'
      });
    });
    
    // Group events
    socket.on('group-joined', (data) => {
      console.log('Joined group:', data);
      dispatch({
        type: SocketActionTypes.JOIN_GROUP,
        payload: data.groupId
      });
    });
    
    socket.on('group-left', (data) => {
      console.log('Left group:', data);
      dispatch({
        type: SocketActionTypes.LEAVE_GROUP,
        payload: data.groupId
      });
    });
    
    // Location events
    socket.on('location-updated', (data) => {
      dispatch({
        type: SocketActionTypes.LOCATION_UPDATE,
        payload: data
      });
    });
    
    socket.on('group-locations', (data) => {
      data.locations.forEach(location => {
        dispatch({
          type: SocketActionTypes.LOCATION_UPDATE,
          payload: location
        });
      });
    });
    
    // Emergency events
    socket.on('sos-triggered', (data) => {
      console.log('SOS triggered:', data);
      dispatch({
        type: SocketActionTypes.EMERGENCY_UPDATE,
        payload: {
          id: data.emergencyId,
          type: 'sos',
          ...data
        }
      });
      
      // Show browser notification
      if (Notification.permission === 'granted') {
        new Notification(`🚨 SOS from ${data.user.name}`, {
          body: data.message,
          icon: '/logo192.png',
          tag: `sos-${data.emergencyId}`
        });
      }
    });
    
    socket.on('radius-breach', (data) => {
      console.log('Radius breach:', data);
      dispatch({
        type: SocketActionTypes.EMERGENCY_UPDATE,
        payload: {
          id: data.emergency._id,
          type: 'radius_breach',
          ...data
        }
      });
    });
    
    socket.on('stop-detected', (data) => {
      console.log('Stop detected:', data);
      // This is sent to the user who stopped, not to the group
      // Handle UI prompt for user response
    });
    
    socket.on('stop-emergency', (data) => {
      console.log('Stop emergency:', data);
      dispatch({
        type: SocketActionTypes.EMERGENCY_UPDATE,
        payload: {
          id: data.emergencyId,
          type: 'stop_detected',
          ...data
        }
      });
    });
    
    socket.on('emergency-acknowledged', (data) => {
      console.log('Emergency acknowledged:', data);
      // Update existing emergency in state
    });
    
    // Chat events
    socket.on('chat-message', (data) => {
      console.log('Chat message:', data);
      dispatch({
        type: SocketActionTypes.MESSAGE_RECEIVED,
        payload: {
          groupId: data.groupId,
          message: data
        }
      });
    });
    
    // Member status events
    socket.on('member-online', (data) => {
      dispatch({
        type: SocketActionTypes.MEMBER_STATUS_UPDATE,
        payload: {
          groupId: data.groupId,
          userId: data.userId,
          status: 'online'
        }
      });
    });
    
    socket.on('member-offline', (data) => {
      dispatch({
        type: SocketActionTypes.MEMBER_STATUS_UPDATE,
        payload: {
          groupId: data.groupId,
          userId: data.userId,
          status: 'offline'
        }
      });
    });
    
    // Error events
    socket.on('error', (data) => {
      console.error('Socket error:', data);
      dispatch({
        type: SocketActionTypes.ERROR,
        payload: data.message
      });
    });
    
    // Pong response
    socket.on('pong', (data) => {
      // Handle ping/pong for connection health
    });
  };
  
  const disconnectSocket = () => {
    if (state.socket) {
      state.socket.disconnect();
      dispatch({ type: SocketActionTypes.DISCONNECT });
    }
  };
  
  // Socket action functions
  const joinGroup = (groupId) => {
    if (state.socket && state.isConnected) {
      state.socket.emit('join-group', { groupId });
    }
  };
  
  const leaveGroup = (groupId) => {
    if (state.socket && state.isConnected) {
      state.socket.emit('leave-group', { groupId });
    }
  };
  
  const updateLocation = (locationData) => {
    if (state.socket && state.isConnected) {
      state.socket.emit('location-update', locationData);
    }
  };
  
  const triggerSOS = (groupId, message, severity = 'high') => {
    if (state.socket && state.isConnected) {
      state.socket.emit('sos-trigger', { groupId, message, severity });
    }
  };
  
  const acknowledgeEmergency = (emergencyId, response) => {
    if (state.socket && state.isConnected) {
      state.socket.emit('emergency-acknowledge', { emergencyId, response });
    }
  };
  
  const sendMessage = (groupId, content, messageType = 'text') => {
    if (state.socket && state.isConnected) {
      state.socket.emit('chat-message', {
        groupId,
        messageType,
        content
      });
    }
  };
  
  const respondToStopDetection = (status, message = '') => {
    if (state.socket && state.isConnected) {
      state.socket.emit('stop-response', { status, message });
    }
  };
  
  const ping = () => {
    if (state.socket && state.isConnected) {
      state.socket.emit('ping', { timestamp: new Date() });
    }
  };
  
  const clearError = () => {
    dispatch({ type: SocketActionTypes.CLEAR_ERROR });
  };
  
  const value = {
    ...state,
    joinGroup,
    leaveGroup,
    updateLocation,
    triggerSOS,
    acknowledgeEmergency,
    sendMessage,
    respondToStopDetection,
    ping,
    clearError
  };
  
  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

// Custom hook to use socket context
export const useSocket = () => {
  const context = useContext(SocketContext);
  
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  
  return context;
};

export default SocketContext;