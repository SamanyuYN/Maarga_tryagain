import axios from 'axios';
import config from '../config';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: config.API_BASE_URL,
  timeout: 30000, // 30 seconds
  headers: {
    'Content-Type': 'application/json'
  }
});

// Token management
let accessToken = localStorage.getItem('accessToken');
let refreshToken = localStorage.getItem('refreshToken');

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        if (refreshToken) {
          const response = await axios.post(
            `${config.API_BASE_URL}/auth/refresh`,
            { refreshToken }
          );
          
          const { accessToken: newAccessToken } = response.data.data;
          
          // Update tokens
          accessToken = newAccessToken;
          localStorage.setItem('accessToken', newAccessToken);
          
          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh token is invalid, logout user
        logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

// Token management functions
export const setTokens = (newAccessToken, newRefreshToken) => {
  accessToken = newAccessToken;
  refreshToken = newRefreshToken;
  localStorage.setItem('accessToken', newAccessToken);
  localStorage.setItem('refreshToken', newRefreshToken);
};

export const logout = () => {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

export const getStoredTokens = () => ({
  accessToken: localStorage.getItem('accessToken'),
  refreshToken: localStorage.getItem('refreshToken')
});

// API endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  logoutAll: () => api.post('/auth/logout-all'),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/change-password', data),
  updateLocation: (location) => api.put('/auth/location', location),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken })
};

export const groupAPI = {
  getUserGroups: () => api.get('/groups'),
  createGroup: (groupData) => api.post('/groups', groupData),
  joinGroup: (inviteCode) => api.post('/groups/join', { inviteCode }),
  getGroup: (groupId) => api.get(`/groups/${groupId}`),
  updateGroup: (groupId, data) => api.put(`/groups/${groupId}`, data),
  leaveGroup: (groupId) => api.post(`/groups/${groupId}/leave`),
  kickMember: (groupId, userId) => api.post(`/groups/${groupId}/kick`, { userId }),
  promoteMember: (groupId, userId) => api.post(`/groups/${groupId}/promote`, { userId }),
  getGroupStats: (groupId) => api.get(`/groups/${groupId}/stats`),
  searchGroups: (query) => api.get(`/groups/search?q=${encodeURIComponent(query)}`)
};

export const emergencyAPI = {
  triggerSOS: (data) => api.post('/emergency/sos', data),
  acknowledgeEmergency: (emergencyId, response) => 
    api.post(`/emergency/${emergencyId}/acknowledge`, { response }),
  resolveEmergency: (emergencyId, resolution, notes) => 
    api.post(`/emergency/${emergencyId}/resolve`, { resolution, notes }),
  getActiveEmergencies: (groupId) => api.get(`/emergency/group/${groupId}/active`),
  getEmergencyHistory: (groupId, params) => 
    api.get(`/emergency/group/${groupId}/history`, { params }),
  getEmergencyStats: (groupId, timeRange) => 
    api.get(`/emergency/group/${groupId}/stats?timeRange=${timeRange}`),
  getEmergency: (emergencyId) => api.get(`/emergency/${emergencyId}`)
};

export const chatAPI = {
  getMessages: (groupId, params) => api.get(`/chat/${groupId}`, { params }),
  markAsRead: (groupId, timestamp) => 
    api.post(`/chat/${groupId}/mark-read`, { timestamp })
};

// Error handling helper
export const handleApiError = (error) => {
  if (error.response) {
    // Server responded with error status
    const { status, data } = error.response;
    return {
      status,
      message: data.message || 'An error occurred',
      errors: data.errors || null
    };
  } else if (error.request) {
    // Network error
    return {
      status: 0,
      message: 'Network error. Please check your connection.',
      errors: null
    };
  } else {
    // Other error
    return {
      status: -1,
      message: error.message || 'An unexpected error occurred',
      errors: null
    };
  }
};

export default api;