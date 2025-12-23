const express = require('express');
const router = express.Router();

const emergencyController = require('../controllers/emergencyController');
const { authenticateToken } = require('../middleware/auth');
const { validate, validateObjectId } = require('../middleware/validation');
const Joi = require('joi');

// Emergency validation schemas
const emergencySchemas = {
  triggerSOS: Joi.object({
    groupId: Joi.string()
      .pattern(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': 'Invalid group ID format',
        'any.required': 'Group ID is required'
      }),
    
    message: Joi.string()
      .trim()
      .max(500)
      .optional()
      .messages({
        'string.max': 'Message cannot exceed 500 characters'
      }),
    
    severity: Joi.string()
      .valid('low', 'medium', 'high', 'critical')
      .optional()
      .default('high'),
    
    location: Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      accuracy: Joi.number().min(0).optional(),
      speed: Joi.number().min(0).optional(),
      heading: Joi.number().min(0).max(360).optional()
    }).optional()
  }),
  
  acknowledgeEmergency: Joi.object({
    response: Joi.string()
      .valid('on_way', 'cant_help', 'false_alarm', 'contacted_authorities')
      .required()
      .messages({
        'any.required': 'Response is required',
        'any.only': 'Invalid response type'
      })
  }),
  
  resolveEmergency: Joi.object({
    resolution: Joi.string()
      .valid('self_resolved', 'group_helped', 'authorities_helped', 'false_alarm')
      .required()
      .messages({
        'any.required': 'Resolution type is required',
        'any.only': 'Invalid resolution type'
      }),
    
    notes: Joi.string()
      .trim()
      .max(1000)
      .optional()
      .messages({
        'string.max': 'Notes cannot exceed 1000 characters'
      })
  })
};

// All routes require authentication
router.use(authenticateToken);

// Trigger SOS emergency
router.post('/sos', 
  validate(emergencySchemas.triggerSOS), 
  emergencyController.triggerSOS
);

// Get emergency details
router.get('/:emergencyId', 
  validateObjectId('emergencyId'),
  emergencyController.getEmergencyById
);

// Acknowledge emergency
router.post('/:emergencyId/acknowledge', 
  validateObjectId('emergencyId'),
  validate(emergencySchemas.acknowledgeEmergency),
  emergencyController.acknowledgeEmergency
);

// Resolve emergency
router.post('/:emergencyId/resolve', 
  validateObjectId('emergencyId'),
  validate(emergencySchemas.resolveEmergency),
  emergencyController.resolveEmergency
);

// Group-specific emergency routes
router.get('/group/:groupId/active', 
  validateObjectId('groupId'),
  emergencyController.getActiveEmergencies
);

router.get('/group/:groupId/history', 
  validateObjectId('groupId'),
  emergencyController.getEmergencyHistory
);

router.get('/group/:groupId/stats', 
  validateObjectId('groupId'),
  emergencyController.getEmergencyStatistics
);

module.exports = router;