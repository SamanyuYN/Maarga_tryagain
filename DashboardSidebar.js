import React from 'react';
import { 
  MapPinIcon, 
  UsersIcon, 
  ChatBubbleLeftEllipsisIcon,
  Cog6ToothIcon,
  XMarkIcon,
  ChartBarIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { useSocket } from '../contexts/SocketContext';

const DashboardSidebar = ({ isOpen, activeTab, onTabChange, onClose }) => {
  const { onlineMembers, groupMessages } = useSocket();

  const menuItems = [
    {
      id: 'map',
      name: 'Live Map',
      icon: MapPinIcon,
      count: null
    },
    {
      id: 'groups',
      name: 'Groups',
      icon: UsersIcon,
      count: onlineMembers.length
    },
    {
      id: 'chat',
      name: 'Messages',
      icon: ChatBubbleLeftEllipsisIcon,
      count: groupMessages.filter(m => !m.read).length
    },
    {
      id: 'safety',
      name: 'Safety',
      icon: ShieldCheckIcon,
      count: null
    },
    {
      id: 'analytics',
      name: 'Analytics',
      icon: ChartBarIcon,
      count: null
    },
    {
      id: 'settings',
      name: 'Settings',
      icon: Cog6ToothIcon,
      count: null
    }
  ];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-gray-600 bg-opacity-75 z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-30 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out
        lg:translate-x-0 lg:static lg:inset-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          <div className="flex items-center">
            <MapPinIcon className="h-8 w-8 text-blue-600" />
            <span className="ml-2 text-xl font-bold text-gray-900">Maarga</span>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1 text-gray-400 hover:text-gray-600"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="mt-8 px-4">
          <ul className="space-y-2">
            {menuItems.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => onTabChange(item.id)}
                  className={`
                    w-full flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200
                    ${activeTab === item.id 
                      ? 'bg-blue-100 text-blue-700 border-r-2 border-blue-700' 
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }
                  `}
                >
                  <item.icon className={`
                    mr-3 h-6 w-6 flex-shrink-0
                    ${activeTab === item.id ? 'text-blue-700' : 'text-gray-400'}
                  `} />
                  <span className="flex-1 text-left">{item.name}</span>
                  {item.count !== null && item.count > 0 && (
                    <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-600 rounded-full">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Online Members Section */}
        <div className="mt-8 px-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Online Members ({onlineMembers.length})
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {onlineMembers.length > 0 ? (
              onlineMembers.map((member) => (
                <div key={member.userId} className="flex items-center p-2 rounded-lg hover:bg-gray-50">
                  <div className="relative">
                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {member.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </div>
                    <div className={`
                      absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white
                      ${member.status === 'emergency' ? 'bg-red-500' : 'bg-green-500'}
                    `} />
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {member.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {member.lastSeen ? new Date(member.lastSeen).toLocaleTimeString() : 'Just now'}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-4">
                <UsersIcon className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-xs text-gray-500">No members online</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 px-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Quick Actions
          </h3>
          <div className="space-y-2">
            <button
              onClick={() => onTabChange('groups')}
              className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Create New Group
            </button>
            <button
              onClick={() => onTabChange('groups')}
              className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Join Group
            </button>
            <button
              onClick={() => onTabChange('safety')}
              className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Safety Settings
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-gray-50">
          <div className="text-center">
            <p className="text-xs text-gray-500">
              Version 1.0.0
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Stay safe, ride together
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

export default DashboardSidebar;