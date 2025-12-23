import React, { useState, useEffect } from 'react';
import { 
  PlusIcon, 
  UsersIcon, 
  ClipboardDocumentIcon,
  MagnifyingGlassIcon,
  EllipsisVerticalIcon,
  MapPinIcon,
  UserGroupIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import DashboardSidebar from '../components/DashboardSidebar';
import DashboardHeader from '../components/DashboardHeader';

const GroupsPage = () => {
  const { user, logout } = useAuth();
  const { socket, isConnected } = useSocket();
  
  // State
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form states
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    maxMembers: 20
  });
  const [joinForm, setJoinForm] = useState({
    inviteCode: ''
  });
  const [formLoading, setFormLoading] = useState(false);

  // Load groups on component mount
  useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const response = await api.get('/groups');
      setGroups(response.data.groups || []);
    } catch (error) {
      console.error('Error loading groups:', error);
      toast.error('Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    
    if (!createForm.name.trim()) {
      toast.error('Group name is required');
      return;
    }

    try {
      setFormLoading(true);
      const response = await api.post('/groups', createForm);
      
      toast.success('Group created successfully!');
      setGroups(prev => [response.data.group, ...prev]);
      setShowCreateModal(false);
      setCreateForm({ name: '', description: '', maxMembers: 20 });
    } catch (error) {
      console.error('Error creating group:', error);
      const message = error.response?.data?.message || 'Failed to create group';
      toast.error(message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    
    if (!joinForm.inviteCode.trim()) {
      toast.error('Invite code is required');
      return;
    }

    try {
      setFormLoading(true);
      const response = await api.post('/groups/join', { 
        inviteCode: joinForm.inviteCode.trim().toUpperCase() 
      });
      
      toast.success('Successfully joined the group!');
      setGroups(prev => [response.data.group, ...prev]);
      setShowJoinModal(false);
      setJoinForm({ inviteCode: '' });
    } catch (error) {
      console.error('Error joining group:', error);
      const message = error.response?.data?.message || 'Failed to join group';
      toast.error(message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleLeaveGroup = async (groupId) => {
    if (!confirm('Are you sure you want to leave this group?')) {
      return;
    }

    try {
      await api.post(`/groups/${groupId}/leave`);
      toast.success('Left the group successfully');
      setGroups(prev => prev.filter(g => g._id !== groupId));
    } catch (error) {
      console.error('Error leaving group:', error);
      const message = error.response?.data?.message || 'Failed to leave group';
      toast.error(message);
    }
  };

  const copyInviteCode = async (inviteCode) => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      toast.success('Invite code copied to clipboard!');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      toast.error('Failed to copy invite code');
    }
  };

  const filteredGroups = groups.filter(group => 
    group.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    group.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Error logging out');
    }
  };

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Sidebar */}
      <DashboardSidebar 
        isOpen={sidebarOpen}
        activeTab="groups"
        onTabChange={() => {}}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <DashboardHeader 
          user={user}
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          onLogout={handleLogout}
          isConnected={isConnected}
          isTrackingLocation={false}
        />

        {/* Groups Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Page Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Groups</h1>
                <p className="mt-1 text-sm text-gray-600">
                  Manage your biker groups and join new ones
                </p>
              </div>
              <div className="mt-4 sm:mt-0 flex space-x-3">
                <button
                  onClick={() => setShowJoinModal(true)}
                  className="btn btn-outline flex items-center space-x-2"
                >
                  <UserGroupIcon className="h-5 w-5" />
                  <span>Join Group</span>
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="btn btn-primary flex items-center space-x-2"
                >
                  <PlusIcon className="h-5 w-5" />
                  <span>Create Group</span>
                </button>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <MagnifyingGlassIcon className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search groups..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input pl-10 w-full sm:w-96"
              />
            </div>
          </div>

          {/* Groups Grid */}
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <div className="spinner mr-2"></div>
              <span className="text-gray-600">Loading groups...</span>
            </div>
          ) : filteredGroups.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGroups.map((group) => (
                <div key={group._id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200">
                  <div className="p-6">
                    {/* Group Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">
                          {group.name}
                        </h3>
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {group.description || 'No description available'}
                        </p>
                      </div>
                      <div className="relative">
                        <button className="p-1 text-gray-400 hover:text-gray-600">
                          <EllipsisVerticalIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>

                    {/* Group Stats */}
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                        <UsersIcon className="h-6 w-6 text-blue-600 mx-auto mb-1" />
                        <div className="text-sm font-medium text-gray-900">
                          {group.memberCount || 0}
                        </div>
                        <div className="text-xs text-gray-500">Members</div>
                      </div>
                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                        <MapPinIcon className="h-6 w-6 text-green-600 mx-auto mb-1" />
                        <div className="text-sm font-medium text-gray-900">
                          {group.onlineCount || 0}
                        </div>
                        <div className="text-xs text-gray-500">Online</div>
                      </div>
                    </div>

                    {/* Group Info */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Created:</span>
                        <span className="text-gray-900">
                          {new Date(group.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Admin:</span>
                        <span className="text-gray-900">
                          {group.admin?.name || 'Unknown'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Invite Code:</span>
                        <button
                          onClick={() => copyInviteCode(group.inviteCode)}
                          className="flex items-center space-x-1 text-blue-600 hover:text-blue-800"
                        >
                          <span className="font-mono text-sm">{group.inviteCode}</span>
                          <ClipboardDocumentIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex space-x-2">
                      <button className="btn btn-primary flex-1 text-sm">
                        View Group
                      </button>
                      <button
                        onClick={() => handleLeaveGroup(group._id)}
                        className="btn btn-outline text-sm px-3"
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <UserGroupIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {searchTerm ? 'No groups found' : 'No groups yet'}
              </h3>
              <p className="text-gray-600 mb-6">
                {searchTerm 
                  ? 'Try adjusting your search terms' 
                  : 'Create your first group or join an existing one to get started'
                }
              </p>
              {!searchTerm && (
                <div className="flex justify-center space-x-4">
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn btn-primary"
                  >
                    Create Group
                  </button>
                  <button
                    onClick={() => setShowJoinModal(true)}
                    className="btn btn-outline"
                  >
                    Join Group
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <form onSubmit={handleCreateGroup}>
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Create New Group</h3>
              </div>
              
              <div className="px-6 py-4 space-y-4">
                <div>
                  <label htmlFor="groupName" className="form-label">
                    Group Name *
                  </label>
                  <input
                    id="groupName"
                    type="text"
                    value={createForm.name}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                    className="form-input"
                    placeholder="Enter group name"
                    required
                  />
                </div>
                
                <div>
                  <label htmlFor="groupDescription" className="form-label">
                    Description
                  </label>
                  <textarea
                    id="groupDescription"
                    value={createForm.description}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, description: e.target.value }))}
                    className="form-input"
                    rows="3"
                    placeholder="Describe your group (optional)"
                  />
                </div>
                
                <div>
                  <label htmlFor="maxMembers" className="form-label">
                    Maximum Members
                  </label>
                  <select
                    id="maxMembers"
                    value={createForm.maxMembers}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, maxMembers: parseInt(e.target.value) }))}
                    className="form-input"
                  >
                    <option value={10}>10 members</option>
                    <option value={20}>20 members</option>
                    <option value={50}>50 members</option>
                    <option value={100}>100 members</option>
                  </select>
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-outline"
                  disabled={formLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={formLoading}
                >
                  {formLoading ? 'Creating...' : 'Create Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Group Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <form onSubmit={handleJoinGroup}>
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Join Group</h3>
              </div>
              
              <div className="px-6 py-4">
                <div>
                  <label htmlFor="inviteCode" className="form-label">
                    Invite Code *
                  </label>
                  <input
                    id="inviteCode"
                    type="text"
                    value={joinForm.inviteCode}
                    onChange={(e) => setJoinForm(prev => ({ ...prev, inviteCode: e.target.value.toUpperCase() }))}
                    className="form-input"
                    placeholder="Enter 6-character invite code"
                    maxLength={6}
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Ask the group admin for the invite code
                  </p>
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className="btn btn-outline"
                  disabled={formLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={formLoading}
                >
                  {formLoading ? 'Joining...' : 'Join Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupsPage;