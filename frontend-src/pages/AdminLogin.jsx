import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { NammaQALogo, LockIcon, MailIcon, EyeIcon, EyeOffIcon, AlertCircleIcon } from "../components/Icons";
import "./admin.css";

function AdminLogin() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem("token");
        if (!token) return;

        api.get("/auth/profile")
            .then((res) => {
                const role = res.data?.user?.role;
                if (role === "ADMIN") {
                    navigate("/admin/dashboard", { replace: true });
                } else if (role === "STUDENT") {
                    navigate("/workshops", { replace: true });
                }
            })
            .catch(() => {
                localStorage.removeItem("token");
            });
    }, [navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        if (!email.trim() || !password) {
            setError("Email and password are required.");
            return;
        }

        setLoading(true);

        try {
            const response = await api.post("/auth/login", {
                email: email.trim(),
                password,
            });

            const token = response.data?.token;

            if (!token) {
                throw new Error("Login token was not received.");
            }

            localStorage.setItem("token", token);

            const profile = await api.get("/auth/profile");

            if (profile.data?.user?.role !== "ADMIN") {
                localStorage.removeItem("token");
                throw new Error("Access denied. Admin account required.");
            }

            navigate("/admin/dashboard", { replace: true });
        } catch (err) {
            localStorage.removeItem("token");

            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to sign in. Please verify your credentials."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-login-page">
            <form className="admin-login-card" onSubmit={handleLogin}>
                <div className="admin-login-brand">
                    <NammaQALogo height={34} />
                </div>

                <p className="admin-eyebrow">WORKSHOP MANAGEMENT</p>

                <h1>Admin Portal</h1>

                <p className="admin-login-subtitle">
                    Sign in with your administrator credentials to manage workshops, students, registrations, and feedback.
                </p>

                {error && (
                    <div className="admin-error" role="alert">
                        <AlertCircleIcon size={16} />
                        <span>{error}</span>
                    </div>
                )}

                <div className="admin-input-group">
                    <label htmlFor="admin-email">Email Address</label>
                    <div className="admin-input-wrap">
                        <MailIcon size={16} className="admin-input-icon" />
                        <input
                            id="admin-email"
                            type="email"
                            placeholder="admin@nammaqa.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            required
                        />
                    </div>
                </div>

                <div className="admin-input-group">
                    <label htmlFor="admin-password">Password</label>
                    <div className="admin-input-wrap">
                        <LockIcon size={16} className="admin-input-icon" />
                        <input
                            id="admin-password"
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter administrator password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            required
                        />
                        <button
                            type="button"
                            className="admin-pw-toggle"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                            {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                        </button>
                    </div>
                </div>

                <button type="submit" className="admin-login-submit" disabled={loading}>
                    {loading ? "Signing in..." : "Sign in to Dashboard"}
                </button>

                <p className="admin-login-footer">
                    Authorized administrators only
                </p>
            </form>
        </div>
    );
}

export default AdminLogin;
