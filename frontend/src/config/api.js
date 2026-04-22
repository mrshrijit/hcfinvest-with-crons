// API Configuration - Use environment variable for production
export const API_BASE_URL = import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? window.location.origin
    : 'http://localhost:5002');
export const API_URL = `${API_BASE_URL}/api`
