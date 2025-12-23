const mongoose = require('mongoose');
const crypto = require('crypto');

const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Group name is required'],
    trim: true,
    minLength: [3, 'Group name must be at least 3 characters'],
    maxLength: [50, 'Group name cannot exceed 50 characters']
  },
  description: {
    type: String,
    trim: true,
    maxLength: [200, 'Description cannot exceed 200 characters']
  },
  inviteCode: {
    type: String,
    unique: true,
    required: true,
    uppercase: true,
    minLength: 6,
    maxLength: 6
  },
  admin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  maxMembers: {
    type: Number,
    default: 20,
    min: [2, 'Group must allow at least 2 members'],
    max: [50, 'Group cannot exceed 50 members']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  safetyConfig: {
    radiusLimitMeters: {
      type: Number,
      default: 500,
      min: [100, 'Radius must be at least 100 meters'],
      max: [2000, 'Radius cannot exceed 2000 meters']
    },
    stopDetectionMinutes: {
      type: Number,
      default: 5,
      min: [1, 'Stop detection must be at least 1 minute'],
      max: [30, 'Stop detection cannot exceed 30 minutes']
    },
    locationUpdateIntervalMs: {
      type: Number,
      default: 5000,
      min: [1000, 'Update interval must be at least 1 second'],
      max: [30000, 'Update interval cannot exceed 30 seconds']
    }
  },
  statistics: {
    totalRides: {
      type: Number,
      default: 0
    },
    totalDistance: {
      type: Number,
      default: 0 // in kilometers
    },
    emergencyEvents: {
      type: Number,
      default: 0
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// Virtual for member count
groupSchema.virtual('memberCount', {
  ref: 'Membership',
  localField: '_id',
  foreignField: 'group',
  count: true,
  match: { status: 'active' }
});

// Virtual for active members
groupSchema.virtual('members', {
  ref: 'Membership',
  localField: '_id',
  foreignField: 'group',
  match: { status: 'active' }
});

// Index for faster lookups (inviteCode already has unique index from schema)
groupSchema.index({ admin: 1 });
groupSchema.index({ isActive: 1 });

// Generate unique invite code before saving
groupSchema.pre('save', async function(next) {
  if (this.isNew) {
    let code;
    let codeExists = true;
    
    while (codeExists) {
      code = crypto.randomBytes(3).toString('hex').toUpperCase();
      const existingGroup = await this.constructor.findOne({ inviteCode: code });
      codeExists = !!existingGroup;
    }
    
    this.inviteCode = code;
  }
  next();
});

// Static method to find by invite code
groupSchema.statics.findByInviteCode = function(code) {
  return this.findOne({ 
    inviteCode: code.toUpperCase(), 
    isActive: true 
  }).populate('admin', 'name email');
};

// Instance method to check if user can join
groupSchema.methods.canUserJoin = async function() {
  const Membership = mongoose.model('Membership');
  const activeMembers = await Membership.countDocuments({
    group: this._id,
    status: 'active'
  });
  
  return activeMembers < this.maxMembers;
};

// Instance method to increment statistics
groupSchema.methods.incrementEmergencyEvents = function() {
  this.statistics.emergencyEvents += 1;
  return this.save();
};

module.exports = mongoose.model('Group', groupSchema);