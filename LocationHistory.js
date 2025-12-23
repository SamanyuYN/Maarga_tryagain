const mongoose = require('mongoose');

const locationHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: function(coordinates) {
          return coordinates.length === 2 && 
                 coordinates[0] >= -180 && coordinates[0] <= 180 && // longitude
                 coordinates[1] >= -90 && coordinates[1] <= 90;     // latitude
        },
        message: 'Invalid coordinates format'
      }
    }
  },
  accuracy: {
    type: Number,
    min: 0,
    max: 10000 // meters
  },
  speed: {
    type: Number,
    min: 0,
    max: 300 // km/h (reasonable max for motorcycles)
  },
  heading: {
    type: Number,
    min: 0,
    max: 360 // degrees
  },
  altitude: {
    type: Number
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  },
  sessionId: {
    type: String,
    required: true // To group locations by riding session
  },
  batteryLevel: {
    type: Number,
    min: 0,
    max: 100
  },
  isStationary: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// 2dsphere index for geospatial queries
locationHistorySchema.index({ location: '2dsphere' });

// Compound indexes for efficient queries
locationHistorySchema.index({ user: 1, group: 1, timestamp: -1 });
locationHistorySchema.index({ group: 1, timestamp: -1 });
locationHistorySchema.index({ sessionId: 1, timestamp: 1 });
locationHistorySchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 }); // 30 days TTL

// Virtual for latitude
locationHistorySchema.virtual('latitude').get(function() {
  return this.location.coordinates[1];
});

// Virtual for longitude  
locationHistorySchema.virtual('longitude').get(function() {
  return this.location.coordinates[0];
});

// Static method to find locations within radius
locationHistorySchema.statics.findWithinRadius = function(centerLat, centerLng, radiusMeters, groupId, timeLimit) {
  const query = {
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [centerLng, centerLat]
        },
        $maxDistance: radiusMeters
      }
    }
  };
  
  if (groupId) query.group = groupId;
  if (timeLimit) query.timestamp = { $gte: new Date(Date.now() - timeLimit) };
  
  return this.find(query);
};

// Static method to get latest locations for group
locationHistorySchema.statics.getLatestForGroup = function(groupId, limit = 50) {
  return this.aggregate([
    { $match: { group: mongoose.Types.ObjectId(groupId) } },
    { $sort: { user: 1, timestamp: -1 } },
    { $group: {
      _id: '$user',
      latestLocation: { $first: '$$ROOT' }
    }},
    { $replaceRoot: { newRoot: '$latestLocation' } },
    { $limit: limit },
    { $lookup: {
      from: 'users',
      localField: 'user',
      foreignField: '_id',
      as: 'user'
    }},
    { $unwind: '$user' }
  ]);
};

// Static method to calculate distance traveled in session
locationHistorySchema.statics.calculateSessionDistance = async function(sessionId) {
  const locations = await this.find({ sessionId }).sort({ timestamp: 1 });
  
  if (locations.length < 2) return 0;
  
  let totalDistance = 0;
  for (let i = 1; i < locations.length; i++) {
    const prev = locations[i - 1];
    const curr = locations[i];
    
    // Haversine formula for distance calculation
    const R = 6371; // Earth's radius in kilometers
    const dLat = (curr.latitude - prev.latitude) * Math.PI / 180;
    const dLon = (curr.longitude - prev.longitude) * Math.PI / 180;
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(prev.latitude * Math.PI / 180) * Math.cos(curr.latitude * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    totalDistance += distance;
  }
  
  return totalDistance;
};

// Instance method to check if location is stationary
locationHistorySchema.methods.isLocationStationary = async function(thresholdMeters = 10) {
  const recentLocations = await this.constructor.find({
    user: this.user,
    timestamp: { 
      $gte: new Date(this.timestamp.getTime() - 5 * 60 * 1000), // Last 5 minutes
      $lt: this.timestamp
    }
  }).sort({ timestamp: -1 }).limit(5);
  
  if (recentLocations.length === 0) return false;
  
  // Check if all recent locations are within threshold
  return recentLocations.every(loc => {
    const distance = this.calculateDistance(loc.latitude, loc.longitude);
    return distance <= thresholdMeters;
  });
};

// Instance method to calculate distance from another point
locationHistorySchema.methods.calculateDistance = function(lat2, lon2) {
  const R = 6371000; // Earth's radius in meters
  const lat1 = this.latitude;
  const lon1 = this.longitude;
  
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in meters
};

module.exports = mongoose.model('LocationHistory', locationHistorySchema);