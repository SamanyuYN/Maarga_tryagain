// Environment configuration
const config = {
  API_BASE_URL: process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000/api',
  SOCKET_URL: process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000',
  APP_NAME: 'Maarga',
  VERSION: '1.0.0',
  
  // Map configuration
  MAP_CONFIG: {
    DEFAULT_CENTER: [77.2090, 28.6139], // Delhi coordinates [lng, lat]
    DEFAULT_ZOOM: 12,
    MIN_ZOOM: 8,
    MAX_ZOOM: 18
  },
  
  // Location tracking configuration
  LOCATION_CONFIG: {
    HIGH_ACCURACY: true,
    TIMEOUT: 10000,
    MAX_AGE: 5000,
    UPDATE_INTERVAL: 5000, // 5 seconds
    DISTANCE_FILTER: 10 // meters
  },
  
  // Safety configuration
  SAFETY_CONFIG: {
    DEFAULT_RADIUS: 500, // meters
    SOS_CONFIRMATION_TIMEOUT: 5000, // 5 seconds
    EMERGENCY_SOUND_ENABLED: true
  },
  
  // Notification configuration
  NOTIFICATION_CONFIG: {
    ENABLED: true,
    SOUND_ENABLED: true,
    VIBRATION_ENABLED: true,
    DURATION: 5000 // 5 seconds
  },
  
  // Chat configuration
  CHAT_CONFIG: {
    MAX_MESSAGE_LENGTH: 1000,
    MAX_HISTORY: 100,
    TYPING_INDICATOR_TIMEOUT: 3000 // 3 seconds
  }
};

export default config;