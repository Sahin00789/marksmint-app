import React from 'react';
import { Toaster, type ToastPosition } from 'react-hot-toast';

const MOBILE_TOAST_QUERY = '(max-width: 640px)';

/** Bottom on phones (above navigation/safe area), top-right on larger screens. */
function useToastPosition(): ToastPosition {
  const [isMobile, setIsMobile] = React.useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_TOAST_QUERY).matches,
  );

  React.useEffect(() => {
    const media = window.matchMedia(MOBILE_TOAST_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isMobile ? 'bottom-center' : 'top-right';
}

/**
 * Single toast host for the whole app. Mounted outside AuthProvider so it is
 * available on auth pages and during session restoration, and rendered above
 * modal portals (which use z-index 70).
 */
export const AppToaster: React.FC = () => {
  const position = useToastPosition();

  return (
    <Toaster
      position={position}
      gutter={8}
      containerStyle={{ zIndex: 10000 }}
      toastOptions={{
        duration: 4500,
        style: {
          background: '#fff',
          color: '#0F172A',
          border: '1px solid #E2E8F0',
          borderRadius: 12,
          boxShadow: '0 10px 15px -3px rgba(15, 23, 42, 0.12)',
          fontSize: 13,
          padding: '10px 14px',
        },
        success: { iconTheme: { primary: '#0F766E', secondary: '#fff' } },
        error: { iconTheme: { primary: '#E11D48', secondary: '#fff' } },
      }}
    />
  );
};
