import { useEffect, useRef } from 'react';

/**
 * Lightweight Google Analytics 4 (gtag) wrapper with strict privacy guards.
 */

// Safe dispatcher that checks for window.gtag
export const trackEvent = (eventName, params = {}) => {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    try {
      window.gtag('event', eventName, params);
    } catch (_err) {
      // Non-blocking telemetry failure
    }
  }
};

/**
 * Tracks virtual screen/page navigation in the SPA
 */
export const trackScreen = (screenName) => {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;

  try {
    window.gtag('event', 'screen_view', {
      app_name: 'CATalyze',
      screen_name: screenName
    });

    window.gtag('config', 'G-VPEBJJWF8Y', {
      page_title: `CATalyze — ${screenName.charAt(0).toUpperCase() + screenName.slice(1)}`,
      page_path: `/#${screenName}`
    });
  } catch (_err) {}
};

/**
 * Tracks engagement duration spent on a specific view/tab
 */
export const trackViewTime = (viewName, durationSeconds) => {
  if (durationSeconds < 2) return; // Filter out accidental rapid clicks

  trackEvent('view_time_spent', {
    view_name: viewName,
    duration_seconds: durationSeconds,
    duration_minutes: Number((durationSeconds / 60).toFixed(1))
  });
};

/**
 * Custom React Hook: Automatically tracks screen views and engagement time
 * per tab in App.jsx.
 */
export const useViewTimeTracker = (activeTab) => {
  const tabRef = useRef(activeTab);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const prevTab = tabRef.current;
    const elapsed = Math.round((Date.now() - startRef.current) / 1000);

    // If user spent time on previous tab, record it
    if (elapsed >= 2 && prevTab) {
      trackViewTime(prevTab, elapsed);
    }

    // Reset clock and record new screen
    tabRef.current = activeTab;
    startRef.current = Date.now();
    trackScreen(activeTab);

    // Capture time spent when the browser tab is closed/navigated away
    const handleUnload = () => {
      const finalElapsed = Math.round((Date.now() - startRef.current) / 1000);
      if (finalElapsed >= 2 && tabRef.current) {
        trackViewTime(tabRef.current, finalElapsed);
      }
    };

    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [activeTab]);
};
