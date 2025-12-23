const Joi = require('joi');

// Validation schemas
const schemas = {
  register: Joi.object({
    name: Joi.string()
      .trim()
      .min(2)
      .max(50)
      .required()
      .messages({
        'string.min': 'Name must be at least 2 characters long',
        'string.max': 'Name cannot exceed 50 characters',
        'any.required': 'Name is required'
      }),
    
    email: Joi.string()
      .email()
      .lowercase()
      .required()
      .messages({
        'string.email': 'Please provide a valid email address',
        'any.required': 'Email is required'
      }),
    
    password: Joi.string()
      .min(6)
      .max(128)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .required()
      .messages({
        'string.min': 'Password must be at least 6 characters long',
        'string.max': 'Password cannot exceed 128 characters',
        'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, and one number',
        'any.required': 'Password is required'
      }),
    
    phone: Joi.string()
      .pattern(/^\+?[\d\s-()]+$/)
      .optional()
      .messages({
        'string.pattern.base': 'Please provide a valid phone number'
      })
  }),
  
  login: Joi.object({
    email: Joi.string()
      .email()
      .lowercase()
      .required()
      .messages({
        'string.email': 'Please provide a valid email address',
        'any.required': 'Email is required'
      }),
    
    password: Joi.string()
      .required()
      .messages({
        'any.required': 'Password is required'
      })
  }),
  
  refreshToken: Joi.object({
    refreshToken: Joi.string()
      .required()
      .messages({
        'any.required': 'Refresh token is required'
      })
  }),
  
  updateProfile: Joi.object({
    name: Joi.string()
      .trim()
      .min(2)
      .max(50)
      .optional(),
    
    phone: Joi.string()
      .pattern(/^\+?[\d\s-()]+$/)
      .allow('')
      .optional(),
    
    emergencyContacts: Joi.array()
      .items(
        Joi.object({
          name: Joi.string().trim().min(2).max(50).required(),
          phone: Joi.string().pattern(/^\+?[\d\s-()]+$/).required(),
          relation: Joi.string().trim().min(1).max(50).required()
        })
      )
      .max(3)
      .optional()
  }),
  
  changePassword: Joi.object({
    currentPassword: Joi.string()
      .required()
      .messages({
        'any.required': 'Current password is required'
      }),
    
    newPassword: Joi.string()
      .min(6)
      .max(128)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .required()
      .messages({
        'string.min': 'New password must be at least 6 characters long',
        'string.max': 'New password cannot exceed 128 characters',
        'string.pattern.base': 'New password must contain at least one lowercase letter, one uppercase letter, and one number',
        'any.required': 'New password is required'
      })
  }),
  
  location: Joi.object({
    latitude: Joi.number()
      .min(-90)
      .max(90)
      .required()
      .messages({
        'number.min': 'Latitude must be between -90 and 90',
        'number.max': 'Latitude must be between -90 and 90',
        'any.required': 'Latitude is required'
      }),
    
    longitude: Joi.number()
      .min(-180)
      .max(180)
      .required()
      .messages({
        'number.min': 'Longitude must be between -180 and 180',
        'number.max': 'Longitude must be between -180 and 180',
        'any.required': 'Longitude is required'
      }),
    
    accuracy: Joi.number()
      .min(0)
      .max(10000)
      .optional(),
    
    speed: Joi.number()
      .min(0)
      .max(300)
      .optional(),
    
    heading: Joi.number()
      .min(0)
      .max(360)
      .optional(),
    
    altitude: Joi.number()
      .optional()
  })
};

// Validation middleware factory
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });
    
    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }
    
    req.body = value;
    next();
  };
};

// Custom validation functions
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const mongoose = require('mongoose');
    const id = req.params[paramName];
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`
      });
    }
    
    next();
  };
};

const validateCoordinates = (lat, lng) => {
  const isValidLat = typeof lat === 'number' && lat >= -90 && lat <= 90;
  const isValidLng = typeof lng === 'number' && lng >= -180 && lng <= 180;
  
  return isValidLat && isValidLng;
};

const validateInviteCode = (code) => {
  return typeof code === 'string' && 
         code.length === 6 && 
         /^[A-Z0-9]+$/.test(code);
};

// Sanitization helpers
const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  return str.trim().replace(/[<>]/g, '');
};

const sanitizeLocation = (location) => {
  if (!location || typeof location !== 'object') return null;
  
  const { latitude, longitude, accuracy, speed, heading, altitude } = location;
  
  if (!validateCoordinates(latitude, longitude)) {
    return null;
  }
  
  return {
    latitude: Number(latitude),
    longitude: Number(longitude),
    ...(accuracy !== undefined && { accuracy: Math.max(0, Number(accuracy)) }),
    ...(speed !== undefined && { speed: Math.max(0, Number(speed)) }),
    ...(heading !== undefined && { heading: Number(heading) % 360 }),
    ...(altitude !== undefined && { altitude: Number(altitude) })
  };
};

module.exports = {
  schemas,
  validate,
  validateObjectId,
  validateCoordinates,
  validateInviteCode,
  sanitizeString,
  sanitizeLocation
};