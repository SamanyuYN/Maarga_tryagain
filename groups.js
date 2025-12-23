const express = require('express');
const router = express.Router();

const groupController = require('../controllers/groupController');
const { authenticateToken, requireGroupMembership } = require('../middleware/auth');
const { validate, validateObjectId } = require('../middleware/validation');
const { groupSchemas } = require('../middleware/groupValidation');

// All routes require authentication
router.use(authenticateToken);

// Search groups (public within authenticated users)
router.get('/search', groupController.searchGroups);

// User's groups
router.get('/', groupController.getUserGroups);

// Create new group
router.post('/', 
  validate(groupSchemas.createGroup), 
  groupController.createGroup
);

// Join group by invite code
router.post('/join', 
  validate(groupSchemas.joinGroup), 
  groupController.joinGroup
);

// Group-specific routes (require membership)
router.get('/:groupId', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  groupController.getGroupById
);

router.put('/:groupId', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  validate(groupSchemas.updateGroup),
  groupController.updateGroup
);

router.post('/:groupId/leave', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  groupController.leaveGroup
);

router.post('/:groupId/kick', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  validate(groupSchemas.memberAction),
  groupController.kickMember
);

router.post('/:groupId/promote', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  validate(groupSchemas.memberAction),
  groupController.promoteMember
);

router.get('/:groupId/stats', 
  validateObjectId('groupId'),
  requireGroupMembership(),
  groupController.getGroupStatistics
);

module.exports = router;