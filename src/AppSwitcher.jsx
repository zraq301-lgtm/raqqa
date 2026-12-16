import React, { Component, useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import App from './App';
import ProfileSetup from './pages/ProfileSetup';
import { initializeNotificationsSyncListener } from './services/PendingNotificationsSync';
import { getInternalProfile, updateInternalProfile } from './services/authService';
import AppThemeProvider from './components/AppThemeProvider';

class ErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error, info) { console.error('Raqqa UI error:', error, info); }
  render() { return this.state.hasError ? <div dir="rtl" style={{ padding: 32, textAlign: 'center' }}>تعذر عرض الصفحة الآن. حاولي إعادة تحميلها.<br /><button onClick={() => window.location.reload()}>إعادة التحميل</button></div> : this.props.children; }
}

export default function AppSwitcher({ onAuthenticated }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      initializeNotificationsSyncListener();
    } catch (error) {
      // لا ينبغي أن يمنع فشل مستمع اختياري ظهور واجهة التطبيق.
      console.warn('Notification sync listener unavailable:', error?.message || error);
    }
    let disposed = false;
    let appStateListener = null;
    let initialized = false;

    const restoreInternalProfile = () => {
      if (disposed) return;
      let profile = null;
      try {
        profile = getInternalProfile();
      } catch (error) {
        console.warn('Profile restore failed; showing profile setup:', error?.message || error);
      }
      setUser((previous) => {
        if (previous?.id && profile?.id && previous.id === profile.id) return previous;
        return profile || null;
      });
      // عدم وجود بروفايل يعني الانتقال إلى شاشة إنشاء البروفايل، وليس
      // إبقاء شاشة «جارٍ التحميل» ظاهرة بلا نهاية.
      setLoading(false);
      if (!initialized && profile) onAuthenticated?.();
      initialized = true;
    };

    restoreInternalProfile();
    // حارس أخير للأجهزة التي يتأخر فيها localStorage أو Capacitor.
    const startupSafetyTimer = window.setTimeout(() => {
      if (!disposed) setLoading(false);
    }, 4000);
    document.addEventListener('visibilitychange', restoreInternalProfile);
    window.addEventListener('pageshow', restoreInternalProfile);
    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) restoreInternalProfile();
    }).then((listener) => {
      if (disposed) void listener.remove();
      else appStateListener = listener;
    }).catch((error) => console.warn('App resume listener unavailable:', error?.message || error));

    return () => {
      disposed = true;
      window.clearTimeout(startupSafetyTimer);
      document.removeEventListener('visibilitychange', restoreInternalProfile);
      window.removeEventListener('pageshow', restoreInternalProfile);
      if (appStateListener) void appStateListener.remove();
    };
  }, [onAuthenticated]);

  const completeProfile = (profile) => {
    setUser(profile);
    onAuthenticated?.();
  };

  const handleUserUpdated = (nextUser) => {
    if (!nextUser) {
      setUser(null);
      return;
    }
    const updated = updateInternalProfile(nextUser) || nextUser;
    setUser(updated);
  };

  if (loading) return (
    <div className="app-loading-screen" dir="rtl" role="status" aria-live="polite">
      <div className="app-loading-orbit" aria-hidden="true"><span>♡</span></div>
      <p>جارٍ التحميل…</p>
      <small>لحظات ونكون معكِ</small>
    </div>
  );

  return <AppThemeProvider><ErrorBoundary>{user ? <App user={user} onUserUpdated={handleUserUpdated} /> : <ProfileSetup onComplete={completeProfile} />}</ErrorBoundary></AppThemeProvider>;
}
