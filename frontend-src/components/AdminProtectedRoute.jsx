import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";

function AdminProtectedRoute({ children }) {
    const [status, setStatus] = useState("checking");

    useEffect(() => {
        let active = true;

        const verifyAdmin = async () => {
            try {
                const response = await api.get("/auth/admin/profile");
                const role = response.data?.user?.role;

                if (!active) return;

                setStatus(role === "ADMIN" ? "allowed" : "unauthenticated");
            } catch {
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

    if (status === "unauthenticated") {
        return <Navigate to="/admin" replace />;
    }

    return children;
}

export default AdminProtectedRoute;
