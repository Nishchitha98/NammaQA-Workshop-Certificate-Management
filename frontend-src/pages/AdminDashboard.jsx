import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import {
    CalendarIcon,
    UsersIcon,
    BookOpenIcon,
    SparklesIcon,
    RefreshCwIcon,
    AlertCircleIcon,
    ArrowRightIcon,
} from "../components/Icons";
import "./admin.css";

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function AdminDashboard() {
    const [admin, setAdmin] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            setError("");

            const [profileRes, dashboardRes] = await Promise.all([
                api.get("/auth/admin/profile"),
                api.get("/admin/dashboard"),
            ]);

            setAdmin(profileRes.data?.user || null);
            setDashboard({
                stats: dashboardRes.data?.stats || {},
                recentWorkshops: dashboardRes.data?.recentWorkshops || [],
                recentRegistrations: dashboardRes.data?.recentRegistrations || [],
            });
        } catch (err) {
            console.error("Dashboard load error:", err);
            setError(
                err.response?.data?.message ||
                "Unable to load dashboard statistics from the server."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    const stats = dashboard?.stats || {};
    const totalWorkshops = stats.totalWorkshops ?? 0;
    const totalRegistrations = stats.totalRegistrations ?? 0;

    const getPct = (part, total) => {
        if (!total) return 0;
        return Math.round((part / total) * 100);
    };

    return (
        <div className="admin-dashboard">
            <div className="admin-page-heading">
                <div>
                    <h1>Dashboard</h1>
                    <p>
                        Welcome back, Admin
                    </p>
                </div>

                <div className="admin-heading-actions">
                    <button
                        type="button"
                        className="admin-secondary-btn"
                        onClick={fetchDashboard}
                        disabled={loading}
                    >
                        <RefreshCwIcon size={15} />
                        <span>{loading ? "Refreshing..." : "Refresh"}</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="admin-alert admin-alert-error" role="alert">
                    <div className="admin-alert-content">
                        <AlertCircleIcon size={16} />
                        <span>{error}</span>
                    </div>
                    <button type="button" onClick={() => setError("")}>×</button>
                </div>
            )}

            {/* Primary KPI Cards */}
            <div className="admin-stats-grid">
                <div className="admin-stat-card">
                    <div className="admin-stat-top">
                        <span>Total Workshops</span>
                        <div className="stat-icon-box"><CalendarIcon size={18} /></div>
                    </div>
                    <h2>{loading ? "—" : totalWorkshops}</h2>
                    <p>{stats.upcomingWorkshops ?? 0} upcoming scheduled</p>
                </div>

                <div className="admin-stat-card">
                    <div className="admin-stat-top">
                        <span>Total Students</span>
                        <div className="stat-icon-box"><UsersIcon size={18} /></div>
                    </div>
                    <h2>{loading ? "—" : stats.totalStudents ?? 0}</h2>
                    <p>{stats.verifiedStudents ?? 0} email verified</p>
                </div>

                <div className="admin-stat-card">
                    <div className="admin-stat-top">
                        <span>Total Registrations</span>
                        <div className="stat-icon-box"><BookOpenIcon size={18} /></div>
                    </div>
                    <h2>{loading ? "—" : totalRegistrations}</h2>
                    <p>{stats.activeRegistrations ?? 0} active enrollments</p>
                </div>

                <div className="admin-stat-card">
                    <div className="admin-stat-top">
                        <span>Feedback Submissions</span>
                        <div className="stat-icon-box"><SparklesIcon size={18} /></div>
                    </div>
                    <h2>{loading ? "—" : stats.totalFeedback ?? 0}</h2>
                    <p>
                        Avg rating:{" "}
                        {stats.totalFeedback > 0 ? `${stats.averageRating} / 5` : "No ratings yet"}
                    </p>
                </div>
            </div>

            {/* Workshop Status + Overview */}
            <div className="admin-dashboard-grid">
                <div className="admin-card">
                    <div className="admin-card-header">
                        <div>
                            <h3>Workshop Status Breakdown</h3>
                            <p>Distribution across scheduled, completed, and cancelled workshops</p>
                        </div>
                        <Link to="/admin/workshops" className="admin-card-link">
                            Manage <ArrowRightIcon size={14} />
                        </Link>
                    </div>

                    <div className="admin-breakdown-list">
                        <div className="admin-breakdown-row">
                            <div className="admin-breakdown-label">
                                <span>Upcoming / Scheduled</span>
                                <strong>{stats.scheduledWorkshops ?? 0}</strong>
                            </div>
                            <div className="admin-progress-track">
                                <div
                                    className="admin-progress-fill fill-navy"
                                    style={{ width: `${getPct(stats.scheduledWorkshops, totalWorkshops)}%` }}
                                />
                            </div>
                        </div>

                        <div className="admin-breakdown-row">
                            <div className="admin-breakdown-label">
                                <span>Completed Workshops</span>
                                <strong>{stats.completedWorkshops ?? 0}</strong>
                            </div>
                            <div className="admin-progress-track">
                                <div
                                    className="admin-progress-fill fill-green"
                                    style={{ width: `${getPct(stats.completedWorkshops, totalWorkshops)}%` }}
                                />
                            </div>
                        </div>

                        <div className="admin-breakdown-row">
                            <div className="admin-breakdown-label">
                                <span>Cancelled Workshops</span>
                                <strong>{stats.cancelledWorkshops ?? 0}</strong>
                            </div>
                            <div className="admin-progress-track">
                                <div
                                    className="admin-progress-fill fill-crimson"
                                    style={{ width: `${getPct(stats.cancelledWorkshops, totalWorkshops)}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="admin-card">
                    <div className="admin-card-header">
                        <div>
                            <h3>Registration &amp; Feedback Overview</h3>
                            <p>Student participation and response health</p>
                        </div>
                        <Link to="/admin/feedback" className="admin-card-link">
                            Feedback <ArrowRightIcon size={14} />
                        </Link>
                    </div>

                    <div className="admin-overview-metrics">
                        <div className="admin-mini-metric">
                            <span>Active Registrations</span>
                            <strong>{stats.activeRegistrations ?? 0}</strong>
                        </div>
                        <div className="admin-mini-metric">
                            <span>Cancelled Registrations</span>
                            <strong>{stats.cancelledRegistrations ?? 0}</strong>
                        </div>
                        <div className="admin-mini-metric">
                            <span>Verified Students</span>
                            <strong>
                                {getPct(stats.verifiedStudents, stats.totalStudents)}%
                            </strong>
                        </div>
                        <div className="admin-mini-metric">
                            <span>Avg Feedback Rating</span>
                            <strong>
                                {stats.totalFeedback > 0 ? `${stats.averageRating} ★` : "—"}
                            </strong>
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Workshops & Recent Registrations */}
            <div className="admin-dashboard-grid">
                <div className="admin-card">
                    <div className="admin-card-header">
                        <div>
                            <h3>Recent Workshops</h3>
                            <p>Latest workshops created in the system</p>
                        </div>
                        <Link to="/admin/workshops" className="admin-card-link">
                            View all <ArrowRightIcon size={14} />
                        </Link>
                    </div>

                    {loading ? (
                        <div className="admin-table-message">Loading recent workshops...</div>
                    ) : (dashboard?.recentWorkshops || []).length === 0 ? (
                        <div className="admin-table-message">No workshops created yet.</div>
                    ) : (
                        <div className="admin-list">
                            {dashboard.recentWorkshops.map((w) => (
                                <div key={w.workshopId} className="admin-list-item">
                                    <div>
                                        <strong>{w.workshopName}</strong>
                                        <small>
                                            {formatDate(w.workshopDate)} &middot; {w.venue || "Venue TBA"}
                                        </small>
                                    </div>
                                    <div className="admin-list-right">
                                        <span className={`workshop-status status-${w.status?.toLowerCase()}`}>
                                            {w.status}
                                        </span>
                                        <small>{w._count?.registrations ?? 0} reg</small>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="admin-card">
                    <div className="admin-card-header">
                        <div>
                            <h3>Recent Registrations</h3>
                            <p>Latest student workshop enrollments</p>
                        </div>
                        <Link to="/admin/registrations" className="admin-card-link">
                            View all <ArrowRightIcon size={14} />
                        </Link>
                    </div>

                    {loading ? (
                        <div className="admin-table-message">Loading recent registrations...</div>
                    ) : (dashboard?.recentRegistrations || []).length === 0 ? (
                        <div className="admin-table-message">No student registrations yet.</div>
                    ) : (
                        <div className="admin-list">
                            {dashboard.recentRegistrations.map((r) => (
                                <div key={r.registrationId} className="admin-list-item">
                                    <div>
                                        <strong>{r.user?.fullName || "Student"}</strong>
                                        <small>
                                            {r.workshop?.workshopName || "Workshop"} &middot;{" "}
                                            {formatDate(r.registrationDate)}
                                        </small>
                                    </div>
                                    <div className="admin-list-right">
                                        <span className={`workshop-status status-${r.status === "REGISTERED" ? "completed" : "cancelled"}`}>
                                            {r.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default AdminDashboard;
