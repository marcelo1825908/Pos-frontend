import React, { useEffect, useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { VersionProvider, useVersion } from './context/VersionContext';
import VersionSelectionScreen from './pages/VersionSelectionScreen';
import POSApp from './apps/POSApp';
import MosqueApp from './apps/MosqueApp';
import DeviceLoginModal from './components/DeviceLoginModal';
import LoadingSpinner from './components/LoadingSpinner';

// Component to handle automatic mosque redirect
const MosqueRedirect = () => {
  const { changeVersion } = useVersion();
  
  useEffect(() => {
    // Automatically set version to mosque
    changeVersion('mosque');
  }, [changeVersion]);
  
  return <Navigate to="/mosque" replace />;
};

function App() {
  const [deviceRegistered, setDeviceRegistered] = useState(false);
  const [checkingDevice, setCheckingDevice] = useState(true);

  useEffect(() => {
    // Check if device is already registered
    const deviceId = localStorage.getItem('device_id');
    const deviceName = localStorage.getItem('device_name');
    
    if (deviceId && deviceName) {
      // Verify device is still valid
      verifyDevice(deviceId, deviceName);
    } else {
      setCheckingDevice(false);
    }
  }, []);

  const verifyDevice = async (deviceId, deviceName) => {
    try {
      const response = await fetch(`https://possystembackend-production.up.railway.app/api/terminals/device/${deviceId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.name === deviceName) {
          // Device is valid
          setDeviceRegistered(true);
          // Start heartbeat
          startHeartbeat(deviceId);
        } else {
          // Device name mismatch, clear and show registration
          localStorage.removeItem('device_id');
          localStorage.removeItem('device_name');
          localStorage.removeItem('device_location');
        }
      } else {
        // Device not found, clear and show registration
        localStorage.removeItem('device_id');
        localStorage.removeItem('device_name');
        localStorage.removeItem('device_location');
      }
    } catch (error) {
      console.error('Device verification failed:', error);
      // On error, still allow access but will need to register
    } finally {
      setCheckingDevice(false);
    }
  };

  const startHeartbeat = (deviceId) => {
    // Send heartbeat every 2 minutes
    setInterval(async () => {
      try {
        await fetch('https://possystembackend-production.up.railway.app/api/terminals/heartbeat', {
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

  const handleDeviceRegistered = (terminal) => {
    setDeviceRegistered(true);
    startHeartbeat(terminal.device_id);
  };

  if (checkingDevice) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <LoadingSpinner size="lg" text="Initializing..." fullScreen={false} />
      </div>
    );
  }

  return (
    <ThemeProvider>
      <VersionProvider>
        {!deviceRegistered ? (
          <DeviceLoginModal onSuccess={handleDeviceRegistered} />
        ) : (
          <Router>
            <Routes>
              {/* Automatically redirect to mosque */}
              <Route path="/" element={<MosqueRedirect />} />
              
              {/* Version selection screen (accessible via /versions) */}
              <Route path="/versions" element={<VersionSelectionScreen />} />
              
              {/* Regular POS Application Routes */}
              <Route path="/pos/*" element={<POSApp />} />
              
              {/* Mosque Application Routes */}
              <Route path="/mosque/*" element={<MosqueApp />} />
              
              {/* Catch-all route: redirect to mosque */}
              <Route path="*" element={<Navigate to="/mosque" replace />} />
            </Routes>
          </Router>
        )}
      </VersionProvider>
    </ThemeProvider>
  );
}

export default App;
