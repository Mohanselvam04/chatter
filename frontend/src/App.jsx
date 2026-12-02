import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ChatPage from './pages/ChatPage';

function AppContent() {
  const { user, loading } = useAuth();
  const [authView, setAuthView] = useState(() => {
    try {
      const search = window.location.search;
      const pathname = window.location.pathname;
      if (
        pathname.includes('reset-password') ||
        search.includes('view=forgot-password') ||
        search.includes('oobCode=') ||
        search.includes('code=') ||
        search.includes('token=')
      ) {
        return 'forgot-password';
      }
    } catch (_e) {}
    return 'login';
  });

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#0B0E14] text-[#00E5FF] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#00E5FF] to-[#6366F1] flex items-center justify-center animate-spin">
          <div className="w-8 h-8 rounded-xl bg-[#0B0E14]" />
        </div>
        <p className="text-xs text-[#94A3B8] tracking-wider uppercase font-semibold">
          Connecting to Chatter Cloud...
        </p>
      </div>
    );
  }

  // Not logged in -> Show Auth Views
  if (!user) {
    if (authView === 'register') {
      return <RegisterPage onNavigate={setAuthView} />;
    }
    if (authView === 'forgot-password') {
      return <ForgotPasswordPage onNavigate={setAuthView} />;
    }
    return <LoginPage onNavigate={setAuthView} />;
  }

  // Authenticated -> Render real Chat workspace
  return <ChatPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
