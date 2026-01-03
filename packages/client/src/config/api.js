// API Configuration
// Use Railway backend URL in production, localhost in development
const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://possystembackend-production.up.railway.app/api';
// const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';


export default API_BASE_URL;

