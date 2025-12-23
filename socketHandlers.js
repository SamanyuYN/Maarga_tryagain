const { authenticateSocket } = require('../middleware/auth');
const { Membership, Group, ChatMessage, EmergencyEvent } = require('../models');
const LocationService = require('../services/locationService');

// Store active user connections
const activeUsers = new Map(); // userId -> socket.id

const socketHandlers = (io) => {
  // Authenticate socket connections
  io.use(authenticateSocket);
  
  io.on('connection', (socket) => {
    const userId = socket.userId;
    const userName = socket.user.name;
    
    console.log(`✅ User ${userName} connected (${socket.id})`);
    
    // Store active connection
    activeUsers.set(userId, socket.id);
    
    // Join user to their personal room
    socket.join(`user_${userId}`);
    
    // Update user's online status in all their groups
    updateUserOnlineStatus(userId, true);
    
    // Event: Join group room
    socket.on('join-group', async (data) => {
      try {
        const { groupId } = data;
        
        // Verify membership
        const membership = await Membership.findOne({
          user: userId,
          group: groupId,
          status: 'active'
        }).populate('group');
        
        if (!membership) {
          socket.emit('error', {
            event: 'join-group',
            message: 'You are not a member of this group'
          });
          return;
        }
        
        // Join group room
        socket.join(`group_${groupId}`);
        
        // Update online status for this group
        membership.isOnline = true;
        await membership.save();
        
        // Notify other group members
        socket.to(`group_${groupId}`).emit('member-online', {
          userId,
          user: {
            _id: socket.user._id,
            name: socket.user.name,
            avatar: socket.user.avatar
          },
          timestamp: new Date()
        });
        
        // Send current group locations to the user
        try {
          const locations = await LocationService.getGroupLiveLocations(groupId, userId);
          socket.emit('group-locations', { groupId, locations });
        } catch (error) {
          console.error('Error getting group locations:', error);
        }
        
        // Send acknowledgment
        socket.emit('group-joined', { 
          groupId, 
          groupName: membership.group.name,
          message: `Joined ${membership.group.name}` 
        });
        
        console.log(`📍 User ${userName} joined group ${membership.group.name}`);
        
      } catch (error) {
        console.error('Error joining group:', error);
        socket.emit('error', {
          event: 'join-group',
          message: 'Failed to join group'
        });
      }
    });
    
    // Event: Leave group room
    socket.on('leave-group', async (data) => {
      try {
        const { groupId } = data;
        
        // Leave group room
        socket.leave(`group_${groupId}`);
        
        // Update online status
        const membership = await Membership.findOne({
          user: userId,
          group: groupId,
          status: 'active'
        });
        
        if (membership) {
          membership.isOnline = false;
          await membership.save();
          
          // Notify other group members
          socket.to(`group_${groupId}`).emit('member-offline', {
            userId,
            timestamp: new Date()
          });
        }
        
        socket.emit('group-left', { groupId });
        console.log(`📍 User ${userName} left group ${groupId}`);
        
      } catch (error) {
        console.error('Error leaving group:', error);
        socket.emit('error', {
          event: 'leave-group',
          message: 'Failed to leave group'
        });
      }
    });
    
    // Event: Location update
    socket.on('location-update', async (data) => {
      try {
        const { latitude, longitude, accuracy, speed, heading, altitude, sessionId, batteryLevel } = data;
        
        // Validate location data
        if (typeof latitude !== 'number' || typeof longitude !== 'number') {
          socket.emit('error', {
            event: 'location-update',
            message: 'Invalid location coordinates'
          });
          return;
        }
        
        const locationData = {
          latitude,
          longitude,
          accuracy,
          speed,
          heading,
          altitude,
          sessionId,
          batteryLevel
        };
        
        // Update location and broadcast to groups
        const result = await LocationService.updateUserLocation(userId, locationData, io);
        
        // Check for safety issues in user's groups
        const memberships = await Membership.find({
          user: userId,
          status: 'active'
        });
        
        for (const membership of memberships) {
          const groupId = membership.group;
          
          // Check radius breach
          const radiusBreach = await LocationService.checkRadiusBreach(groupId, userId, locationData);
          if (radiusBreach) {
            // Broadcast radius breach alert
            io.to(`group_${groupId}`).emit('radius-breach', {
              userId,
              user: {
                _id: socket.user._id,
                name: socket.user.name,
                avatar: socket.user.avatar
              },
              emergency: radiusBreach.emergency,
              distance: radiusBreach.distance,
              radiusLimit: radiusBreach.radiusLimit,
              location: locationData,
              timestamp: new Date()
            });
            
            console.log(`⚠️  Radius breach detected for ${userName} in group ${groupId}`);
          }
          
          // Check stop detection
          const stopDetection = await LocationService.checkStopDetection(userId, locationData);
          if (stopDetection) {
            // Send stop detection warning to user
            socket.emit('stop-detected', {
              stationaryDuration: stopDetection.stationaryDuration,
              threshold: stopDetection.threshold,
              location: locationData,
              timestamp: new Date()
            });
            
            console.log(`🛑 Stop detected for ${userName} - ${stopDetection.stationaryDuration} minutes`);
          }
        }
        
        // Acknowledge location update
        socket.emit('location-updated', {
          success: true,
          location: result.location,
          timestamp: new Date()
        });
        
      } catch (error) {
        console.error('Error updating location:', error);
        socket.emit('error', {
          event: 'location-update',
          message: 'Failed to update location'
        });
      }
    });
    
    // Event: SOS Emergency
    socket.on('sos-trigger', async (data) => {
      try {
        const { groupId, message, severity = 'high' } = data;
        
        // Verify membership
        const membership = await Membership.findOne({
          user: userId,
          group: groupId,
          status: 'active'
        });
        
        if (!membership) {
          socket.emit('error', {
            event: 'sos-trigger',
            message: 'You are not a member of this group'
          });
          return;
        }
        
        // Get user's current location
        const user = socket.user;
        const location = user.lastLocation;
        
        if (!location || !location.latitude || !location.longitude) {
          socket.emit('error', {
            event: 'sos-trigger',
            message: 'Location required for SOS'
          });
          return;
        }
        
        // Create emergency event
        const emergency = await EmergencyEvent.create({
          type: 'sos',
          user: userId,
          group: groupId,
          location: {
            type: 'Point',
            coordinates: [location.longitude, location.latitude]
          },
          severity,
          message: message || 'Emergency assistance requested',
          autoGenerated: false,
          metadata: {
            sosDetails: {
              buttonPresses: 1,
              userInput: message
            }
          }
        });
        
        // Create emergency chat message
        await ChatMessage.createEmergencyMessage(groupId, userId, emergency);
        
        // Broadcast to all group members
        io.to(`group_${groupId}`).emit('sos-triggered', {
          emergencyId: emergency._id,
          userId,
          user: {
            _id: user._id,
            name: user.name,
            avatar: user.avatar
          },
          location,
          message: emergency.message,
          severity,
          timestamp: new Date()
        });
        
        // Update group emergency statistics
        const group = await Group.findById(groupId);
        if (group) {
          await group.incrementEmergencyEvents();
        }
        
        socket.emit('sos-sent', {
          emergencyId: emergency._id,
          message: 'SOS sent to group members'
        });
        
        console.log(`🚨 SOS triggered by ${userName} in group ${groupId}`);
        
      } catch (error) {
        console.error('Error triggering SOS:', error);
        socket.emit('error', {
          event: 'sos-trigger',
          message: 'Failed to send SOS'
        });
      }
    });
    
    // Event: Emergency acknowledgment
    socket.on('emergency-acknowledge', async (data) => {
      try {
        const { emergencyId, response } = data;
        
        // Find emergency
        const emergency = await EmergencyEvent.findById(emergencyId);
        if (!emergency) {
          socket.emit('error', {
            event: 'emergency-acknowledge',
            message: 'Emergency not found'
          });
          return;
        }
        
        // Verify user is in the same group
        const membership = await Membership.findOne({
          user: userId,
          group: emergency.group,
          status: 'active'
        });
        
        if (!membership) {
          socket.emit('error', {
            event: 'emergency-acknowledge',
            message: 'You are not authorized to respond to this emergency'
          });
          return;
        }
        
        // Acknowledge emergency
        await emergency.acknowledge(userId, response);
        
        // Broadcast acknowledgment to group
        io.to(`group_${emergency.group}`).emit('emergency-acknowledged', {
          emergencyId,
          responderId: userId,
          responder: {
            _id: socket.user._id,
            name: socket.user.name,
            avatar: socket.user.avatar
          },
          response,
          timestamp: new Date()
        });
        
        socket.emit('emergency-ack-sent', {
          emergencyId,
          response,
          message: 'Response sent'
        });
        
        console.log(`✅ Emergency ${emergencyId} acknowledged by ${userName} with response: ${response}`);
        
      } catch (error) {
        console.error('Error acknowledging emergency:', error);
        socket.emit('error', {
          event: 'emergency-acknowledge',
          message: 'Failed to acknowledge emergency'
        });
      }
    });
    
    // Event: Chat message
    socket.on('chat-message', async (data) => {
      try {
        const { groupId, messageType = 'text', content } = data;
        
        // Verify membership
        const membership = await Membership.findOne({
          user: userId,
          group: groupId,
          status: 'active'
        });
        
        if (!membership) {
          socket.emit('error', {
            event: 'chat-message',
            message: 'You are not a member of this group'
          });
          return;
        }
        
        // Create chat message
        const message = await ChatMessage.create({
          group: groupId,
          sender: userId,
          messageType,
          content: {
            text: content.text,
            location: content.location,
            voice: content.voice
          },
          mentions: content.mentions || [],
          priority: content.priority || 'normal'
        });
        
        // Populate sender info
        await message.populate('sender', 'name avatar');
        
        // Broadcast to group
        io.to(`group_${groupId}`).emit('chat-message', {
          messageId: message._id,
          groupId,
          sender: message.sender,
          messageType: message.messageType,
          content: message.content,
          mentions: message.mentions,
          priority: message.priority,
          timestamp: message.createdAt
        });
        
        console.log(`💬 Chat message from ${userName} in group ${groupId}`);
        
      } catch (error) {
        console.error('Error sending chat message:', error);
        socket.emit('error', {
          event: 'chat-message',
          message: 'Failed to send message'
        });
      }
    });
    
    // Event: Stop detection response
    socket.on('stop-response', async (data) => {
      try {
        const { status, message } = data; // status: 'ok', 'need_help'
        
        if (status === 'need_help') {
          // Trigger automatic SOS for all user's groups
          const memberships = await Membership.find({
            user: userId,
            status: 'active'
          });
          
          for (const membership of memberships) {
            const groupId = membership.group;
            
            // Create emergency event
            const emergency = await EmergencyEvent.create({
              type: 'stop_detected',
              user: userId,
              group: groupId,
              location: {
                type: 'Point',
                coordinates: [socket.user.lastLocation.longitude, socket.user.lastLocation.latitude]
              },
              severity: 'high',
              message: message || 'Rider needs assistance after being stationary',
              autoGenerated: true,
              metadata: {
                stopDetection: {
                  userResponse: 'need_help',
                  userMessage: message
                }
              }
            });
            
            // Broadcast to group
            io.to(`group_${groupId}`).emit('stop-emergency', {
              emergencyId: emergency._id,
              userId,
              user: {
                _id: socket.user._id,
                name: socket.user.name,
                avatar: socket.user.avatar
              },
              location: socket.user.lastLocation,
              message: emergency.message,
              timestamp: new Date()
            });
          }
        }
        
        socket.emit('stop-response-received', {
          status,
          message: status === 'ok' ? 'Status acknowledged' : 'Help request sent to group'
        });
        
        console.log(`🛑 Stop detection response from ${userName}: ${status}`);
        
      } catch (error) {
        console.error('Error handling stop response:', error);
        socket.emit('error', {
          event: 'stop-response',
          message: 'Failed to process response'
        });
      }
    });
    
    // Event: Heartbeat/Ping
    socket.on('ping', (data) => {
      socket.emit('pong', { timestamp: new Date(), ...data });
    });
    
    // Handle disconnection
    socket.on('disconnect', async () => {
      console.log(`❌ User ${userName} disconnected`);
      
      // Remove from active users
      activeUsers.delete(userId);
      
      // Update offline status in all groups
      await updateUserOnlineStatus(userId, false);
      
      // Notify group members
      try {
        const memberships = await Membership.find({
          user: userId,
          status: 'active'
        });
        
        for (const membership of memberships) {
          io.to(`group_${membership.group}`).emit('member-offline', {
            userId,
            timestamp: new Date()
          });
        }
      } catch (error) {
        console.error('Error updating offline status:', error);
      }
    });
  });
  
  // Helper function to update user's online status
  async function updateUserOnlineStatus(userId, isOnline) {
    try {
      await Membership.updateMany(
        { user: userId, status: 'active' },
        { 
          isOnline, 
          ...(isOnline && { lastActiveAt: new Date() })
        }
      );
    } catch (error) {
      console.error('Error updating online status:', error);
    }
  }
  
  // Periodic cleanup function
  setInterval(async () => {
    try {
      // Clean up stale online statuses
      const staleThreshold = new Date(Date.now() - 5 * 60 * 1000); // 5 minutes
      
      await Membership.updateMany(
        {
          isOnline: true,
          lastActiveAt: { $lt: staleThreshold }
        },
        { isOnline: false }
      );
    } catch (error) {
      console.error('Error in periodic cleanup:', error);
    }
  }, 60000); // Run every minute
};

module.exports = socketHandlers;