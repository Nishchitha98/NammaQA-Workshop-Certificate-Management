import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import Register from "./pages/Register";
import StudentLogin from "./pages/StudentLogin";
import Workshops from "./pages/Workshops";
import WorkshopDetails from "./pages/WorkshopDetails";

import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminWorkshops from "./pages/AdminWorkshops";
import AdminStudents from "./pages/AdminStudents";
import AdminRegistrations from "./pages/AdminRegistrations";
import AdminFeedback from "./pages/AdminFeedback";
import AdminCertificates from "./pages/AdminCertificates";
import StudentCertificates from "./pages/StudentCertificates";

import AdminProtectedRoute from "./components/AdminProtectedRoute";
import AdminLayout from "./components/AdminLayout";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  const location = useLocation();
  const returnTo = `${location.pathname}${location.search}`;

  return token
    ? children
    : <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Existing student routes */}
        <Route path="/" element={<Register />} />
        <Route path="/login" element={<StudentLogin />} />

        <Route
          path="/workshops"
          element={
            <ProtectedRoute>
              <Workshops />
            </ProtectedRoute>
          }
        />

        <Route
          path="/workshops/:workshopId"
          element={
            <ProtectedRoute>
              <WorkshopDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/certificates"
          element={
            <ProtectedRoute>
              <StudentCertificates />
            </ProtectedRoute>
          }
        />

        {/* Admin login */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Protected admin panel */}
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route
            index
            element={<Navigate to="dashboard" replace />}
          />

          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="workshops" element={<AdminWorkshops />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="registrations" element={<AdminRegistrations />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="certificates" element={<AdminCertificates />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
