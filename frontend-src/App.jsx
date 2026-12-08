import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useParams,
} from "react-router-dom";

import Register from "./pages/Register";
import WorkshopDetails from "./pages/WorkshopDetails";

import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminWorkshops from "./pages/AdminWorkshops";
import AdminStudents from "./pages/AdminStudents";
import AdminRegistrations from "./pages/AdminRegistrations";
import AdminFeedback from "./pages/AdminFeedback";
import AdminCertificates from "./pages/AdminCertificates";

import AdminProtectedRoute from "./components/AdminProtectedRoute";
import AdminLayout from "./components/AdminLayout";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  const location = useLocation();

  return token ? (
    children
  ) : (
    <Navigate
      to="/"
      replace
      state={{
        from: `${location.pathname}${location.search}${location.hash}`,
      }}
    />
  );
}

function LegacyWorkshopRedirect() {
  const { workshopId } = useParams();
  const { search, hash } = useLocation();
  return (
    <Navigate
      to={`/register/${workshopId}${search}${hash}`}
      replace
    />
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Existing student routes */}
        <Route path="/" element={<Register />} />
        <Route path="/register" element={<Register />} />
        <Route path="/register/:workshopId" element={<Register />} />
        <Route path="/workshops" element={<Register />} />
        <Route
          path="/workshops/:workshopId"
          element={<LegacyWorkshopRedirect />}
        />

        <Route
          path="/feedbacks/:workshopId"
          element={
            <ProtectedRoute>
              <WorkshopDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/feedback/:workshopId"
          element={
            <ProtectedRoute>
              <WorkshopDetails />
            </ProtectedRoute>
          }
        />

        {/* Admin login and protected admin panel */}
        <Route path="/admin">
          <Route index element={<AdminLogin />} />
          <Route path="login" element={<AdminLogin />} />
          <Route
            element={
              <AdminProtectedRoute>
                <AdminLayout />
              </AdminProtectedRoute>
            }
          >
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="workshops" element={<AdminWorkshops />} />
            <Route path="students" element={<AdminStudents />} />
            <Route path="registrations" element={<AdminRegistrations />} />
            <Route path="feedback" element={<AdminFeedback />} />
            <Route path="certificates" element={<AdminCertificates />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
