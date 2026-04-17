/**
 * Centralized authentication utilities
 */

export const logout = () => {
  const currentPath = window.location.pathname;
  const isAdminPath = currentPath.startsWith('/admin');
  
  // Clear all relevant local storage items
  const itemsToClear = ['token', 'user', 'adminToken', 'adminUser', 'adminRole'];
  itemsToClear.forEach(item => localStorage.removeItem(item));
  
  // Force redirect to the appropriate login page
  if (isAdminPath) {
    if (currentPath !== '/admin/login') {
      window.location.href = '/admin/login?expired=true';
    }
  } else {
    // Check if we are already on a login/signup page to avoid loops
    const isAuthPath = currentPath.includes('/login') || currentPath.includes('/signup');
    if (!isAuthPath) {
      window.location.href = '/user/login?expired=true';
    }
  }
};

export const isAuthenticated = () => {
  const token = localStorage.getItem('token');
  if (!token) return false;
  
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64));
    const now = Math.floor(Date.now() / 1000);
    
    return payload.exp > now;
  } catch (e) {
    return false;
  }
};

export const isAdminAuthenticated = () => {
  const token = localStorage.getItem('adminToken');
  if (!token) return false;
  
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64));
    const now = Math.floor(Date.now() / 1000);
    
    return payload.exp > now;
  } catch (e) {
    return false;
  }
};

export const authHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export const adminAuthHeaders = () => {
  const token = localStorage.getItem('adminToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};
