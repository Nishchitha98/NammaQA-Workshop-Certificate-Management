import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { AlertCircleIcon, LockIcon, MailIcon } from "../components/Icons";
import { PortalFooter, PortalNavbar } from "../components/PortalChrome";

function StudentLogin() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [checkingSession, setCheckingSession] = useState(() =>
        Boolean(localStorage.getItem("token"))
    );

    const requestedPath = searchParams.get("returnTo") || "";
    const returnTo =
        requestedPath.startsWith("/certificates") && !requestedPath.startsWith("//")
            ? requestedPath
            : "/workshops";

    useEffect(() => {
        const token = localStorage.getItem("token");
        if (!token) {
            setCheckingSession(false);
            return;
        }

        let active = true;
        api.get("/auth/profile")
            .then((response) => {
                if (!active) return;
                const role = response.data?.user?.role;
                if (role === "ADMIN") {
                    navigate("/admin/dashboard", { replace: true });
                } else if (role === "STUDENT") {
                    navigate(returnTo, { replace: true });
                } else {
                    setCheckingSession(false);
                }
            })
            .catch(() => {
                localStorage.removeItem("token");
                if (active) setCheckingSession(false);
            });

        return () => {
            active = false;
        };
    }, [navigate, returnTo]);

    const handleLogin = async (event) => {
        event.preventDefault();
        setError("");

        try {
            setLoading(true);
            const response = await api.post("/auth/login", {
                email: email.trim(),
                password,
            });
            const token = response.data?.token;
            const role = response.data?.user?.role;

            if (!token) {
                throw new Error("Sign in failed because no authentication token was returned.");
            }

            if (!["STUDENT", "ADMIN"].includes(role)) {
                throw new Error("This account cannot access the student portal.");
            }

            localStorage.setItem("token", token);
            navigate(
                role === "ADMIN" ? "/admin/dashboard" : returnTo,
                { replace: true }
            );
        } catch (loginError) {
            setError(
                loginError.response?.data?.message ||
                loginError.message ||
                "Unable to sign in. Please check your credentials."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="portal-shell">
            <PortalNavbar />
            <main
                className="register-split-wrapper"
                style={{ display: "grid", placeItems: "center", minHeight: "58vh" }}
            >
                <div className="register-card-col" style={{ maxWidth: 480 }}>
                    <div className="auth-card">
                        {checkingSession ? (
                            <div className="auth-header">
                                <h2>Checking your session...</h2>
                            </div>
                        ) : (
                            <form onSubmit={handleLogin}>
                                <div className="auth-header">
                                    <h2>Sign In</h2>
                                    <p>Sign in to securely view and download your certificates.</p>
                                </div>

                                {error && (
                                    <div className="alert-box error" role="alert">
                                        <span className="alert-icon">
                                            <AlertCircleIcon size={18} />
                                        </span>
                                        <span>{error}</span>
                                    </div>
                                )}

                                <div className="form-group">
                                    <label htmlFor="student-login-email" className="form-label">
                                        Email Address
                                    </label>
                                    <div className="input-wrapper">
                                        <span className="input-icon-left">
                                            <MailIcon size={18} />
                                        </span>
                                        <input
                                            id="student-login-email"
                                            type="email"
                                            value={email}
                                            onChange={(event) => setEmail(event.target.value)}
                                            className="form-input"
                                            autoComplete="email"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="student-login-password" className="form-label">
                                        Password
                                    </label>
                                    <div className="input-wrapper">
                                        <span className="input-icon-left">
                                            <LockIcon size={18} />
                                        </span>
                                        <input
                                            id="student-login-password"
                                            type="password"
                                            value={password}
                                            onChange={(event) => setPassword(event.target.value)}
                                            className="form-input"
                                            autoComplete="current-password"
                                            required
                                        />
                                    </div>
                                </div>

                                <button type="submit" className="btn-primary" disabled={loading}>
                                    {loading ? "Signing in..." : "Sign in"}
                                </button>
                                <p style={{ marginTop: 16, textAlign: "center", fontSize: 14 }}>
                                    New to NammaQA? <Link to="/">Register here</Link>
                                </p>
                            </form>
                        )}
                    </div>
                </div>
            </main>
            <PortalFooter />
        </div>
    );
}

export default StudentLogin;
