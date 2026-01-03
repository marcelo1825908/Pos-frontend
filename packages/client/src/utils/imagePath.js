/**
 * Utility to resolve image paths correctly in both web and Electron environments
 * In Electron with file:// protocol, absolute paths don't work, so we need to use relative paths
 */

// Check if we're running in Electron
const isElectron = () => {
  return typeof window !== 'undefined' && (
    window.navigator.userAgent.toLowerCase().includes('electron') || 
    window.process?.type === 'renderer' ||
    window.require // Electron exposes require in renderer
  );
};

/**
 * Resolves an image path to work in both web and Electron
 * @param {string} path - The image path (e.g., "/icon kiosk/leden.png")
 * @returns {string} - The resolved path
 */
export const getImagePath = (path) => {
  if (!path) return '';
  
  // If path already starts with http:// or https://, return as is
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  
  // Remove leading slash if present
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  
  // Use PUBLIC_URL if available (React sets this)
  const publicUrl = process.env.PUBLIC_URL || '';
  
  // In Electron, use relative path from the build folder
  // The base href is set to "./" in index.html, so relative paths work
  if (isElectron() || !publicUrl) {
    return `./${cleanPath}`;
  }
  
  // In web development, use PUBLIC_URL + path
  return `${publicUrl}/${cleanPath}`;
};

export default getImagePath;

