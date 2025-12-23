const GroupService = require('../services/groupService');
const { asyncHandler } = require('../middleware/asyncHandler');

// @desc    Create new group
// @route   POST /api/groups
// @access  Private
const createGroup = asyncHandler(async (req, res) => {
  const result = await GroupService.createGroup(req.user._id, req.body);
  
  res.status(201).json({
    success: true,
    message: 'Group created successfully',
    data: result
  });
});

// @desc    Join group by invite code
// @route   POST /api/groups/join
// @access  Private
const joinGroup = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;
  
  const result = await GroupService.joinGroup(req.user._id, inviteCode);
  
  res.status(200).json({
    success: true,
    message: 'Joined group successfully',
    data: result
  });
});

// @desc    Get user's groups
// @route   GET /api/groups
// @access  Private
const getUserGroups = asyncHandler(async (req, res) => {
  const result = await GroupService.getUserGroups(req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Get group details
// @route   GET /api/groups/:groupId
// @access  Private (requires membership)
const getGroupById = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  
  const result = await GroupService.getGroupById(groupId, req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Update group settings
// @route   PUT /api/groups/:groupId
// @access  Private (admin only)
const updateGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  
  const result = await GroupService.updateGroup(groupId, req.user._id, req.body);
  
  res.status(200).json({
    success: true,
    message: 'Group updated successfully',
    data: result
  });
});

// @desc    Leave group
// @route   POST /api/groups/:groupId/leave
// @access  Private (requires membership)
const leaveGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  
  const result = await GroupService.leaveGroup(req.user._id, groupId);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Kick member from group
// @route   POST /api/groups/:groupId/kick
// @access  Private (admin only)
const kickMember = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { userId } = req.body;
  
  const result = await GroupService.kickMember(groupId, req.user._id, userId);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Promote member to admin
// @route   POST /api/groups/:groupId/promote
// @access  Private (admin only)
const promoteMember = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { userId } = req.body;
  
  const result = await GroupService.promoteMember(groupId, req.user._id, userId);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Get group statistics
// @route   GET /api/groups/:groupId/stats
// @access  Private (requires membership)
const getGroupStatistics = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  
  const result = await GroupService.getGroupStatistics(groupId, req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Search groups
// @route   GET /api/groups/search
// @access  Private
const searchGroups = asyncHandler(async (req, res) => {
  const { q, limit } = req.query;
  
  if (!q || q.trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'Search query is required'
    });
  }
  
  const result = await GroupService.searchGroups(q.trim(), parseInt(limit) || 10);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

module.exports = {
  createGroup,
  joinGroup,
  getUserGroups,
  getGroupById,
  updateGroup,
  leaveGroup,
  kickMember,
  promoteMember,
  getGroupStatistics,
  searchGroups
};