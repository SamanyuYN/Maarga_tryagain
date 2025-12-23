const { LocationHistory, Membership, User, EmergencyEvent } = require('../models');
const { validateCoordinates, sanitizeLocation } = require('../middleware/validation');

class LocationService {
  // Update user location and broadcast to group
  static async updateUserLocation(userId, locationData, io) {
    try {
      const sanitizedLocation = sanitizeLocation(locationData);
      
      if (!sanitizedLocation) {
        throw new Error('Invalid location data');
      }
      
      // Update user's last location
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      await user.updateLocation(sanitizedLocation);
      
      // Get user's active groups
      const memberships = await Membership.find({
        user: userId,
        status: 'active'
      });
      
      // Save location history for each group
      for (const membership of memberships) {
        await LocationHistory.create({
          user: userId,
          group: membership.group,
          location: {
            type: 'Point',
            coordinates: [sanitizedLocation.longitude, sanitizedLocation.latitude]
          },
          accuracy: sanitizedLocation.accuracy,
          speed: sanitizedLocation.speed,
          heading: sanitizedLocation.heading,
          altitude: sanitizedLocation.altitude,
          sessionId: locationData.sessionId || `${userId}_${Date.now()}`,
          batteryLevel: locationData.batteryLevel
        });
        
        // Broadcast to group members
        io.to(`group_${membership.group}`).emit('location-updated', {
          userId,
          user: {
            _id: user._id,
            name: user.name,
            avatar: user.avatar
          },
          location: sanitizedLocation,
          timestamp: new Date()
        });
      }
      
      return {
        message: 'Location updated successfully',
        location: sanitizedLocation
      };
    } catch (error) {
      throw new Error(error.message || 'Failed to update location');
    }
  }
  
  // Get live locations for group members
  static async getGroupLiveLocations(groupId, userId) {
    try {
      // Verify user is member of group
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      });
      
      if (!membership) {
        throw new Error('You are not a member of this group');
      }
      
      // Get all active members and their latest locations
      const members = await Membership.findActiveInGroup(groupId);
      
      const locations = [];
      for (const member of members) {
        const user = member.user;
        if (user.lastLocation && user.lastLocation.latitude && user.lastLocation.longitude) {
          locations.push({
            userId: user._id,
            user: {
              _id: user._id,
              name: user.name,
              avatar: user.avatar
            },
            location: user.lastLocation,
            isOnline: member.isOnline,
            lastActiveAt: member.lastActiveAt
          });
        }
      }
      
