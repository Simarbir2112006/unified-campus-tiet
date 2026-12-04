import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";

import Login from "./pages/Login";
import Home from "./pages/Home";
import LostFound from "./pages/LostFound";
import LostFoundDetail from "./pages/LostFoundDetail";
import Societies from "./pages/Societies";
import SocietyDetail from "./pages/SocietyDetail";
import CampusMap from "./pages/CampusMap";
import Professors from "./pages/Professors";
import ProfessorProfile from "./pages/ProfessorProfile";
import Calendar from "./pages/Calendar";
import Admin from "./pages/Admin";
import Profile from "./pages/Profile";
import SetPassword from "./pages/SetPassword";
import Timetable from "./pages/Timetable";
import MyAppointments from "./pages/MyAppointments";
import FacultyRequests from "./pages/FacultyRequests";
import AppointmentDetail from "./pages/AppointmentDetail";

import "./App.css";
import { APP_NAME, LOGO_SRC } from "./brand";

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const { pathname } = useLocation();

  // Reachable signed out: the single-use link is the credential.
  if (pathname === "/set-password") {
    return <SetPassword />;
  }

  if (isLoading) {
    return (
      <div className="app-loading-screen">
        <div className="loading-content">
          <div className="loading-logo">
            <img className="brand-mark brand-logo" src={LOGO_SRC} alt="" />
          </div>
          <h2>{APP_NAME}</h2>
          <p>Connecting to campus services...</p>
          <div className="loading-spinner"></div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="app-layout">
      <ScrollToTop />
      <Navbar />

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
        <Route path="/appointments" element={<MyAppointments />} />
        {/* Old paths from before the route freeze, kept so saved links still work. */}
        <Route path="/campus-map" element={<Navigate to="/map" replace />} />
        <Route path="/campus-info" element={<Navigate to="/map" replace />} />
        <Route path="/professors" element={<Navigate to="/faculty" replace />} />
        <Route path="/professors/:id" element={<ProfessorProfile />} />
        <Route path="/my-appointments" element={<Navigate to="/appointments" replace />} />
        <Route path="/appointments/:id" element={<AppointmentDetail />} />
        <Route path="/requests" element={<FacultyRequests />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
