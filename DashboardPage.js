import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { 
  MapPinIcon, 
  UsersIcon, 
  ExclamationTriangleIcon,
  ChatBubbleLeftEllipsisIcon,
  Cog6ToothIcon,
  PowerIcon
} from '@heroicons/react/24/outline';
import { Map, View } from 'ol';
import { Tile as TileLayer, Vector as VectorLayer } from 'ol/layer';
import { OSM, Vector as VectorSource } from 'ol/source';
import { Feature } from 'ol';
import { Point } from 'ol/geom';
import { Style, Icon, Text, Fill, Stroke } from 'ol/style';
import { fromLonLat } from 'ol/proj';
import { defaults as defaultControls, ZoomToExtent, FullScreen } from 'ol/control';
import toast from 'react-hot-toast';
import DashboardSidebar from '../components/DashboardSidebar';
import DashboardHeader from '../components/DashboardHeader';
import LocationService from '../services/LocationService';

const DashboardPage = () => {
  const { user, logout } = useAuth();
  const { socket, isConnected, onlineMembers, groupMessages, sendMessage } = useSocket();
  
  // Map and location states
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const vectorLayer = useRef(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationPermission, setLocationPermission] = useState('prompt');
  const [watchId, setWatchId] = useState(null);
  
  // UI states
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('map');
  const [showSOS, setShowSOS] = useState(false);
  const [sosCountdown, setSOSCountdown] = useState(0);
  const [isTrackingLocation, setIsTrackingLocation] = useState(false);

  // Initialize map
  useEffect(() => {
    if (mapRef.current && !mapInstance.current) {
      // Create vector source and layer for markers
      const vectorSource = new VectorSource();
      vectorLayer.current = new VectorLayer({
        source: vectorSource,
        style: createMarkerStyle
      });

      // Initialize map
      mapInstance.current = new Map({
        target: mapRef.current,
        layers: [
          new TileLayer({
            source: new OSM()
          }),
          vectorLayer.current
        ],
        view: new View({
          center: fromLonLat([77.1025, 28.7041]), // Delhi coordinates
          zoom: 12
        }),
        controls: defaultControls().extend([
          new ZoomToExtent(),
          new FullScreen()
        ])
      });

      // Add click handler for map
      mapInstance.current.on('click', (evt) => {
        const feature = mapInstance.current.forEachFeatureAtPixel(evt.pixel, (feature) => feature);
        if (feature) {
          const properties = feature.getProperties();
          if (properties.type === 'member') {
            toast.success(`${properties.name} - ${properties.status}`);
          }
        }
      });
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.setTarget(null);
        mapInstance.current = null;
      }
    };
  }, []);

  // Location tracking
  useEffect(() => {
    if (user && !currentLocation) {
      requestLocationPermission();
    }
  }, [user]);

  // Update map markers when online members change
  useEffect(() => {
    if (vectorLayer.current && onlineMembers.length > 0) {
      updateMapMarkers();
    }
  }, [onlineMembers, currentLocation]);

  const requestLocationPermission = async () => {
    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      setLocationPermission(permission.state);
      
      if (permission.state === 'granted') {
        startLocationTracking();
      } else if (permission.state === 'prompt') {
        // Request location
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setLocationPermission('granted');
            startLocationTracking();
          },
          (error) => {
            console.error('Location permission denied:', error);
            setLocationPermission('denied');
            toast.error('Location access is required for safety features');
          }
        );
      }
    } catch (error) {
      console.error('Error checking location permission:', error);
    }
  };

  const startLocationTracking = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      return;
    }

    setIsTrackingLocation(true);
    
    const watchPosition = navigator.geolocation.watchPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date()
        };
        
        setCurrentLocation(location);
        
        // Send location update to server
        if (socket && isConnected) {
          socket.emit('location-update', location);
        }
        
        // Update map center on first location
        if (mapInstance.current && !watchId) {
          mapInstance.current.getView().setCenter(
            fromLonLat([location.longitude, location.latitude])
          );
        }
      },
      (error) => {
        console.error('Location tracking error:', error);
        toast.error('Unable to get your location');
        setIsTrackingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000 // 1 minute
      }
    );

    setWatchId(watchPosition);
  };

  const stopLocationTracking = () => {
    if (watchId) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
      setIsTrackingLocation(false);
    }
  };

  const createMarkerStyle = (feature) => {
    const properties = feature.getProperties();
    let color = '#6b7280'; // gray for offline
    
    if (properties.status === 'online') color = '#10b981'; // green
    else if (properties.status === 'emergency') color = '#ef4444'; // red
    
    return new Style({
      image: new Icon({
        anchor: [0.5, 1],
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
          <svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
        `)}`
      }),
      text: new Text({
        text: properties.initials || '?',
        offsetY: -12,
        fill: new Fill({ color: '#ffffff' }),
        stroke: new Stroke({ color: color, width: 2 }),
        font: 'bold 12px Arial'
      })
    });
  };

  const updateMapMarkers = () => {
    if (!vectorLayer.current) return;

    const source = vectorLayer.current.getSource();
    source.clear();

    // Add current user marker
    if (currentLocation) {
      const userFeature = new Feature({
        geometry: new Point(fromLonLat([currentLocation.longitude, currentLocation.latitude])),
        type: 'member',
        id: user.id,
        name: user.name,
        status: 'online',
        initials: user.name.split(' ').map(n => n[0]).join('').toUpperCase()
      });
      source.addFeature(userFeature);
    }

    // Add other online members
    onlineMembers.forEach(member => {
      if (member.userId !== user.id && member.location) {
        const memberFeature = new Feature({
          geometry: new Point(fromLonLat([member.location.longitude, member.location.latitude])),
          type: 'member',
          id: member.userId,
          name: member.name,
          status: member.status || 'online',
          initials: member.name.split(' ').map(n => n[0]).join('').toUpperCase()
        });
        source.addFeature(memberFeature);
      }
    });
  };

  const handleSOSClick = () => {
    setShowSOS(true);
    setSOSCountdown(5);
    
    const countdown = setInterval(() => {
      setSOSCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdown);
          triggerSOS();
          setShowSOS(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const cancelSOS = () => {
    setShowSOS(false);
    setSOSCountdown(0);
  };

  const triggerSOS = () => {
    if (!currentLocation) {
      toast.error('Location not available for emergency');
      return;
    }

    const emergencyData = {
      location: currentLocation,
      message: 'Emergency SOS activated',
      timestamp: new Date()
    };

    if (socket && isConnected) {
      socket.emit('emergency-sos', emergencyData);
      toast.success('Emergency alert sent to your group');
    } else {
      toast.error('Unable to send emergency alert - not connected');
    }
  };

  const handleLogout = async () => {
    try {
      stopLocationTracking();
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
        activeTab={activeTab}
        onTabChange={setActiveTab}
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
          isTrackingLocation={isTrackingLocation}
        />

        {/* Map Container */}
        <div className="flex-1 relative">
          {/* Map */}
          <div 
            ref={mapRef} 
            className="absolute inset-0 bg-gray-200"
            style={{ cursor: 'grab' }}
          />

          {/* Map Controls */}
          <div className="absolute top-4 right-4 flex flex-col space-y-2">
            {/* Location Status */}
            <div className="bg-white rounded-lg shadow-lg p-3 text-sm">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${isTrackingLocation ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium">
                  {isTrackingLocation ? 'Location Active' : 'Location Inactive'}
                </span>
              </div>
              {currentLocation && (
                <div className="text-gray-600 text-xs mt-1">
                  Accuracy: {Math.round(currentLocation.accuracy)}m
                </div>
              )}
            </div>

            {/* Connection Status */}
            <div className="bg-white rounded-lg shadow-lg p-3 text-sm">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="text-gray-600 text-xs mt-1">
                {onlineMembers.length} members online
              </div>
            </div>
          </div>

          {/* SOS Button */}
          <div className="absolute bottom-8 right-8">
            {showSOS ? (
              <div className="bg-white rounded-full p-4 shadow-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600 mb-2">
                    {sosCountdown}
                  </div>
                  <button
                    onClick={cancelSOS}
                    className="btn btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleSOSClick}
                className="sos-button text-white p-4 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 w-16 h-16 flex items-center justify-center"
              >
                <ExclamationTriangleIcon className="h-8 w-8" />
              </button>
            )}
          </div>

          {/* Quick Stats */}
          <div className="absolute bottom-8 left-8 bg-white rounded-lg shadow-lg p-4 min-w-48">
            <h3 className="font-semibold text-gray-900 mb-3">Quick Stats</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Online Members:</span>
                <span className="font-medium">{onlineMembers.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Your Status:</span>
                <span className="font-medium text-green-600">
                  {isTrackingLocation ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Messages:</span>
                <span className="font-medium">{groupMessages.length}</span>
              </div>
            </div>
          </div>

          {/* Location Permission Prompt */}
          {locationPermission === 'denied' && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl p-6 max-w-md">
              <div className="text-center">
                <MapPinIcon className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Location Access Required
                </h3>
                <p className="text-gray-600 mb-4">
                  Maarga needs location access to provide safety features and track your group.
                </p>
                <button
                  onClick={requestLocationPermission}
                  className="btn btn-primary w-full"
                >
                  Enable Location
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;