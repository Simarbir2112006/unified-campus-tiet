import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { GuestBanner } from "./components/GuestMode";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/account/ErrorBoundary";

import Login from "./pages/Login";
import Home from "./pages/Home";

// Legacy pages load on demand so the sign-in page and the dashboard stay light.
const LostFound = lazy(() => import("./pages/LostFound"));
const LostFoundDetail = lazy(() => import("./pages/LostFoundDetail"));
const Societies = lazy(() => import("./pages/Societies"));
const SocietyDetail = lazy(() => import("./pages/SocietyDetail"));
const CampusMap = lazy(() => import("./pages/CampusMap"));
const Professors = lazy(() => import("./pages/Professors"));
const ProfessorProfile = lazy(() => import("./pages/ProfessorProfile"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Admin = lazy(() => import("./pages/Admin"));
const Profile = lazy(() => import("./pages/Profile"));
const SetPassword = lazy(() => import("./pages/SetPassword"));
const Timetable = lazy(() => import("./pages/Timetable"));
const MyAppointments = lazy(() => import("./pages/MyAppointments"));
const FacultyRequests = lazy(() => import("./pages/FacultyRequests"));
const AppointmentDetail = lazy(() => import("./pages/AppointmentDetail"));
const NotFound = lazy(() => import("./pages/NotFound"));

import { APP_NAME, LOGO_SRC } from "./brand";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { useEnterOnChange } from "@/lib/motion";

// Dev-only gallery: import.meta.env.DEV is false in production builds, so the
// import is dropped and the page is not shipped.
const DevComponents = import.meta.env.DEV ? lazy(() => import("./dev/ComponentsPage")) : null;

/** Shown for the moment a page's code is loading. */
function PageFallback() {
  return (
    <div className="ui page-container flex min-h-[60vh] flex-col gap-4 py-16" aria-busy="true">
      <span className="sr-only" role="status">Loading…</span>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-12 w-2/3 max-w-xl" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, isGuest, isLoading } = useAuth();
  const { pathname } = useLocation();
  const mainRef = useEnterOnChange(pathname);

  if (DevComponents && pathname === "/dev/components") {
    return (
      <Suspense fallback={null}>
        <DevComponents />
      </Suspense>
    );
  }

  // Reachable signed out: the single-use link is the credential.
  if (pathname === "/set-password") {
    return (
      <Suspense fallback={<PageFallback />}>
        <SetPassword />
      </Suspense>
    );
  }

  if (isLoading) {
    return (
      <div className="ui grid min-h-dvh place-items-center bg-cream-50" aria-busy="true">
        <div className="flex flex-col items-center gap-4">
          <img src={LOGO_SRC} alt="" className="h-16 w-auto" width="78" height="64" />
          <p className="font-display text-h3 font-semibold text-wine-900">{APP_NAME}</p>
          <p className="sr-only" role="status">Connecting to campus services…</p>
          <Skeleton className="h-1.5 w-40 rounded-pill" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  // Personal, faculty and admin pages: guests are sent home instead.
  const signedIn = (page) => (isGuest ? <Navigate to="/" replace /> : page);

  return (
    <div className="app-layout">
      <ScrollToTop />
      <Navbar />
      <GuestBanner />

      <div id="main" ref={mainRef} tabIndex={-1} className="outline-none">
      <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lost-found" element={<LostFound />} />
        <Route path="/lost-found/:id" element={<LostFoundDetail />} />
        <Route path="/societies" element={<Societies />} />
        <Route path="/societies/:id" element={<SocietyDetail />} />
        <Route path="/map" element={<CampusMap />} />
        <Route path="/faculty" element={<Professors />} />
        <Route path="/faculty/:id" element={<ProfessorProfile />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/schedule" element={<Timetable />} />
        <Route path="/schedule/:group" element={<Timetable />} />
        <Route path="/appointments" element={signedIn(<MyAppointments />)} />
        {/* Old paths from before the route freeze, kept so saved links still work. */}
        <Route path="/campus-map" element={<Navigate to="/map" replace />} />
        <Route path="/campus-info" element={<Navigate to="/map" replace />} />
        <Route path="/professors" element={<Navigate to="/faculty" replace />} />
        <Route path="/professors/:id" element={<ProfessorProfile />} />
        <Route path="/my-appointments" element={<Navigate to="/appointments" replace />} />
        <Route path="/appointments/:id" element={signedIn(<AppointmentDetail />)} />
        <Route path="/requests" element={signedIn(<FacultyRequests />)} />
        <Route path="/admin" element={signedIn(<Admin />)} />
        <Route path="/profile" element={signedIn(<Profile />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {/* Inside Suspense so the footer arrives with the page and nothing shifts. */}
      <Footer />
      </Suspense>
      </ErrorBoundary>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider delayDuration={300}>
          <AppContent />
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
