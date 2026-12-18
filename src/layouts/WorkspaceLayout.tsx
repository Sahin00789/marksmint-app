import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, useOutlet } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '../stores/auth.store.js';
import { useUiStore } from '../stores/ui.store.js';
import { useAcademicYears } from '../hooks/useAcademicYears.js';
import {
  ADMIN_NAV_ITEMS,
  TEACHER_NAV_ITEMS,
  MOBILE_BOTTOM_NAV_IDS,
  ADMIN_PROFILE_SCREEN_ITEMS,
  TEACHER_PROFILE_SCREEN_ITEMS,
  type NavItemConfig,
} from '../constants/nav.js';
import { DesktopSidenav } from '../components/layout/DesktopSidenav.js';
import { DesktopTopbar } from '../components/layout/DesktopTopbar.js';
import { MobileTopbar } from '../components/layout/MobileTopbar.js';
import { MobileBottomNav } from '../components/layout/MobileBottomNav.js';
import { HamburgerMenu } from '../components/layout/HamburgerMenu.js';
import { SecondaryScreenTopbar, getHistoryIndex } from '../components/layout/SecondaryScreenAdapter.js';
import { SuppressPageHeadingContext } from '../components/ui/PageHeader.js';
import { AcademicYearSwitcherModal } from '../components/academic/AcademicYearSwitcherModal.js';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.js';
import { RouteLoader } from '../components/ui/AppLoader.js';
import { PageTransition } from '../components/motion/PageTransition.js';
import { notifySuccess } from '../utils/toast.js';
import { useNotificationStore } from '../stores/notification.store.js';
import { authApi } from '../services/endpoints/auth.api.js';

// The Subjects and Co-curricular tabs are aliases of the Classes & Subjects
// screen. Resolve them to the canonical route so the shell treats all three
// tabs as the same secondary screen instead of stacking a second page title.
const NAV_PATH_ALIASES: Record<string, string> = {
  '/schooladmin/subjects': '/schooladmin/classes',
  '/schooladmin/co-scholastic': '/schooladmin/classes',
};

