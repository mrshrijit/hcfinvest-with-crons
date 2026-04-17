import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isAdminAuthenticated } from '../utils/auth';

/**
 * AdminProtectedRoute component to wrap admin routes
 */
const AdminProtectedRoute = ({ children }) => {
  const location = useLocation();
  const auth = isAdminAuthenticated();

  if (!auth) {
    // Redirect to admin login page
    return <Navigate to="/admin/login" state={{ from: location, message: 'Admin login required.' }} replace />;
  }

  return children;
};

export default AdminProtectedRoute;
