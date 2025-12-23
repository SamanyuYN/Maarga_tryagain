const EmergencyService = require('../services/emergencyService');
const { asyncHandler } = require('../middleware/asyncHandler');

// @desc    Trigger SOS emergency
// @route   POST /api/emergency/sos
// @access  Private
const triggerSOS = asyncHandler(async (req, res) => {
  const { groupId, message, severity, location } = req.body;
  
  const result = await EmergencyService.triggerSOS(req.user._id, groupId, {
    message,
    severity,
    location
  });
  
  res.status(201).json({
    success: true,
    message: 'SOS emergency triggered',
    data: result
  });
});

// @desc    Acknowledge emergency
// @route   POST /api/emergency/:emergencyId/acknowledge
// @access  Private
const acknowledgeEmergency = asyncHandler(async (req, res) => {
  const { emergencyId } = req.params;
  const { response } = req.body;
  
  const result = await EmergencyService.acknowledgeEmergency(emergencyId, req.user._id, response);
  
  res.status(200).json({
    success: true,
    message: 'Emergency acknowledged',
    data: result
  });
});

// @desc    Resolve emergency
// @route   POST /api/emergency/:emergencyId/resolve
// @access  Private
const resolveEmergency = asyncHandler(async (req, res) => {
  const { emergencyId } = req.params;
  const { resolution, notes } = req.body;
  
  const result = await EmergencyService.resolveEmergency(emergencyId, req.user._id, resolution, notes);
  
  res.status(200).json({
    success: true,
    message: 'Emergency resolved',
    data: result
  });
});

// @desc    Get active emergencies for group
// @route   GET /api/emergency/group/:groupId/active
// @access  Private
const getActiveEmergencies = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  
  const result = await EmergencyService.getActiveEmergencies(groupId, req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Get emergency history for group
// @route   GET /api/emergency/group/:groupId/history
// @access  Private
const getEmergencyHistory = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { limit, status, type, severity, startDate, endDate } = req.query;
  
  const options = {
    limit: parseInt(limit) || 50,
    status: status ? status.split(',') : undefined,
    type: type ? type.split(',') : undefined,
    severity: severity ? severity.split(',') : undefined,
    startDate,
    endDate
  };
  
  const result = await EmergencyService.getEmergencyHistory(groupId, req.user._id, options);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Get emergency statistics for group
// @route   GET /api/emergency/group/:groupId/stats
// @access  Private
const getEmergencyStatistics = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { timeRange } = req.query;
  
  const result = await EmergencyService.getEmergencyStatistics(
    groupId, 
    req.user._id, 
    parseInt(timeRange) || 30
  );
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Get emergency details
// @route   GET /api/emergency/:emergencyId
// @access  Private
const getEmergencyById = asyncHandler(async (req, res) => {
  const { emergencyId } = req.params;
  
  const result = await EmergencyService.getEmergencyById(emergencyId, req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

module.exports = {
  triggerSOS,
  acknowledgeEmergency,
  resolveEmergency,
  getActiveEmergencies,
  getEmergencyHistory,
  getEmergencyStatistics,
  getEmergencyById
};