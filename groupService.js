const { Group, Membership, User, ChatMessage } = require('../models');

class GroupService {
  // Create a new group
  static async createGroup(userId, groupData) {
    try {
      const { name, description, maxMembers, safetyConfig } = groupData;
      
      // Create group
      const group = new Group({
        name,
        description,
        admin: userId,
        maxMembers: maxMembers || 20,
        safetyConfig: {
          radiusLimitMeters: safetyConfig?.radiusLimitMeters || 500,
          stopDetectionMinutes: safetyConfig?.stopDetectionMinutes || 5,
          locationUpdateIntervalMs: safetyConfig?.locationUpdateIntervalMs || 5000
        }
      });
      
      await group.save();
      
      // Create admin membership
      const membership = new Membership({
        user: userId,
        group: group._id,
        role: 'admin',
        status: 'active'
      });
      
      await membership.save();
      
      // Create welcome message
      await ChatMessage.createSystemMessage(
        group._id,
        'group_created',
        { 
          groupName: group.name,
          adminName: (await User.findById(userId)).name
        }
      );
      
      return await this.getGroupById(group._id, userId);
    } catch (error) {
      throw new Error(error.message || 'Failed to create group');
    }
  }
  
  // Join group by invite code
  static async joinGroup(userId, inviteCode) {
    try {
      // Find group by invite code
      const group = await Group.findByInviteCode(inviteCode);
      if (!group) {
        throw new Error('Invalid invite code');
      }
      
      // Check if group can accept new members
      const canJoin = await group.canUserJoin();
      if (!canJoin) {
        throw new Error('Group is full');
      }
      
      // Check if user is already a member
      const existingMembership = await Membership.findOne({
        user: userId,
        group: group._id
      });
      
      if (existingMembership) {
        if (existingMembership.status === 'active') {
          throw new Error('You are already a member of this group');
        } else if (existingMembership.status === 'banned') {
          throw new Error('You are banned from this group');
        } else {
          // Rejoin if previously left
          existingMembership.status = 'active';
          existingMembership.joinedAt = new Date();
          existingMembership.leftAt = null;
          await existingMembership.save();
        }
      } else {
        // Create new membership
        const membership = new Membership({
          user: userId,
          group: group._id,
          role: 'member',
          status: 'active'
        });
        
        await membership.save();
      }
      
      // Create join message
      const user = await User.findById(userId);
      await ChatMessage.createSystemMessage(
        group._id,
        'user_joined',
        { 
          userName: user.name,
          userId: user._id
        }
      );
      
      return await this.getGroupById(group._id, userId);
    } catch (error) {
      throw new Error(error.message || 'Failed to join group');
    }
  }
  
  // Leave group
  static async leaveGroup(userId, groupId) {
    try {
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      }).populate('group');
      
      if (!membership) {
        throw new Error('You are not a member of this group');
      }
      
      const group = membership.group;
      
      // Check if user is admin
      if (membership.role === 'admin') {
        // Transfer admin to another member or delete group
        const otherMembers = await Membership.find({
          group: groupId,
          user: { $ne: userId },
          status: 'active'
        }).populate('user', 'name');
        
        if (otherMembers.length > 0) {
          // Transfer admin to first other member
          const newAdmin = otherMembers[0];
          await newAdmin.promoteToAdmin();
          
          // Update group admin
          group.admin = newAdmin.user._id;
          await group.save();
        } else {
          // No other members, deactivate group
          group.isActive = false;
          await group.save();
        }
      }
      
      // Leave group
      await membership.leave();
      
      // Create leave message
      const user = await User.findById(userId);
      await ChatMessage.createSystemMessage(
        groupId,
        'user_left',
        { 
          userName: user.name,
          userId: user._id
        }
      );
      
