import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isAuthenticated } from '../utils/auth';

/**
 * ProtectedRoute component to wrap routes that require authentication
 */
const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const auth = isAuthenticated();

  if (!auth) {
    // Redirect to login page, but save the current location they were trying to go to
    return <Navigate to="/user/login" state={{ from: location, message: 'Please login to access this page.' }} replace />;
  }

  return children;
};

export default ProtectedRoute;
