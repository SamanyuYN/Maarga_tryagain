const { User } = require('../models');
const { 
  generateTokens, 
  validateRefreshToken, 
  cleanExpiredTokens 
} = require('../middleware/auth');

class AuthService {
  // Register new user
  static async registerUser(userData) {
    try {
      const { name, email, password, phone } = userData;
      
      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        throw new Error('User already exists with this email');
      }
      
      // Create new user
      const user = new User({
        name,
        email,
        password,
        phone
      });
      
      await user.save();
      
      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user._id);
      
      // Save refresh token to user
      user.refreshTokens.push({ token: refreshToken });
      await user.save();
      
      // Clean up user object for response
      const userResponse = user.toJSON();
      
      return {
        user: userResponse,
        tokens: {
          accessToken,
          refreshToken
        }
      };
    } catch (error) {
      throw new Error(error.message || 'Failed to register user');
    }
  }
  
  // Login user
  static async loginUser(email, password) {
    try {
      // Find user with password field
      const user = await User.findOne({ email }).select('+password');
      
      if (!user) {
        throw new Error('Invalid email or password');
      }
      
      // Check if user is active
      if (!user.isActive) {
        throw new Error('Account is deactivated. Please contact support.');
      }
      
      // Verify password
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new Error('Invalid email or password');
      }
      
      // Clean expired tokens
      await user.cleanExpiredTokens();
      
      // Generate new tokens
      const { accessToken, refreshToken } = generateTokens(user._id);
      
      // Save refresh token
      user.refreshTokens.push({ token: refreshToken });
      await user.save();
      
      // Update last login
      user.lastActiveAt = new Date();
      await user.save();
      
      const userResponse = user.toJSON();
      
      return {
        user: userResponse,
        tokens: {
          accessToken,
          refreshToken
        }
      };
    } catch (error) {
      throw new Error(error.message || 'Login failed');
    }
  }
  
  // Refresh access token
  static async refreshAccessToken(refreshToken) {
    try {
      // Validate refresh token and get user
      const user = await validateRefreshToken(refreshToken, null);
      
      // Generate new access token
      const { accessToken: newAccessToken } = generateTokens(user._id);
      
      return {
        accessToken: newAccessToken,
        user: user.toJSON()
      };
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }
  
  // Logout user (invalidate refresh token)
  static async logoutUser(userId, refreshToken) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      // Remove the specific refresh token
      user.refreshTokens = user.refreshTokens.filter(
        tokenObj => tokenObj.token !== refreshToken
      );
      
      await user.save();
      
      return { message: 'Logged out successfully' };
    } catch (error) {
      throw new Error(error.message || 'Logout failed');
    }
  }
  
  // Logout from all devices
  static async logoutAllDevices(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      // Clear all refresh tokens
      user.refreshTokens = [];
      await user.save();
      
      return { message: 'Logged out from all devices' };
    } catch (error) {
      throw new Error(error.message || 'Logout all failed');
    }
  }
  
  // Update user profile
  static async updateProfile(userId, updateData) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      // Update allowed fields
      const allowedUpdates = ['name', 'phone', 'emergencyContacts', 'avatar'];
      const updates = {};
      
      Object.keys(updateData).forEach(key => {
        if (allowedUpdates.includes(key)) {
          updates[key] = updateData[key];
        }
      });
      
      Object.assign(user, updates);
      await user.save();
      
      return user.toJSON();
    } catch (error) {
      throw new Error(error.message || 'Profile update failed');
    }
  }
  
  // Change password
  static async changePassword(userId, currentPassword, newPassword) {
    try {
      const user = await User.findById(userId).select('+password');
      if (!user) {
        throw new Error('User not found');
      }
      
      // Verify current password
      const isCurrentPasswordValid = await user.comparePassword(currentPassword);
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }
      
      // Update password
      user.password = newPassword;
      await user.save();
      
      // Logout from all other devices for security
      user.refreshTokens = [];
      await user.save();
      
      return { message: 'Password changed successfully' };
    } catch (error) {
      throw new Error(error.message || 'Password change failed');
    }
  }
  
  // Deactivate account
  static async deactivateAccount(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      user.isActive = false;
      user.refreshTokens = []; // Clear all sessions
      await user.save();
      
      // TODO: Handle cleanup of group memberships, active locations, etc.
      
      return { message: 'Account deactivated successfully' };
    } catch (error) {
      throw new Error(error.message || 'Account deactivation failed');
    }
  }
  
  // Update user location
  static async updateLocation(userId, locationData) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      await user.updateLocation(locationData);
      
      return {
        message: 'Location updated successfully',
        location: user.lastLocation
      };
    } catch (error) {
      throw new Error(error.message || 'Location update failed');
    }
  }
  
  // Get user profile
  static async getUserProfile(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      
      return user.toJSON();
    } catch (error) {
      throw new Error(error.message || 'Failed to get user profile');
    }
  }
  
  // Verify user exists and is active
  static async verifyUser(userId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.isActive) {
        throw new Error('User not found or inactive');
      }
      
      return user;
    } catch (error) {
      throw new Error(error.message || 'User verification failed');
    }
  }
  
  // Clean up inactive users and expired tokens
  static async cleanupInactiveData() {
    try {
      // Remove expired refresh tokens from all users
      const users = await User.find({});
      
      let cleanedCount = 0;
      for (const user of users) {
        const initialTokenCount = user.refreshTokens.length;
        await user.cleanExpiredTokens();
        const finalTokenCount = user.refreshTokens.length;
        
        if (finalTokenCount < initialTokenCount) {
          cleanedCount++;
        }
      }
      
      console.log(`🧹 Cleaned expired tokens for ${cleanedCount} users`);
      
      return { cleanedUsers: cleanedCount };
    } catch (error) {
      console.error('Error during cleanup:', error);
      throw new Error('Cleanup failed');
    }
  }
}

module.exports = AuthService;