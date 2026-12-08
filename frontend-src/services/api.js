
import axios from "axios";

const api = axios.create({
    baseURL: "/api",
    headers: {
        "Content-Type": "application/json",
    },
});

// Automatically attach JWT to protected requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");
        const requestPath = (config.url || "")
            .replace(/^\/+/, "")
            .split("?")[0];
        const method = config.method?.toLowerCase();
        const isAdminRequest =
            requestPath.startsWith("auth/admin/") ||
            requestPath.startsWith("admin/") ||
            requestPath.startsWith("workshops/admin/") ||
            requestPath.startsWith("certificates/admin/") ||
            requestPath.startsWith("feedback/admin/") ||
            (requestPath === "workshops" && method === "post") ||
            ((method === "put" || method === "delete") &&
                /^workshops\/[^/]+$/.test(requestPath));

        if (token && !isAdminRequest) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

export default api;
