const mongoose = require('mongoose');

const membershipSchema = new mongoose.Schema({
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
  role: {
    type: String,
    enum: ['admin', 'member'],
    default: 'member'
  },
  status: {
    type: String,
    enum: ['active', 'left', 'kicked', 'banned'],
    default: 'active'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  leftAt: {
    type: Date,
    default: null
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  lastActiveAt: {
    type: Date,
    default: Date.now
  },
  permissions: {
    canInviteOthers: {
      type: Boolean,
      default: false
    },
    canKickMembers: {
      type: Boolean,
      default: false
    },
    canModifyGroupSettings: {
      type: Boolean,
      default: false
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// Compound index to ensure one membership per user per group
membershipSchema.index({ user: 1, group: 1 }, { unique: true });

// Index for queries
membershipSchema.index({ group: 1, status: 1 });
membershipSchema.index({ user: 1, status: 1 });
membershipSchema.index({ isOnline: 1 });

// Virtual for duration in group
membershipSchema.virtual('durationInGroup').get(function() {
  const endDate = this.leftAt || new Date();
  return Math.floor((endDate - this.joinedAt) / (1000 * 60 * 60 * 24)); // days
});

// Pre-save middleware to set admin permissions
membershipSchema.pre('save', function(next) {
  if (this.role === 'admin') {
    this.permissions = {
      canInviteOthers: true,
      canKickMembers: true,
      canModifyGroupSettings: true
    };
  }
  next();
});

// Static method to find active memberships for user
membershipSchema.statics.findActiveForUser = function(userId) {
  return this.find({
    user: userId,
    status: 'active'
  }).populate('group', 'name description inviteCode safetyConfig');
};

// Static method to find active members of group
membershipSchema.statics.findActiveInGroup = function(groupId) {
  return this.find({
    group: groupId,
    status: 'active'
  }).populate('user', 'name email avatar lastLocation');
};

// Instance method to leave group
membershipSchema.methods.leave = function() {
  this.status = 'left';
  this.leftAt = new Date();
  this.isOnline = false;
  return this.save();
};

// Instance method to update online status
membershipSchema.methods.updateOnlineStatus = function(isOnline) {
  this.isOnline = isOnline;
  if (isOnline) {
    this.lastActiveAt = new Date();
  }
  return this.save();
};

// Instance method to promote to admin (only one admin per group)
membershipSchema.methods.promoteToAdmin = async function() {
  // Remove admin role from current admin
  await this.constructor.updateOne(
    { group: this.group, role: 'admin' },
    { role: 'member', permissions: { canInviteOthers: false, canKickMembers: false, canModifyGroupSettings: false } }
  );
  
  // Make this user admin
  this.role = 'admin';
  return this.save();
};

module.exports = mongoose.model('Membership', membershipSchema);