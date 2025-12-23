const cron = require('node-cron');
const EmergencyService = require('../services/emergencyService');
const LocationService = require('../services/locationService');
const AuthService = require('../services/authService');

// Background job scheduler for safety and maintenance tasks
class SchedulerService {
  
  // Initialize all scheduled jobs
  static initializeJobs() {
    console.log('🕒 Initializing scheduled jobs...');
    
    // Auto-escalate unacknowledged emergencies every 2 minutes
    cron.schedule('*/2 * * * *', async () => {
      try {
        const result = await EmergencyService.autoEscalateEmergencies();
        if (result.escalatedCount > 0) {
          console.log(`⚡ Auto-escalated ${result.escalatedCount} emergencies`);
        }
      } catch (error) {
        console.error('Error in emergency escalation job:', error);
      }
    });
    
    // Clean old location data daily at 2 AM
    cron.schedule('0 2 * * *', async () => {
      try {
        const result = await LocationService.cleanOldLocationData(30); // Keep 30 days
        console.log(`🧹 Cleaned ${result.deletedCount} old location records`);
      } catch (error) {
        console.error('Error in location cleanup job:', error);
      }
    });
    
    // Clean expired refresh tokens daily at 3 AM
    cron.schedule('0 3 * * *', async () => {
      try {
        const result = await AuthService.cleanupInactiveData();
        console.log(`🔑 Cleaned expired tokens for ${result.cleanedUsers} users`);
      } catch (error) {
        console.error('Error in token cleanup job:', error);
      }
    });
    
    // Health check and statistics logging every hour
    cron.schedule('0 * * * *', async () => {
      try {
        await this.logSystemHealth();
      } catch (error) {
        console.error('Error in health check job:', error);
      }
    });
    
    console.log('✅ All scheduled jobs initialized successfully');
  }
  
  // Log system health and statistics
  static async logSystemHealth() {
    try {
      const { User, Group, Membership, EmergencyEvent, LocationHistory } = require('../models');
      
      // Get basic counts
      const totalUsers = await User.countDocuments({ isActive: true });
      const totalGroups = await Group.countDocuments({ isActive: true });
      const onlineMembers = await Membership.countDocuments({ 
        status: 'active', 
        isOnline: true 
      });
      const activeEmergencies = await EmergencyEvent.countDocuments({
        status: { $in: ['active', 'acknowledged'] }
      });
      
      // Get recent activity (last hour)
      const lastHour = new Date(Date.now() - 60 * 60 * 1000);
      const recentLocations = await LocationHistory.countDocuments({
        timestamp: { $gte: lastHour }
      });
      const recentEmergencies = await EmergencyEvent.countDocuments({
        createdAt: { $gte: lastHour }
      });
      
      const healthStats = {
        timestamp: new Date().toISOString(),
        users: {
          total: totalUsers,
          online: onlineMembers
        },
        groups: {
          total: totalGroups
        },
        emergencies: {
          active: activeEmergencies,
          recentHour: recentEmergencies
        },
        locations: {
          recentHour: recentLocations
        },
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
        },
        uptime: Math.round(process.uptime() / 3600 * 100) / 100 // hours
      };
      
      console.log('📊 System Health:', JSON.stringify(healthStats, null, 2));
      
      // Alert if concerning metrics
      if (activeEmergencies > 10) {
        console.warn('⚠️  High number of active emergencies:', activeEmergencies);
      }
      
      if (healthStats.memory.used > 500) {
        console.warn('⚠️  High memory usage:', healthStats.memory.used, 'MB');
      }
      
      return healthStats;
    } catch (error) {
      console.error('Error getting system health:', error);
      return null;
    }
  }
  
  // Manual cleanup function (for admin use)
  static async performManualCleanup() {
    try {
      console.log('🧹 Starting manual cleanup...');
      
      const results = {
        locationsCleaned: 0,
        tokensCleaned: 0,
        emergenciesEscalated: 0
      };
      
      // Clean old locations
      try {
        const locationResult = await LocationService.cleanOldLocationData(30);
        results.locationsCleaned = locationResult.deletedCount;
      } catch (error) {
        console.error('Error cleaning locations:', error);
      }
      
      // Clean expired tokens
      try {
        const tokenResult = await AuthService.cleanupInactiveData();
        results.tokensCleaned = tokenResult.cleanedUsers;
      } catch (error) {
        console.error('Error cleaning tokens:', error);
      }
      
      // Escalate emergencies
      try {
        const emergencyResult = await EmergencyService.autoEscalateEmergencies();
        results.emergenciesEscalated = emergencyResult.escalatedCount;
      } catch (error) {
        console.error('Error escalating emergencies:', error);
      }
      
      console.log('✅ Manual cleanup completed:', results);
      return results;
    } catch (error) {
      console.error('Error in manual cleanup:', error);
      throw new Error('Manual cleanup failed');
    }
  }
  
  // Stop all scheduled jobs (for graceful shutdown)
  static stopAllJobs() {
    console.log('🛑 Stopping all scheduled jobs...');
    cron.getTasks().forEach((task, name) => {
      task.destroy();
    });
    console.log('✅ All scheduled jobs stopped');
  }
}

module.exports = SchedulerService;