const AuthService = require('../services/authService');
const { asyncHandler } = require('../middleware/asyncHandler');

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const register = asyncHandler(async (req, res) => {
  const result = await AuthService.registerUser(req.body);
  
  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: result
  });
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  
  const result = await AuthService.loginUser(email, password);
  
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: result
  });
});

// @desc    Refresh access token
// @route   POST /api/auth/refresh
// @access  Public
const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  
  const result = await AuthService.refreshAccessToken(refreshToken);
  
  res.status(200).json({
    success: true,
    message: 'Token refreshed successfully',
    data: result
  });
});

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  const userId = req.user._id;
  
  const result = await AuthService.logoutUser(userId, refreshToken);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Logout from all devices
// @route   POST /api/auth/logout-all
// @access  Private
const logoutAll = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  const result = await AuthService.logoutAllDevices(userId);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getProfile = asyncHandler(async (req, res) => {
  const result = await AuthService.getUserProfile(req.user._id);
  
  res.status(200).json({
    success: true,
    data: result
  });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const result = await AuthService.updateProfile(req.user._id, req.body);
  
  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: result
  });
});

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user._id;
  
  const result = await AuthService.changePassword(userId, currentPassword, newPassword);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Deactivate account
// @route   DELETE /api/auth/account
// @access  Private
const deactivateAccount = asyncHandler(async (req, res) => {
  const result = await AuthService.deactivateAccount(req.user._id);
  
  res.status(200).json({
    success: true,
    message: result.message
  });
});

// @desc    Update user location
// @route   PUT /api/auth/location
// @access  Private
const updateLocation = asyncHandler(async (req, res) => {
  const result = await AuthService.updateLocation(req.user._id, req.body);
  
  res.status(200).json({
    success: true,
    message: result.message,
    data: result.location
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  getProfile,
  updateProfile,
  changePassword,
  deactivateAccount,
  updateLocation
};