export const WorkspaceLayout: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const school = useAuthStore((state) => state.school);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const outlet = useOutlet();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // Captured once when the shell mounts. History entries pushed after this are
  // the only ones we know belong to this app, so the secondary back header can
  // safely use `navigate(-1)` only when the index has advanced past it.
  const [initialHistoryIndex] = useState(getHistoryIndex);
  const academicYearModalOpen = useUiStore((state) => state.academicYearModalOpen);
  const openAcademicYearModal = useUiStore((state) => state.openAcademicYearModal);
  const closeAcademicYearModal = useUiStore((state) => state.closeAcademicYearModal);
  const yearsQuery = useAcademicYears(Boolean(user));
  const activeYear = (yearsQuery.data ?? []).find((year) => year.status === 'ACTIVE') ?? null;
  const yearLabel = yearsQuery.isLoading
    ? 'Loading year…'
    : activeYear
      ? activeYear.name
      : 'No active year';
  // Only the desktop pill has room for the state hint. The mobile chip stays
  // compact so the school name keeps its space.
  const selectedYear = activeYear ? `${yearLabel} (Active)` : yearLabel;

  const isAdmin = user?.role === 'SCHOOL_ADMIN';
  const navItems: NavItemConfig[] = isAdmin ? ADMIN_NAV_ITEMS : TEACHER_NAV_ITEMS;
  const profileScreenItems = isAdmin ? ADMIN_PROFILE_SCREEN_ITEMS : TEACHER_PROFILE_SCREEN_ITEMS;
  const schoolProfilePath = isAdmin ? '/schooladmin/school' : '/teacher/school';
  const userProfilePath = isAdmin ? '/schooladmin/profile' : '/teacher/profile';

  const highFreqItems = navItems.filter((i) => i.isHighFrequency);
  const lowFreqItems = navItems.filter((i) => !i.isHighFrequency);

  const mobileTabIds = MOBILE_BOTTOM_NAV_IDS[isAdmin ? 'SCHOOL_ADMIN' : 'TEACHER'];
  const bottomTabs = mobileTabIds
    .map((id) => navItems.find((item) => item.id === id))
    .filter((item): item is NavItemConfig => Boolean(item));
  const bottomTabIdSet = new Set(bottomTabs.map((item) => item.id));
  const hamburgerHighFreqItems = highFreqItems.filter((item) => !bottomTabIdSet.has(item.id));
  const hamburgerLowFreqItems = lowFreqItems.filter((item) => !bottomTabIdSet.has(item.id));
  const secondaryItems = [
    ...hamburgerLowFreqItems,
    ...profileScreenItems,
  ];
  const matchPath = NAV_PATH_ALIASES[location.pathname] ?? location.pathname;
  const isSecondaryRoute = secondaryItems.some(
    (item) => matchPath === item.path || matchPath.startsWith(`${item.path}/`),
  );

  const activeItem =
    [...navItems, ...profileScreenItems].find(
      (item) => matchPath === item.path || matchPath.startsWith(`${item.path}/`),
    ) || highFreqItems[0];

  // Remember the last non-secondary screen so "Back" never defaults to Students
  // when the user arrived from Marks, Classes, or another Management screen.
  const lastPrimaryPathRef = useRef('');
  useEffect(() => {
    if (!isSecondaryRoute) lastPrimaryPathRef.current = `${location.pathname}${location.search}`;
  }, [isSecondaryRoute, location.pathname, location.search]);

  const defaultSecondaryFallback =
    activeItem?.id === 'marksheets'
      ? '/schooladmin/marks'
      : activeItem?.id === 'co-scholastic-records'
        ? '/schooladmin/classes'
        : highFreqItems[0]?.path ?? '/schooladmin/students';
  // Every secondary screen follows the real back stack so Back returns to the
  // screen the user actually came from. The fallback is only used on a fresh
  // load or deep link, where there is no in-app screen to return to.
  const secondaryFallbackPath = lastPrimaryPathRef.current || defaultSecondaryFallback;

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      // Revokes this device's refresh-token family and clears the session
      // cookies. Going through the API client is required: the logout route is
      // authenticated and CSRF-protected.
      await authApi.logout();
    } catch {
      // Local sign-out must still complete if the server is unreachable.
    } finally {
      clearAuth();
      useNotificationStore.getState().clear();
      setLogoutConfirmOpen(false);
      setIsLoggingOut(false);
      notifySuccess('Signed out successfully.');
      navigate('/auth/login', { replace: true });
    }
  };

  return (
    <div className="app-shell h-dvh overflow-hidden bg-[#F6F7F9] lg:h-screen select-none">
      {/* 1. Desktop Sidenav (Fixed 248px left rail, VidyaSetu style) */}
      <DesktopSidenav
        isAdmin={isAdmin}
        userFullName={user?.fullName || 'User'}
        userEmail={user?.email || ''}
        schoolName={school?.name || 'Academic Institution'}
        schoolDetail={school?.motto || school?.slug || 'Institution'}
        userDetail={isAdmin ? 'School administrator' : 'Teacher'}
        schoolProfilePath={schoolProfilePath}
        userProfilePath={userProfilePath}
        highFreqItems={highFreqItems}
        lowFreqItems={lowFreqItems}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      {/* 2. Main Viewport Container */}
      <div className="flex h-dvh flex-col overflow-hidden lg:ml-[248px] lg:h-screen">
        {/* Desktop Topbar — visible on every desktop screen, including management screens.
            It already hides itself below lg via `hidden ... lg:flex`. */}
        <DesktopTopbar
          schoolName={school?.name || 'MarksMint'}
          branchName={school?.branchName ?? null}
          activeItem={activeItem}
          selectedYear={selectedYear}
          onYearClick={isAdmin ? openAcademicYearModal : undefined}
        />

        {/* Mobile Topbar — secondary screens keep their own back header instead. */}
        {!isSecondaryRoute && (
          <MobileTopbar
            schoolName={school?.name || 'MarksMint'}
            branchName={school?.branchName ?? null}
            schoolLogoUrl={school?.logoUrl ?? null}
            drawerOpen={drawerOpen}
            onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
            selectedYear={yearLabel}
            onYearClick={isAdmin ? openAcademicYearModal : undefined}
          />
        )}

        {/* Scrollable Page Canvas (only this element scrolls) */}
        <main
          className={`scrollbar-hidden flex-1 overflow-y-auto w-full px-2 sm:px-4 md:px-5 ${
            isSecondaryRoute
              ? 'pb-8 pt-0'
              : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-2 sm:pt-4 md:pt-5'
          } lg:pb-8`}
        >
          {/* Secondary screen back topbar (mobile only) — sticky inside the scroll area
              so it stays pinned to the top while the page content scrolls. The canvas
              drops its top padding on secondary routes and the negative horizontal
              margins let the header span the full width. */}
          {isSecondaryRoute && activeItem && (
            <div className="sticky top-0 z-20 -mx-2 mb-2 sm:-mx-4 sm:mb-4 md:-mx-5 md:mb-5 lg:hidden">
              <SecondaryScreenTopbar
                item={activeItem}
                fallbackPath={secondaryFallbackPath}
                initialHistoryIndex={initialHistoryIndex}
              />
            </div>
          )}

          {/* Keep the route content mounted across navigations so the page does
              not unmount/remount (no exit gap, state and scroll stay put). The
              Suspense boundary lives here, inside the shell, so loading a lazy
              page never replaces the sidebar/topbar with a boot loader. */}
          <React.Suspense fallback={<RouteLoader label="Loading…" />}>
            <PageTransition>
              {isSecondaryRoute ? (
                <SuppressPageHeadingContext.Provider value>
                  {outlet}
                </SuppressPageHeadingContext.Provider>
              ) : (
                outlet
              )}
            </PageTransition>
          </React.Suspense>
        </main>
      </div>

      {/* 3. Mobile Bottom Nav — primary tabs only; everything else lives in the hamburger */}
      {!isSecondaryRoute && <MobileBottomNav primaryItems={bottomTabs} />}

      {/* 4. Mobile Hamburger Drawer */}
      <HamburgerMenu
        isAdmin={isAdmin}
        userFullName={user?.fullName || 'User'}
        userEmail={user?.email || ''}
        schoolName={school?.name || 'Academic Institution'}
        schoolDetail={school?.motto || school?.slug || 'Institution'}
        userDetail={isAdmin ? 'School administrator' : 'Teacher'}
        schoolProfilePath={schoolProfilePath}
        userProfilePath={userProfilePath}
        highFreqItems={hamburgerHighFreqItems}
        lowFreqItems={hamburgerLowFreqItems}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      {isAdmin && (
        <AcademicYearSwitcherModal
          open={academicYearModalOpen}
          onClose={closeAcademicYearModal}
        />
      )}

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Sign out of this device?"
        message="Your current session will be revoked and the saved sign-in on this device will be cleared."
        note="Sign in again with Google or an email code. Other devices stay signed in."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        tone="primary"
        icon={LogOut}
        busy={isLoggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />

    </div>
  );
};
