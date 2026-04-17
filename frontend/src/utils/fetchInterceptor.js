import { logout } from './auth';

/**
 * Global fetch interceptor to handle session expiry (401/403)
 */
const originalFetch = window.fetch;

window.fetch = async (...args) => {
  try {
    const response = await originalFetch(...args);
    
    // Check for 401 (Unauthorized) or 403 (Forbidden - used for blocked/banned)
    if (response.status === 401 || response.status === 403) {
      // Don't trigger logout for login or signup attempts that fail
      const url = args[0] || '';
      const isAuthPath = typeof url === 'string' && (url.includes('/auth/login') || url.includes('/auth/signup'));
      
      if (!isAuthPath) {
        console.warn(`[Security] API returned ${response.status}. Session potentially expired or account restricted. Logging out...`);
        logout();
      }
    }
    
    return response;
  } catch (error) {
    // Basic network errors don't trigger logout, just pass them through
    throw error;
  }
};
