/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Login';
import Layout from './components/Layout';

function AppContent() {
  const { user, profile, loading, profileLoaded, logOut } = useAuth();

  if (loading || (user && !profileLoaded)) {
    return (
      <div className="min-h-screen bg-[#f5f5f0] flex items-center justify-center">
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm font-bold uppercase tracking-widest text-gray-400 font-sans">Booting Shachaal OS...</p>
        </div>
      </div>
    );
  }

  if (user && profileLoaded && profile) {
    if (!profile.isWhitelisted && profile.email !== 'gmaurice101@gmail.com') {
      return (
        <div className="min-h-screen bg-[#f5f5f0] flex items-center justify-center p-4">
          <div className="space-y-4 text-center max-w-md bg-white p-8 rounded-3xl shadow-xl border border-gray-100">
            <div className="w-16 h-16 bg-yellow-100 text-yellow-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold font-serif text-gray-900">Account Pending</h2>
            <p className="text-sm text-gray-500">Your account ({profile.email}) is awaiting approval from the System Admin. Please contact the administrator to be whitelisted.</p>
            <button onClick={() => logOut()} className="mt-6 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-bold uppercase tracking-widest text-xs transition-colors w-full">
              Sign Out
            </button>
          </div>
        </div>
      );
    }
    return <Layout />;
  }

  return <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
