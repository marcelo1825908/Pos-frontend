import React, { useState, useEffect, useRef } from 'react';

import API_BASE_URL from '../config/api';

const DeviceLoginModal = ({ onSuccess }) => {
  const [deviceId, setDeviceId] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [location, setLocation] = useState('');
  const [password, setPassword] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showRegistration, setShowRegistration] = useState(false);
  const [loginDeviceId, setLoginDeviceId] = useState('');
  const [iconClickCount, setIconClickCount] = useState(0);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showDeviceNotFoundModal, setShowDeviceNotFoundModal] = useState(false);
  const [duplicateDeviceId, setDuplicateDeviceId] = useState('');
  const clickTimeoutRef = useRef(null);

  // Check if device is already registered
  useEffect(() => {
    const savedDeviceId = localStorage.getItem('device_id');
    const savedDeviceName = localStorage.getItem('device_name');
    
    if (savedDeviceId && savedDeviceName) {
      // Try to verify the device is still valid
      verifyDevice(savedDeviceId, savedDeviceName);
    }
  }, []);

  const verifyDevice = async (id, name) => {
    try {
      const response = await fetch(`${API_BASE_URL}/terminals/device/${id}`);
      if (response.ok) {
        const data = await response.json();
        if (data.name === name) {
          // Check if device status is pending - if so, don't auto-login
          if (data.status === 'pending') {
            // Clear saved data and show login page
            localStorage.removeItem('device_id');
            localStorage.removeItem('device_name');
            localStorage.removeItem('device_location');
            return;
          }
          
          // Only proceed if device is active
          if (data.status === 'active') {
            // Device is valid and active, proceed
            // Update last seen
            await fetch(`${API_BASE_URL}/terminals/heartbeat`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ device_id: id }),
            });
            startHeartbeat(id);
            onSuccess(data);
            return;
          }
        }
      }
    } catch (error) {
      console.error('Device verification failed:', error);
    }
    // If verification fails, clear saved data
    localStorage.removeItem('device_id');
    localStorage.removeItem('device_name');
    localStorage.removeItem('device_location');
  };

  const generateDeviceId = () => {
    // Generate a unique device ID based on machine info
    const hostname = window.location.hostname || 'unknown';
    const timestamp = Date.now().toString(36);
    return `TERMINAL-${hostname.toUpperCase()}-${timestamp.slice(-6)}`;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (!loginDeviceId.trim() || !loginPassword.trim()) {
        setError('Please enter both Device ID and Password');
        setLoading(false);
        return;
      }

      // Verify device login with password
      const response = await fetch(`${API_BASE_URL}/terminals/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          device_id: loginDeviceId,
          password: loginPassword
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        // Device verified, proceed
        // Update last seen
        await fetch(`${API_BASE_URL}/terminals/heartbeat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ device_id: data.device_id }),
        });
        
        localStorage.setItem('device_id', data.device_id);
        localStorage.setItem('device_name', data.name);
        if (data.location) {
          localStorage.setItem('device_location', data.location);
        }
        startHeartbeat(data.device_id);
        onSuccess(data);
      } else {
        const errorData = await response.json();
        if (response.status === 404 || errorData.code === 'DEVICE_NOT_FOUND') {
          // Device not found, show modal
          setShowDeviceNotFoundModal(true);
          setLoading(false);
        } else if (response.status === 403 && errorData.code === 'DEVICE_PENDING') {
          // Device is pending approval
          setShowPendingModal(true);
          setLoading(false);
        } else {
          setError(errorData.error || 'Invalid Device ID or Password');
          setLoading(false);
        }
      }
    } catch (err) {
      setError('Failed to connect to server. Please try again.');
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Calculate finalDeviceId outside try block so it's available in catch
    const finalDeviceId = deviceId || generateDeviceId();

    try {
      if (!password.trim()) {
        setError('Please enter a password');
        setLoading(false);
        return;
      }
      
      // Check if device ID is provided and not empty
      if (!finalDeviceId || !finalDeviceId.trim()) {
        setError('Device ID is required');
        setLoading(false);
        return;
      }

      await registerDevice(finalDeviceId.trim(), deviceName, location, password);
    } catch (err) {
      const errorMessage = err.message || 'Failed to register device';
      
      // Check if it's a duplicate device ID error
      if (errorMessage.toLowerCase().includes('already registered') || 
          errorMessage.toLowerCase().includes('duplicate')) {
        setDuplicateDeviceId(finalDeviceId.trim());
        setShowDuplicateModal(true);
      } else {
        setError(errorMessage);
      }
      setLoading(false);
    }
  };

  const registerDevice = async (id, name, loc, pwd) => {
    try {
      const response = await fetch(`${API_BASE_URL}/terminals/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          device_id: id,
          name: name,
          location: loc || '',
          password: pwd || ''
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Registration failed');
      }

      const data = await response.json();
      
      // After successful registration, go back to login page
      // Clear registration form
      setDeviceId('');
      setDeviceName('');
      setLocation('');
      setPassword('');
      setShowRegistration(false);
      setError('');
      setLoading(false);
      
      // Show success message
      setSuccessMessage('Device registered successfully! Please wait for admin approval before logging in.');
      
      // Clear success message after 5 seconds
      setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
    } catch (err) {
      throw err;
    }
  };

  const startHeartbeat = (deviceId) => {
    // Send heartbeat every 2 minutes
    setInterval(async () => {
      try {
        await fetch(`${API_BASE_URL}/terminals/heartbeat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ device_id: deviceId }),
        });
      } catch (error) {
        console.error('Heartbeat failed:', error);
      }
    }, 2 * 60 * 1000);
  };

  const handleIconClick = () => {
    // Clear existing timeout
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }

    const newCount = iconClickCount + 1;
    setIconClickCount(newCount);

    if (newCount >= 5) {
      // Show registration page
      setShowRegistration(true);
      setIconClickCount(0);
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
        clickTimeoutRef.current = null;
      }
    } else {
      // Reset counter after 3 seconds if not reached 5
      clickTimeoutRef.current = setTimeout(() => {
        setIconClickCount(0);
        clickTimeoutRef.current = null;
      }, 3000);
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
    };
  }, []);

  return (
    <>
      {/* Device Not Found Modal */}
      {showDeviceNotFoundModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-yellow-100 rounded-full">
              <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-black">Device Not Found</h2>
            <p className="text-gray-600 text-center mb-2 text-black">
              The Device ID <span className="font-semibold text-gray-900">{loginDeviceId}</span> is not registered.
            </p>
            <p className="text-sm text-gray-500 text-center mb-6 text-black">
              Would you like to register this device?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeviceNotFoundModal(false);
                  setLoginDeviceId('');
                  setLoginPassword('');
                }}
                className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg hover:bg-gray-400 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDeviceNotFoundModal(false);
                  setDeviceId(loginDeviceId);
                  setShowRegistration(true);
                }}
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Register
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Device Pending Approval Modal */}
      {showPendingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-orange-100 rounded-full">
              <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-black">Device Pending Approval</h2>
            <p className="text-gray-600 text-center mb-2 text-black">
              Your device <span className="font-semibold text-gray-900">{loginDeviceId}</span> is pending admin approval.
            </p>
            <p className="text-sm text-gray-500 text-center mb-6 text-black">
              Please wait for the administrator to approve your device before you can login.
            </p>
            <button
              onClick={() => {
                setShowPendingModal(false);
                setLoginPassword('');
              }}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Duplicate Device ID Modal */}
      {showDuplicateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-center mb-2 text-black">Duplicate Device ID</h2>
            <p className="text-gray-600 text-center mb-2 text-black">
              The Device ID <span className="font-semibold text-gray-900">{duplicateDeviceId}</span> is already registered.
            </p>
            <p className="text-sm text-gray-500 text-center mb-6 text-black">
              Please use a different Device ID to continue.
            </p>
            <button
              onClick={() => {
                setShowDuplicateModal(false);
                setDuplicateDeviceId('');
                setDeviceId('');
              }}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              OK
            </button>
          </div>
        </div>
      )}

      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8 w-full max-w-md shadow-2xl">
        {!showRegistration ? (
          <>
            {/* Login Form */}
            <div className="text-center mb-6">
              <svg 
                className="w-16 h-16 mx-auto mb-4 text-blue-600 cursor-pointer hover:text-blue-700 transition-colors" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
                onClick={handleIconClick}
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <h2 className="text-3xl font-bold text-black mb-2">Device Login</h2>
              <p className="text-black">Please enter your Device ID to continue</p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded-lg">
                {successMessage}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Device ID *
                </label>
                <input
                  type="text"
                  required
                  value={loginDeviceId}
                  onChange={(e) => setLoginDeviceId(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="Enter your Device ID"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="Enter your Password"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !loginDeviceId.trim() || !loginPassword.trim()}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold text-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>
          </>
        ) : (
          <>
            {/* Registration Form */}
            <div className="text-center mb-6">
              <svg 
                className="w-16 h-16 mx-auto mb-4 text-blue-600 cursor-pointer hover:text-blue-700 transition-colors" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
                onClick={handleIconClick}
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <h2 className="text-3xl font-bold text-black mb-2">Device Registration</h2>
              <p className="text-black">Please register this device to continue</p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Device ID
                </label>
                <input
                  type="text"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="Auto-generated if left empty"
                />
                <p className="mt-1 text-xs text-black">
                  Leave empty to auto-generate a unique ID
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Device Name *
                </label>
                <input
                  type="text"
                  required
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="e.g., Main Kiosk, Entrance Terminal"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Location (Optional)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="e.g., Entrance Hall, Main Floor"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-lg text-black"
                  placeholder="Enter a password for this device"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowRegistration(false);
                    setError('');
                    setDeviceId('');
                    setDeviceName('');
                    setLocation('');
                    setPassword('');
                  }}
                  className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg font-semibold text-lg hover:bg-gray-400 transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading || !deviceName.trim() || !password.trim()}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold text-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {loading ? 'Registering...' : 'Register'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
    </>
  );
};

export default DeviceLoginModal;

