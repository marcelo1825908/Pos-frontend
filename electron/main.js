const { app, BrowserWindow } = require('electron');
const path = require('path');

// Check if running in development or production
const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.js');  
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    backgroundColor: '#1a1a1a', // Dark theme background
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true // Enable web security for Railway backend
    },
    show: false, // Don't show until ready
    titleBarStyle: 'default',
    frame: true
  });

  // In development, load from the React dev server
  // In production, load from the built files
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    // Production: Load from build folder
    // The React app will connect to Railway backend automatically
    const fs = require('fs');
    let indexPath;
    
    if (app.isPackaged) {
      // Packaged app - build folder is unpacked in resources
      indexPath = path.join(process.resourcesPath, 'app.asar.unpacked', 'packages', 'client', 'build', 'index.html');
      // Fallback paths
      if (!fs.existsSync(indexPath)) {
        indexPath = path.join(__dirname, '../../packages/client/build/index.html');
      }
      if (!fs.existsSync(indexPath)) {
        indexPath = path.join(process.resourcesPath, 'packages', 'client', 'build', 'index.html');
      }
    } else {
      // Unpacked app (development build)
      indexPath = path.join(__dirname, '../packages/client/build/index.html');
    }
    
    console.log('Loading index.html from:', indexPath);
    console.log('File exists:', fs.existsSync(indexPath));
    
    if (fs.existsSync(indexPath)) {
      mainWindow.loadFile(indexPath);
    } else {
      console.error('❌ index.html not found at:', indexPath);
      mainWindow.loadURL('data:text/html,<h1>Build Error</h1><p>index.html not found. Please rebuild the application.</p><p>Expected path: ' + indexPath + '</p>');
    }
  }

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (isDev) {
      mainWindow.focus();
    }
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    // Window closed
  });

  // Handle external links - open in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });

  // Handle failed loads
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Failed to load:', errorCode, errorDescription, validatedURL);
    // Show error in window
    mainWindow.loadURL('data:text/html,<h1>Failed to load application</h1><p>Error: ' + errorDescription + '</p><p>Code: ' + errorCode + '</p><p>URL: ' + validatedURL + '</p>');
  });
  
  // Log console messages
  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log(`[Renderer ${level}]:`, message);
  });
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  console.log('=== POS Desktop Application Starting ===');
  console.log('App Path:', app.getAppPath());
  console.log('Is Packaged:', app.isPackaged);
  console.log('Node Version:', process.version);
  console.log('Electron Version:', process.versions.electron);
  console.log('Backend URL: https://possystembackend-production.up.railway.app/api');
  
  createWindow();

  app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (event, navigationUrl) => {
    event.preventDefault();
    require('electron').shell.openExternal(navigationUrl);
  });
});
