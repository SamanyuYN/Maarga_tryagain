const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  messageType: {
    type: String,
    enum: ['text', 'location', 'emergency', 'system', 'voice'],
    default: 'text'
  },
  content: {
    text: {
      type: String,
      trim: true,
      maxLength: [1000, 'Message cannot exceed 1000 characters']
    },
    location: {
      latitude: Number,
      longitude: Number,
      address: String,
      placeName: String
    },
    emergency: {
      eventId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'EmergencyEvent'
      },
      emergencyType: String
    },
    system: {
      action: {
        type: String,
        enum: ['user_joined', 'user_left', 'group_settings_changed', 'emergency_resolved']
      },
      data: mongoose.Schema.Types.Mixed
    },
    voice: {
      duration: Number, // in seconds
      audioUrl: String, // URL to audio file
      transcription: String // Optional transcription
    }
  },
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: Date,
  originalContent: String, // Store original content if edited
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ChatMessage'
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  mentions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  priority: {
    type: String,
    enum: ['normal', 'high', 'urgent'],
    default: 'normal'
  },
  metadata: {
    deviceInfo: {
      platform: String,
      userAgent: String,
      batteryLevel: Number
    },
    locationContext: {
      speed: Number,
      accuracy: Number,
      heading: Number
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// Indexes
chatMessageSchema.index({ group: 1, createdAt: -1 });
chatMessageSchema.index({ sender: 1, createdAt: -1 });
chatMessageSchema.index({ messageType: 1, group: 1 });
chatMessageSchema.index({ 'mentions': 1 });
chatMessageSchema.index({ 'content.emergency.eventId': 1 });

// TTL index - messages expire after 90 days
chatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90 days

// Virtual for unread count by user
chatMessageSchema.virtual('isReadByUser').get(function() {
  // This will be set dynamically in queries
  return this._isReadByUser || false;
});

// Static method to get recent messages for group
chatMessageSchema.statics.getRecentForGroup = function(groupId, limit = 50, beforeTimestamp = null) {
  const query = { group: groupId };
  
  if (beforeTimestamp) {
    query.createdAt = { $lt: new Date(beforeTimestamp) };
  }
  
  return this.find(query)
    .populate('sender', 'name avatar')
    .populate('replyTo', 'content.text sender')
    .sort({ createdAt: -1 })
    .limit(limit);
};

// Static method to get unread count for user in group
chatMessageSchema.statics.getUnreadCount = function(groupId, userId) {
  return this.countDocuments({
    group: groupId,
    sender: { $ne: userId },
    'readBy.user': { $ne: userId }
  });
};

// Static method to mark messages as read
chatMessageSchema.statics.markAsReadByUser = function(groupId, userId, upToTimestamp = null) {
  const query = {
    group: groupId,
    sender: { $ne: userId },
    'readBy.user': { $ne: userId }
  };
  
  if (upToTimestamp) {
    query.createdAt = { $lte: new Date(upToTimestamp) };
  }
  
  return this.updateMany(query, {
    $push: {
      readBy: {
        user: userId,
        readAt: new Date()
      }
    }
  });
};

// Static method to create system message
chatMessageSchema.statics.createSystemMessage = function(groupId, action, data) {
  return this.create({
    group: groupId,
    sender: null, // System messages have no sender
    messageType: 'system',
    content: {
      system: {
        action,
        data
      }
    },
    priority: 'normal'
  });
};

// Static method to create emergency message
chatMessageSchema.statics.createEmergencyMessage = function(groupId, senderId, emergencyEvent) {
  return this.create({
    group: groupId,
    sender: senderId,
    messageType: 'emergency',
    content: {
      emergency: {
        eventId: emergencyEvent._id,
        emergencyType: emergencyEvent.type
      },
      text: `🚨 EMERGENCY: ${emergencyEvent.message}`
    },
    priority: 'urgent'
  });
};

// Instance method to edit message
chatMessageSchema.methods.editContent = function(newContent) {
  if (this.messageType !== 'text') {
    throw new Error('Only text messages can be edited');
  }
  
  this.originalContent = this.content.text;
  this.content.text = newContent;
  this.isEdited = true;
  this.editedAt = new Date();
  
  return this.save();
};

// Instance method to add mention
chatMessageSchema.methods.addMention = function(userId) {
  if (!this.mentions.includes(userId)) {
    this.mentions.push(userId);
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to check if user can edit
chatMessageSchema.methods.canUserEdit = function(userId) {
  if (!this.sender) return false; // System messages can't be edited
  
  const isOwner = this.sender.toString() === userId.toString();
  const isRecent = (Date.now() - this.createdAt.getTime()) < (15 * 60 * 1000); // 15 minutes
  const isTextMessage = this.messageType === 'text';
  
  return isOwner && isRecent && isTextMessage;
};

// Instance method to get formatted content
chatMessageSchema.methods.getFormattedContent = function() {
  switch (this.messageType) {
    case 'text':
      return this.content.text;
    
    case 'location':
      return `📍 Location: ${this.content.location.placeName || 'Shared location'}`;
    
    case 'emergency':
      return `🚨 EMERGENCY: ${this.content.text}`;
    
    case 'system':
      const { action, data } = this.content.system;
      switch (action) {
        case 'user_joined':
          return `${data.userName} joined the group`;
        case 'user_left':
          return `${data.userName} left the group`;
        case 'group_settings_changed':
          return `Group settings were updated`;
        case 'emergency_resolved':
          return `Emergency has been resolved`;
        default:
          return 'System notification';
      }
    
    case 'voice':
      return `🎤 Voice message (${this.content.voice.duration}s)`;
    
    default:
      return 'Message';
  }
};

// Pre-save middleware to validate content based on type
chatMessageSchema.pre('save', function(next) {
  if (this.isNew) {
    switch (this.messageType) {
      case 'text':
        if (!this.content.text || this.content.text.trim() === '') {
          return next(new Error('Text messages must have content'));
        }
        break;
      
      case 'location':
        if (!this.content.location || !this.content.location.latitude || !this.content.location.longitude) {
          return next(new Error('Location messages must have coordinates'));
        }
        break;
      
      case 'emergency':
        if (!this.content.emergency || !this.content.emergency.eventId) {
          return next(new Error('Emergency messages must reference an emergency event'));
        }
        break;
      
      case 'system':
        if (!this.content.system || !this.content.system.action) {
          return next(new Error('System messages must have an action'));
        }
        break;
    }
  }
  next();
});

module.exports = mongoose.model('ChatMessage', chatMessageSchema);