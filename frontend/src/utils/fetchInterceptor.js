import { logout } from './auth';
import { API_URL } from '../config/api';

/**
 * Global fetch interceptor to handle:
 * 1. Request: Automatic injection of Authorization headers
 * 2. Response: Detection of session expiry (401/403)
 */
const originalFetch = window.fetch;

window.fetch = async (...args) => {
  let [resource, config] = args;

  // --- 1. Request Interception ---
  // Automatically attach auth tokens for requests to our own API
  if (typeof resource === 'string' && resource.startsWith(API_URL)) {
    // Avoid attaching tokens to login/signup/forgot-password routes to keep it clean
    const isPublicAuthRoute = resource.includes('/auth/login') || resource.includes('/auth/signup') || resource.includes('/auth/forgot-password');
    
    if (!isPublicAuthRoute) {
      // Determine context (Admin vs User)
      const isAdminRoute = resource.includes('/admin/') || resource.includes('/prop/admin');
      const tokenKey = isAdminRoute ? 'adminToken' : 'token';
      const token = localStorage.getItem(tokenKey);

      if (token) {
        config = config || {};
        const existingHeaders = config.headers || {};
        
        // Merge headers: preserve existing headers, but add Authorization if missing
        if (existingHeaders instanceof Headers) {
          if (!existingHeaders.has('Authorization')) {
            existingHeaders.set('Authorization', `Bearer ${token}`);
          }
        } else {
          config.headers = {
            'Authorization': `Bearer ${token}`,
            ...existingHeaders,
          };
        }
        
        // Update args for the original fetch call
        args[1] = config;
      }
    }
  }

  // --- 2. Response Interception ---
  try {
    const response = await originalFetch(...args);
    
    // Check for 401 (Unauthorized) or 403 (Forbidden - used for blocked/banned)
    if (response.status === 401 || response.status === 403) {
      // Don't trigger logout for login or signup attempts that fail natively
      const url = typeof resource === 'string' ? resource : '';
      const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/signup');
      
      if (!isAuthAttempt) {
        console.warn(`[Security] API returned ${response.status}. Session potentially expired or account restricted. Logging out...`);
        logout();
      }
    }
    
    return response;
  } catch (error) {
    // Basic network errors don't trigger logout
    throw error;
  }
};