      return locations;
    } catch (error) {
      throw new Error(error.message || 'Failed to get group locations');
    }
  }
  
  // Check for radius breach
  static async checkRadiusBreach(groupId, userId, currentLocation) {
    try {
      // Get group safety config
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      }).populate('group');
      
      if (!membership) {
        return null;
      }
      
      const group = membership.group;
      const radiusLimit = group.safetyConfig.radiusLimitMeters;
      
      // Get other active members' locations
      const otherMembers = await Membership.find({
        group: groupId,
        user: { $ne: userId },
        status: 'active'
      }).populate('user', 'lastLocation name');
      
      if (otherMembers.length === 0) {
        return null; // No other members to check against
      }
      
      // Calculate group centroid
      const validLocations = otherMembers
        .map(m => m.user.lastLocation)
        .filter(loc => loc && loc.latitude && loc.longitude);
      
      if (validLocations.length === 0) {
        return null;
      }
      
      const centroid = {
        latitude: validLocations.reduce((sum, loc) => sum + loc.latitude, 0) / validLocations.length,
        longitude: validLocations.reduce((sum, loc) => sum + loc.longitude, 0) / validLocations.length
      };
      
      // Calculate distance from centroid
      const distance = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        centroid.latitude,
        centroid.longitude
      );
      
      if (distance > radiusLimit) {
        // Create emergency event for radius breach
        const emergency = await EmergencyEvent.create({
          type: 'radius_breach',
          user: userId,
          group: groupId,
          location: {
            type: 'Point',
            coordinates: [currentLocation.longitude, currentLocation.latitude]
          },
          severity: distance > radiusLimit * 1.5 ? 'high' : 'medium',
          autoGenerated: true,
          metadata: {
            radiusBreach: {
              originalRadius: radiusLimit,
              distanceFromGroup: Math.round(distance),
              groupCenterLocation: centroid
            }
          }
        });
        
        return {
          emergency,
          distance: Math.round(distance),
          radiusLimit,
          centroid
        };
      }
      
      return null;
    } catch (error) {
      console.error('Error checking radius breach:', error);
      return null;
    }
  }
  
  // Check for stop detection
  static async checkStopDetection(userId, currentLocation) {
    try {
      // Get recent locations for user
      const recentLocations = await LocationHistory.find({
        user: userId,
        timestamp: {
          $gte: new Date(Date.now() - 10 * 60 * 1000) // Last 10 minutes
        }
      }).sort({ timestamp: -1 }).limit(10);
      
      if (recentLocations.length < 3) {
        return null; // Not enough data
      }
      
      // Check if user has been stationary
      const stationaryThreshold = 20; // meters
      const stationaryDuration = 5 * 60 * 1000; // 5 minutes
      
      const isStationary = recentLocations.every(loc => {
        const distance = this.calculateDistance(
          currentLocation.latitude,
          currentLocation.longitude,
          loc.latitude,
          loc.longitude
        );
        return distance <= stationaryThreshold;
      });
      
      if (isStationary) {
        const oldestLocation = recentLocations[recentLocations.length - 1];
        const stationaryTime = Date.now() - oldestLocation.timestamp.getTime();
        
        if (stationaryTime >= stationaryDuration) {
          // Check if we already have an active stop detection emergency
          const existingEmergency = await EmergencyEvent.findOne({
            user: userId,
            type: 'stop_detected',
            status: { $in: ['active', 'acknowledged'] },
            createdAt: {
              $gte: new Date(Date.now() - 15 * 60 * 1000) // Within last 15 minutes
            }
          });
          
          if (existingEmergency) {
            return null; // Already have active emergency
          }
          
          return {
            stationaryDuration: Math.round(stationaryTime / 1000 / 60), // minutes
            threshold: Math.round(stationaryDuration / 1000 / 60)
          };
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error checking stop detection:', error);
      return null;
    }
  }
  
  // Calculate distance between two points (Haversine formula)
  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
  
  // Get location history for user/group
  static async getLocationHistory(groupId, userId, options = {}) {
    try {
      const {
        startDate,
        endDate,
        targetUserId,
        limit = 100
      } = options;
      
      // Verify membership
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      });
      
      if (!membership) {
        throw new Error('You are not a member of this group');
      }
      
      const query = { group: groupId };
      
      if (targetUserId) {
        query.user = targetUserId;
      }
      
      if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = new Date(startDate);
        if (endDate) query.timestamp.$lte = new Date(endDate);
      }
      
      const locations = await LocationHistory.find(query)
        .populate('user', 'name avatar')
        .sort({ timestamp: -1 })
        .limit(limit);
      
      return locations;
    } catch (error) {
      throw new Error(error.message || 'Failed to get location history');
    }
  }
  
  // Clean old location data
  static async cleanOldLocationData(daysToKeep = 30) {
    try {
      const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);
      
      const result = await LocationHistory.deleteMany({
        timestamp: { $lt: cutoffDate }
      });
      
      console.log(`🧹 Cleaned ${result.deletedCount} old location records`);
      
      return {
        deletedCount: result.deletedCount,
        cutoffDate
      };
    } catch (error) {
      console.error('Error cleaning old location data:', error);
      throw new Error('Failed to clean old location data');
    }
  }
}

module.exports = LocationService;