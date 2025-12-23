class LocationService {
  constructor() {
    this.watchId = null;
    this.currentLocation = null;
    this.callbacks = [];
    this.options = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000 // 1 minute
    };
  }

  // Add callback for location updates
  subscribe(callback) {
    this.callbacks.push(callback);
    
    // Return unsubscribe function
    return () => {
      const index = this.callbacks.indexOf(callback);
      if (index > -1) {
        this.callbacks.splice(index, 1);
      }
    };
  }

  // Notify all subscribers
  notifySubscribers(location, error = null) {
    this.callbacks.forEach(callback => {
      try {
        callback(location, error);
      } catch (err) {
        console.error('Error in location callback:', err);
      }
    });
  }

  // Check if geolocation is supported
  isSupported() {
    return 'geolocation' in navigator;
  }

  // Request permission for geolocation
  async requestPermission() {
    if (!this.isSupported()) {
      throw new Error('Geolocation is not supported by this browser');
    }

    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      return permission.state;
    } catch (error) {
      // Fallback for browsers that don't support permissions API
      return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve('granted'),
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              resolve('denied');
            } else {
              reject(error);
            }
          },
          { timeout: 5000 }
        );
      });
    }
  }

  // Get current location once
  async getCurrentLocation() {
    if (!this.isSupported()) {
      throw new Error('Geolocation is not supported');
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = this.formatLocation(position);
          this.currentLocation = location;
          resolve(location);
        },
        (error) => {
          reject(this.formatError(error));
        },
        this.options
      );
    });
  }

  // Start watching position
  startWatching() {
    if (!this.isSupported()) {
      throw new Error('Geolocation is not supported');
    }

    if (this.watchId !== null) {
      this.stopWatching();
    }

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        const location = this.formatLocation(position);
        this.currentLocation = location;
        this.notifySubscribers(location);
      },
      (error) => {
        const formattedError = this.formatError(error);
        this.notifySubscribers(null, formattedError);
      },
      this.options
    );

    return this.watchId;
  }

  // Stop watching position
  stopWatching() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  // Format position object
  formatLocation(position) {
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      altitude: position.coords.altitude,
      altitudeAccuracy: position.coords.altitudeAccuracy,
      heading: position.coords.heading,
      speed: position.coords.speed,
      timestamp: new Date(position.timestamp)
    };
  }

  // Format geolocation error
  formatError(error) {
    const errorMessages = {
      [error.PERMISSION_DENIED]: 'Location access denied by user',
      [error.POSITION_UNAVAILABLE]: 'Location information is unavailable',
      [error.TIMEOUT]: 'Location request timed out'
    };

    return {
      code: error.code,
      message: errorMessages[error.code] || 'Unknown location error',
      originalError: error
    };
  }

  // Calculate distance between two points using Haversine formula
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  // Calculate bearing between two points
  calculateBearing(lat1, lon1, lat2, lon2) {
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

    let bearing = Math.atan2(y, x) * 180 / Math.PI;
    return (bearing + 360) % 360; // Normalize to 0-360 degrees
  }

  // Check if location is within a radius of a center point
  isWithinRadius(centerLat, centerLon, pointLat, pointLon, radiusMeters) {
    const distance = this.calculateDistance(centerLat, centerLon, pointLat, pointLon);
    return distance <= radiusMeters;
  }

  // Format distance for display
  formatDistance(meters) {
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    } else if (meters < 10000) {
      return `${(meters / 1000).toFixed(1)}km`;
    } else {
      return `${Math.round(meters / 1000)}km`;
    }
  }

  // Format speed for display
  formatSpeed(metersPerSecond) {
    if (!metersPerSecond) return '0 km/h';
    const kmh = metersPerSecond * 3.6;
    return `${Math.round(kmh)} km/h`;
  }

  // Get current location or cached location
  getLocation() {
    return this.currentLocation;
  }

  // Check if currently watching location
  isWatching() {
    return this.watchId !== null;
  }

  // Update options for geolocation
  setOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
  }

  // Get location accuracy level
  getAccuracyLevel(accuracy) {
    if (accuracy <= 5) return 'excellent';
    if (accuracy <= 10) return 'good';
    if (accuracy <= 20) return 'fair';
    if (accuracy <= 50) return 'poor';
    return 'very-poor';
  }

  // Check if location is stale
  isLocationStale(location, maxAgeMinutes = 5) {
    if (!location || !location.timestamp) return true;
    const now = new Date();
    const locationTime = new Date(location.timestamp);
    const diffMinutes = (now - locationTime) / (1000 * 60);
    return diffMinutes > maxAgeMinutes;
  }

  // Create a geofence
  createGeofence(centerLat, centerLon, radiusMeters) {
    return {
      center: { latitude: centerLat, longitude: centerLon },
      radius: radiusMeters,
      check: (lat, lon) => this.isWithinRadius(centerLat, centerLon, lat, lon, radiusMeters)
    };
  }

  // Cleanup resources
  destroy() {
    this.stopWatching();
    this.callbacks = [];
    this.currentLocation = null;
  }
}

// Create singleton instance
const locationService = new LocationService();

export default locationService;