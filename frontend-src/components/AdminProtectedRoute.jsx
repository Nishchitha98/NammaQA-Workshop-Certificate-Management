import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";

function AdminProtectedRoute({ children }) {
    const [status, setStatus] = useState("checking"); // checking | allowed | unauthenticated | student

    useEffect(() => {
        let active = true;

        const verifyAdmin = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                if (active) setStatus("unauthenticated");
                return;
            }

            try {
                const response = await api.get("/auth/profile");
                const role = response.data?.user?.role;

                if (!active) return;

                if (role === "ADMIN") {
                    setStatus("allowed");
                } else {
                    setStatus("student");
                }
            } catch {
                localStorage.removeItem("token");
                if (active) setStatus("unauthenticated");
            }
        };

        verifyAdmin();

        return () => {
            active = false;
        };
    }, []);

    if (status === "checking") {
        return (
            <div className="admin-loading">
                <div className="admin-loading-spinner" />
                <span>Verifying administrator access...</span>
            </div>
        );
    }

    if (status === "student") {
        return <Navigate to="/workshops" replace />;
    }

    if (status === "unauthenticated") {
        return <Navigate to="/admin/login" replace />;
    }

    return children;
}

export default AdminProtectedRoute;
