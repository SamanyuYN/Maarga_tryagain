import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { authAPI, setTokens, logout, getStoredTokens } from '../services/api';

// Initial state
const initialState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null
};

// Action types
const AuthActionTypes = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  LOAD_USER: 'LOAD_USER',
  UPDATE_PROFILE: 'UPDATE_PROFILE',
  CLEAR_ERROR: 'CLEAR_ERROR'
};

// Reducer
const authReducer = (state, action) => {
  switch (action.type) {
    case AuthActionTypes.LOGIN_START:
      return {
        ...state,
        isLoading: true,
        error: null
      };
    
    case AuthActionTypes.LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        isAuthenticated: true,
        isLoading: false,
        error: null
      };
    
    case AuthActionTypes.LOGIN_FAILURE:
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload
      };
    
    case AuthActionTypes.LOGOUT:
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null
      };
    
    case AuthActionTypes.LOAD_USER:
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false
      };
    
    case AuthActionTypes.UPDATE_PROFILE:
      return {
        ...state,
        user: { ...state.user, ...action.payload }
      };
    
    case AuthActionTypes.CLEAR_ERROR:
      return {
        ...state,
        error: null
      };
    
    default:
      return state;
  }
};

// Create context
const AuthContext = createContext();

// AuthProvider component
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);
  
  // Check if user is logged in on app load
  useEffect(() => {
    checkAuthStatus();
  }, []);
  
  const checkAuthStatus = async () => {
    const { accessToken } = getStoredTokens();
    
    if (accessToken) {
      try {
        const response = await authAPI.getProfile();
        dispatch({
          type: AuthActionTypes.LOAD_USER,
          payload: response.data.data
        });
        
        // Store user in localStorage
        localStorage.setItem('user', JSON.stringify(response.data.data));
      } catch (error) {
        // Token is invalid, clear it
        logout();
        dispatch({ type: AuthActionTypes.LOGOUT });
      }
    } else {
      dispatch({ type: AuthActionTypes.LOGOUT });
    }
  };
  
  const login = async (credentials) => {
    dispatch({ type: AuthActionTypes.LOGIN_START });
    
    try {
      const response = await authAPI.login(credentials);
      const { user, tokens } = response.data.data;
      
      // Store tokens and user
      setTokens(tokens.accessToken, tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
      
      dispatch({
        type: AuthActionTypes.LOGIN_SUCCESS,
        payload: { user }
      });
      
      return { success: true, user };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Login failed';
      dispatch({
        type: AuthActionTypes.LOGIN_FAILURE,
        payload: errorMessage
      });
      
      return { success: false, error: errorMessage };
    }
  };
  
  const register = async (userData) => {
    dispatch({ type: AuthActionTypes.LOGIN_START });
    
    try {
      const response = await authAPI.register(userData);
      const { user, tokens } = response.data.data;
      
      // Store tokens and user
      setTokens(tokens.accessToken, tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
      
      dispatch({
        type: AuthActionTypes.LOGIN_SUCCESS,
        payload: { user }
      });
      
      return { success: true, user };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Registration failed';
      dispatch({
        type: AuthActionTypes.LOGIN_FAILURE,
        payload: errorMessage
      });
      
      return { success: false, error: errorMessage };
    }
  };
  
  const logoutUser = async () => {
    const { refreshToken } = getStoredTokens();
    
    try {
      if (refreshToken) {
        await authAPI.logout(refreshToken);
      }
    } catch (error) {
      // Even if logout API fails, clear local data
      console.error('Logout API error:', error);
    } finally {
      logout();
      localStorage.removeItem('user');
      dispatch({ type: AuthActionTypes.LOGOUT });
    }
  };
  
  const updateProfile = async (profileData) => {
    try {
      const response = await authAPI.updateProfile(profileData);
      const updatedUser = response.data.data;
      
      // Update localStorage
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      dispatch({
        type: AuthActionTypes.UPDATE_PROFILE,
        payload: updatedUser
      });
      
      return { success: true, user: updatedUser };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Profile update failed';
      return { success: false, error: errorMessage };
    }
  };
  
  const updateLocation = async (location) => {
    try {
      await authAPI.updateLocation(location);
      
      // Update user's last location in state
      dispatch({
        type: AuthActionTypes.UPDATE_PROFILE,
        payload: { lastLocation: location }
      });
      
      return { success: true };
    } catch (error) {
      console.error('Location update error:', error);
      return { success: false, error: 'Failed to update location' };
    }
  };
  
  const changePassword = async (passwordData) => {
    try {
      await authAPI.changePassword(passwordData);
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Password change failed';
      return { success: false, error: errorMessage };
    }
  };
  
  const clearError = () => {
    dispatch({ type: AuthActionTypes.CLEAR_ERROR });
  };
  
  const value = {
    ...state,
    login,
    register,
    logout: logoutUser,
    updateProfile,
    updateLocation,
    changePassword,
    clearError,
    checkAuthStatus
  };
  
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  
  return context;
};

export default AuthContext;