      return { message: 'Left group successfully' };
    } catch (error) {
      throw new Error(error.message || 'Failed to leave group');
    }
  }
  
  // Get user's groups
  static async getUserGroups(userId) {
    try {
      const memberships = await Membership.findActiveForUser(userId);
      
      const groupsWithStats = await Promise.all(
        memberships.map(async (membership) => {
          const group = membership.group;
          const memberCount = await Membership.countDocuments({
            group: group._id,
            status: 'active'
          });
          
          const unreadMessages = await ChatMessage.getUnreadCount(group._id, userId);
          
          return {
            ...group.toJSON(),
            memberCount,
            unreadMessages,
            userRole: membership.role,
            joinedAt: membership.joinedAt
          };
        })
      );
      
      return groupsWithStats;
    } catch (error) {
      throw new Error(error.message || 'Failed to get user groups');
    }
  }
  
  // Get group by ID
  static async getGroupById(groupId, userId) {
    try {
      // Check membership
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      });
      
      if (!membership) {
        throw new Error('You are not a member of this group');
      }
      
      // Get group with populated admin
      const group = await Group.findById(groupId)
        .populate('admin', 'name email avatar');
      
      if (!group || !group.isActive) {
        throw new Error('Group not found');
      }
      
      // Get active members
      const members = await Membership.findActiveInGroup(groupId);
      
      // Get member count
      const memberCount = members.length;
      
      // Get unread messages count
      const unreadMessages = await ChatMessage.getUnreadCount(groupId, userId);
      
      return {
        ...group.toJSON(),
        members: members.map(m => ({
          ...m.user.toJSON(),
          role: m.role,
          joinedAt: m.joinedAt,
          isOnline: m.isOnline,
          lastActiveAt: m.lastActiveAt
        })),
        memberCount,
        unreadMessages,
        userRole: membership.role,
        userJoinedAt: membership.joinedAt
      };
    } catch (error) {
      throw new Error(error.message || 'Failed to get group details');
    }
  }
  
  // Update group settings (admin only)
  static async updateGroup(groupId, userId, updateData) {
    try {
      // Check if user is admin
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        role: 'admin',
        status: 'active'
      });
      
      if (!membership) {
        throw new Error('Only group admin can update settings');
      }
      
      const group = await Group.findById(groupId);
      if (!group || !group.isActive) {
        throw new Error('Group not found');
      }
      
      // Update allowed fields
      const allowedUpdates = ['name', 'description', 'maxMembers', 'safetyConfig'];
      const updates = {};
      
      Object.keys(updateData).forEach(key => {
        if (allowedUpdates.includes(key)) {
          updates[key] = updateData[key];
        }
      });
      
      Object.assign(group, updates);
      await group.save();
      
      // Create update message
      await ChatMessage.createSystemMessage(
        groupId,
        'group_settings_changed',
        { 
          updatedBy: (await User.findById(userId)).name,
          changes: Object.keys(updates)
        }
      );
      
      return await this.getGroupById(groupId, userId);
    } catch (error) {
      throw new Error(error.message || 'Failed to update group');
    }
  }
  
  // Kick member (admin only)
  static async kickMember(groupId, adminUserId, targetUserId) {
    try {
      // Check if requester is admin
      const adminMembership = await Membership.findOne({
        user: adminUserId,
        group: groupId,
        role: 'admin',
        status: 'active'
      });
      
      if (!adminMembership) {
        throw new Error('Only group admin can kick members');
      }
      
      // Check target membership
      const targetMembership = await Membership.findOne({
        user: targetUserId,
        group: groupId,
        status: 'active'
      });
      
      if (!targetMembership) {
        throw new Error('User is not a member of this group');
      }
      
      if (targetMembership.role === 'admin') {
        throw new Error('Cannot kick group admin');
      }
      
      // Kick member
      targetMembership.status = 'kicked';
      targetMembership.leftAt = new Date();
      await targetMembership.save();
      
      // Create kick message
      const targetUser = await User.findById(targetUserId);
      const adminUser = await User.findById(adminUserId);
      
      await ChatMessage.createSystemMessage(
        groupId,
        'user_kicked',
        { 
          kickedUser: targetUser.name,
          kickedBy: adminUser.name
        }
      );
      
      return { message: 'Member kicked successfully' };
    } catch (error) {
      throw new Error(error.message || 'Failed to kick member');
    }
  }
  
  // Promote member to admin (current admin only)
  static async promoteMember(groupId, adminUserId, targetUserId) {
    try {
      // Check if requester is admin
      const adminMembership = await Membership.findOne({
        user: adminUserId,
        group: groupId,
        role: 'admin',
        status: 'active'
      });
      
      if (!adminMembership) {
        throw new Error('Only group admin can promote members');
      }
      
      // Check target membership
      const targetMembership = await Membership.findOne({
        user: targetUserId,
        group: groupId,
        status: 'active'
      });
      
      if (!targetMembership) {
        throw new Error('User is not a member of this group');
      }
      
      // Promote member
      await targetMembership.promoteToAdmin();
      
      // Update group admin
      const group = await Group.findById(groupId);
      group.admin = targetUserId;
      await group.save();
      
      // Create promotion message
      const targetUser = await User.findById(targetUserId);
      const adminUser = await User.findById(adminUserId);
      
      await ChatMessage.createSystemMessage(
        groupId,
        'admin_changed',
        { 
          newAdmin: targetUser.name,
          previousAdmin: adminUser.name
        }
      );
      
      return { message: 'Member promoted to admin successfully' };
    } catch (error) {
      throw new Error(error.message || 'Failed to promote member');
    }
  }
  
  // Get group statistics
  static async getGroupStatistics(groupId, userId) {
    try {
      // Check membership
      const membership = await Membership.findOne({
        user: userId,
        group: groupId,
        status: 'active'
      });
      
      if (!membership) {
        throw new Error('You are not a member of this group');
      }
      
      const group = await Group.findById(groupId);
      if (!group) {
        throw new Error('Group not found');
      }
      
      // Get various statistics
      const totalMembers = await Membership.countDocuments({
        group: groupId,
        status: 'active'
      });
      
      const onlineMembers = await Membership.countDocuments({
        group: groupId,
        status: 'active',
        isOnline: true
      });
      
      const totalMessages = await ChatMessage.countDocuments({
        group: groupId
      });
      
      const { EmergencyEvent } = require('../models');
      const totalEmergencies = await EmergencyEvent.countDocuments({
        group: groupId
      });
      
      const activeEmergencies = await EmergencyEvent.countDocuments({
        group: groupId,
        status: { $in: ['active', 'acknowledged'] }
      });
      
      return {
        groupInfo: {
          name: group.name,
          createdAt: group.createdAt,
          totalRides: group.statistics.totalRides,
          totalDistance: group.statistics.totalDistance
        },
        members: {
          total: totalMembers,
          online: onlineMembers,
          maxCapacity: group.maxMembers
        },
        activity: {
          totalMessages,
          totalEmergencies,
          activeEmergencies
        },
        safetyConfig: group.safetyConfig
      };
    } catch (error) {
      throw new Error(error.message || 'Failed to get group statistics');
    }
  }
  
  // Search groups (for discovery - limited info)
  static async searchGroups(searchQuery, limit = 10) {
    try {
      const groups = await Group.find({
        $and: [
          { isActive: true },
          {
            $or: [
              { name: { $regex: searchQuery, $options: 'i' } },
              { description: { $regex: searchQuery, $options: 'i' } }
            ]
          }
        ]
      })
      .populate('admin', 'name')
      .limit(limit)
      .select('name description createdAt maxMembers');
      
      // Add member count to each group
      const groupsWithMemberCount = await Promise.all(
        groups.map(async (group) => {
          const memberCount = await Membership.countDocuments({
            group: group._id,
            status: 'active'
          });
          
          return {
            ...group.toJSON(),
            memberCount,
            canJoin: memberCount < group.maxMembers
          };
        })
      );
      
      return groupsWithMemberCount;
    } catch (error) {
      throw new Error(error.message || 'Failed to search groups');
    }
  }
}

module.exports = GroupService;