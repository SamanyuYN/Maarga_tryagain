const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Generate JWT tokens
const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
  
  const refreshToken = jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
  
  return { accessToken, refreshToken };
};

// Verify JWT token
const verifyToken = (token, secret) => {
  return new Promise((resolve, reject) => {
    jwt.verify(token, secret, (err, decoded) => {
      if (err) reject(err);
      else resolve(decoded);
    });
  });
};

// Auth middleware for protecting routes
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }
    
    const decoded = await verifyToken(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }
    
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token expired',
        code: 'TOKEN_EXPIRED'
      });
    }
    
    return res.status(401).json({
      success: false,
      message: 'Invalid access token'
    });
  }
};

// Optional auth middleware - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token) {
      const decoded = await verifyToken(token, process.env.JWT_ACCESS_SECRET);
      const user = await User.findById(decoded.userId);
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch (error) {
    // Ignore auth errors in optional auth
  }
  
  next();
};

// Admin role middleware
const requireAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    // Check if user is admin of any group they're in
    const { Membership } = require('../models');
    const adminMembership = await Membership.findOne({
      user: req.user._id,
      role: 'admin',
      status: 'active'
    });
    
    if (!adminMembership) {
      return res.status(403).json({
        success: false,
        message: 'Admin privileges required'
      });
    }
    
    req.adminMembership = adminMembership;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error checking admin privileges'
    });
  }
};

// Group membership middleware
const requireGroupMembership = (allowAdminOverride = true) => {
  return async (req, res, next) => {
    try {
      const groupId = req.params.groupId || req.body.groupId || req.query.groupId;
      
      if (!groupId) {
        return res.status(400).json({
          success: false,
          message: 'Group ID required'
        });
      }
      
      const { Membership } = require('../models');
      const membership = await Membership.findOne({
        user: req.user._id,
        group: groupId,
        status: 'active'
      }).populate('group');
      
      if (!membership) {
        return res.status(403).json({
          success: false,
          message: 'Group membership required'
        });
      }
      
      req.membership = membership;
      req.group = membership.group;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: 'Error checking group membership'
      });
    }
  };
};

// Socket authentication middleware
const authenticateSocket = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    
    if (!token) {
      return next(new Error('Authentication token required'));
    }
    
    const decoded = await verifyToken(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return next(new Error('User not found or inactive'));
    }
    
    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Invalid authentication token'));
  }
};

// Rate limiting for auth routes
const authRateLimit = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const rateLimit = require('express-rate-limit');
  
  return rateLimit({
    windowMs,
    max: maxAttempts,
    message: {
      success: false,
      message: 'Too many authentication attempts, please try again later',
      retryAfter: Math.ceil(windowMs / 1000 / 60) + ' minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true
  });
};

// Validate refresh token
const validateRefreshToken = async (refreshToken, userId) => {
  try {
    const decoded = await verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
    
    if (decoded.userId !== userId) {
      throw new Error('Token user mismatch');
    }
    
    const user = await User.findById(userId);
    if (!user || !user.isActive) {
      throw new Error('User not found or inactive');
    }
    
    // Check if refresh token exists in user's token list
    const tokenExists = user.refreshTokens.some(tokenObj => 
      tokenObj.token === refreshToken
    );
    
    if (!tokenExists) {
      throw new Error('Refresh token not found');
    }
    
    return user;
  } catch (error) {
    throw new Error('Invalid refresh token');
  }
};

// Clean expired refresh tokens for user
const cleanExpiredTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (user) {
      await user.cleanExpiredTokens();
    }
  } catch (error) {
    console.error('Error cleaning expired tokens:', error);
  }
};

module.exports = {
  generateTokens,
  verifyToken,
  authenticateToken,
  optionalAuth,
  requireAdmin,
  requireGroupMembership,
  authenticateSocket,
  authRateLimit,
  validateRefreshToken,
  cleanExpiredTokens
};