import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const ErrorPage = ({ error, resetError }) => {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-24 w-24 rounded-full bg-red-100 mb-6">
            <svg className="h-12 w-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Oops! Something went wrong
          </h1>
          
          <p className="text-lg text-gray-600 mb-8">
            We're sorry for the inconvenience. The application encountered an unexpected error.
          </p>

          <div className="space-y-4">
            {resetError && (
              <button
                onClick={resetError}
                className="btn btn-primary w-full sm:w-auto"
              >
                Try Again
              </button>
            )}
            
            <Link
              to="/"
              className="btn btn-outline w-full sm:w-auto block sm:inline-block"
            >
              Go to Home
            </Link>
          </div>

          {error && (
            <div className="mt-8">
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="text-sm text-gray-500 hover:text-gray-700 underline"
              >
                {showDetails ? 'Hide' : 'Show'} Error Details
              </button>
              
              {showDetails && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-left">
                  <h3 className="text-sm font-medium text-red-800 mb-2">Error Details:</h3>
                  <pre className="text-xs text-red-700 whitespace-pre-wrap overflow-x-auto">
                    {error.toString()}
                  </pre>
                  {error.stack && (
                    <pre className="text-xs text-red-600 whitespace-pre-wrap overflow-x-auto mt-2">
                      {error.stack}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ErrorPage;