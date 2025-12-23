const Joi = require('joi');

// Group validation schemas
const groupSchemas = {
  createGroup: Joi.object({
    name: Joi.string()
      .trim()
      .min(3)
      .max(50)
      .required()
      .messages({
        'string.min': 'Group name must be at least 3 characters long',
        'string.max': 'Group name cannot exceed 50 characters',
        'any.required': 'Group name is required'
      }),
    
    description: Joi.string()
      .trim()
      .max(200)
      .optional()
      .allow('')
      .messages({
        'string.max': 'Description cannot exceed 200 characters'
      }),
    
    maxMembers: Joi.number()
      .integer()
      .min(2)
      .max(50)
      .optional()
      .messages({
        'number.min': 'Group must allow at least 2 members',
        'number.max': 'Group cannot exceed 50 members'
      }),
    
    safetyConfig: Joi.object({
      radiusLimitMeters: Joi.number()
        .integer()
        .min(100)
        .max(2000)
        .optional()
        .messages({
          'number.min': 'Radius must be at least 100 meters',
          'number.max': 'Radius cannot exceed 2000 meters'
        }),
      
      stopDetectionMinutes: Joi.number()
        .integer()
        .min(1)
        .max(30)
        .optional()
        .messages({
          'number.min': 'Stop detection must be at least 1 minute',
          'number.max': 'Stop detection cannot exceed 30 minutes'
        }),
      
      locationUpdateIntervalMs: Joi.number()
        .integer()
        .min(1000)
        .max(30000)
        .optional()
        .messages({
          'number.min': 'Update interval must be at least 1 second',
          'number.max': 'Update interval cannot exceed 30 seconds'
        })
    }).optional()
  }),
  
  joinGroup: Joi.object({
    inviteCode: Joi.string()
      .length(6)
      .uppercase()
      .pattern(/^[A-Z0-9]+$/)
      .required()
      .messages({
        'string.length': 'Invite code must be exactly 6 characters',
        'string.pattern.base': 'Invite code must contain only uppercase letters and numbers',
        'any.required': 'Invite code is required'
      })
  }),
  
  updateGroup: Joi.object({
    name: Joi.string()
      .trim()
      .min(3)
      .max(50)
      .optional(),
    
    description: Joi.string()
      .trim()
      .max(200)
      .optional()
      .allow(''),
    
    maxMembers: Joi.number()
      .integer()
      .min(2)
      .max(50)
      .optional(),
    
    safetyConfig: Joi.object({
      radiusLimitMeters: Joi.number()
        .integer()
        .min(100)
        .max(2000)
        .optional(),
      
      stopDetectionMinutes: Joi.number()
        .integer()
        .min(1)
        .max(30)
        .optional(),
      
      locationUpdateIntervalMs: Joi.number()
        .integer()
        .min(1000)
        .max(30000)
        .optional()
    }).optional()
  }).min(1), // At least one field must be provided
  
  memberAction: Joi.object({
    userId: Joi.string()
      .pattern(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': 'Invalid user ID format',
        'any.required': 'User ID is required'
      })
  })
};

module.exports = { groupSchemas };