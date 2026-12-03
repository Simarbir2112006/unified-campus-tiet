import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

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
import CampusInfo from "./pages/CampusInfo";
import Admin from "./pages/Admin";
import Timetable from "./pages/Timetable";
import MyAppointments from "./pages/MyAppointments";
import FacultyRequests from "./pages/FacultyRequests";
import AppointmentDetail from "./pages/AppointmentDetail";

import "./App.css";

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="app-loading-screen">
        <div className="loading-content">
          <div className="loading-logo">
            <span className="brand-mark">U</span>
          </div>
          <h2>UNI CAMPUS</h2>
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
        <Route path="/campus-map" element={<CampusMap />} />
        <Route path="/professors" element={<Professors />} />
        <Route path="/professors/:id" element={<ProfessorProfile />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/campus-info" element={<CampusInfo />} />
        <Route path="/schedule" element={<Timetable />} />
        <Route path="/schedule/:group" element={<Timetable />} />
        <Route path="/my-appointments" element={<MyAppointments />} />
        <Route path="/appointments/:id" element={<AppointmentDetail />} />
        <Route path="/requests" element={<FacultyRequests />} />
        <Route path="/admin" element={<Admin />} />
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
