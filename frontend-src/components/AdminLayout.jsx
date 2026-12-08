import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import api from "../services/api";
import {
    NammaQALogo,
    LayersIcon,
    CalendarIcon,
    UsersIcon,
    BookOpenIcon,
    SparklesIcon,
} from "./Icons";
import "./admin-layout.css";

function AdminLayout() {
    const navigate = useNavigate();
    const [adminProfile, setAdminProfile] = useState(null);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        api.get("/auth/admin/profile")
            .then((res) => {
                if (res.data?.user) {
                    setAdminProfile(res.data.user);
                }
            })
            .catch((err) => {
                console.error("Failed to fetch admin profile:", err);
            });
    }, []);

    const handleLogout = async () => {
        try {
            await api.post("/auth/admin/logout");
            navigate("/admin", { replace: true });
        } catch (error) {
            console.error("Failed to end admin session:", error);
        }
    };

    const links = [
        { name: "Dashboard", path: "/admin/dashboard", Icon: LayersIcon },
        { name: "Workshops", path: "/admin/workshops", Icon: CalendarIcon },
        { name: "Students", path: "/admin/students", Icon: UsersIcon },
        { name: "Registrations", path: "/admin/registrations", Icon: BookOpenIcon },
        { name: "Certificates", path: "/admin/certificates", Icon: BookOpenIcon },
        { name: "Feedback", path: "/admin/feedback", Icon: SparklesIcon },
    ];

    return (
        <div className="admin-shell">
            {mobileMenuOpen && (
                <div
                    className="admin-sidebar-overlay"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            <aside className={`admin-sidebar ${mobileMenuOpen ? "open" : ""}`}>
                <div className="admin-brand">
                    <NammaQALogo height={28} />
                    <span className="admin-brand-sub">ADMIN</span>
                </div>

                <p className="admin-nav-label">MAIN MENU</p>

                <nav className="admin-nav">
                    {links.map(({ name, path, Icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            onClick={() => setMobileMenuOpen(false)}
                            className={({ isActive }) =>
                                `admin-nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            <Icon size={18} />
                            <span>{name}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="admin-sidebar-bottom">
                    <button type="button" onClick={handleLogout}>
                        Sign out
                    </button>
                </div>
            </aside>

            <main className="admin-main">
                <header className="admin-topbar">
                    <div className="admin-topbar-left">
                        <button
                            type="button"
                            className="admin-menu-toggle"
                            onClick={() => setMobileMenuOpen((prev) => !prev)}
                            aria-label="Toggle navigation menu"
                        >
                            ☰
                        </button>
                        <div>
                            <p>Admin</p>
                            <span>Workshop Management Portal</span>
                        </div>
                    </div>

                    <div className="admin-profile">
                        <div className="admin-avatar">A</div>
                        <div>
                            <strong>Admin</strong>
                            <span>{adminProfile?.email || "Admin"}</span>
                        </div>
                    </div>
                </header>

                <section className="admin-content">
                    <Outlet />
                </section>
            </main>
        </div>
    );
}

export default AdminLayout;
