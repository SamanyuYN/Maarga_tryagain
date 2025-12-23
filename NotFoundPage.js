import React from 'react';
import { Link } from 'react-router-dom';
import { MapPinIcon } from '@heroicons/react/24/outline';

const NotFoundPage = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          {/* Logo */}
          <div className="flex justify-center items-center mb-8">
            <MapPinIcon className="h-16 w-16 text-blue-600" />
          </div>
          
          {/* 404 */}
          <div className="mb-8">
            <h1 className="text-9xl font-bold text-blue-600 mb-4">404</h1>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Route Not Found
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Looks like you've taken a wrong turn. The page you're looking for doesn't exist.
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-4">
            <Link
              to="/"
              className="btn btn-primary w-full sm:w-auto"
            >
              Back to Home
            </Link>
            
            <Link
              to="/dashboard"
              className="btn btn-outline w-full sm:w-auto block sm:inline-block sm:ml-4"
            >
              Go to Dashboard
            </Link>
          </div>

          {/* Help Text */}
          <div className="mt-12 text-center">
            <p className="text-sm text-gray-500">
              Need help? Contact our support team or check the{' '}
              <a href="#" className="text-blue-600 hover:text-blue-500 underline">
                help center
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;