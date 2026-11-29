import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { RefreshCwIcon, AlertCircleIcon } from "../components/Icons";
import "./admin.css";

const PAGE_SIZE = 10;

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function getCertificateBadge(cert) {
    if (!cert) return { label: "NOT GENERATED", cls: "status-neutral" };
    if (cert.emailStatus === "SENT") return { label: "CERT SENT", cls: "status-completed" };
    if (cert.emailStatus === "FAILED") return { label: "EMAIL FAILED", cls: "status-cancelled" };
    return { label: "GENERATED", cls: "status-scheduled" };
}

function AdminRegistrations() {
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [workshopFilter, setWorkshopFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [certFilter, setCertFilter] = useState("ALL");
    const [page, setPage] = useState(1);
    const [selectedReg, setSelectedReg] = useState(null);

    const fetchRegistrations = async () => {
        try {
            setLoading(true);
            setError("");

            const res = await api.get("/admin/registrations");
            setRegistrations(res.data?.registrations || []);
        } catch (err) {
            console.error("Admin registrations load error:", err);
            setError(
                err.response?.data?.message || "Unable to load registrations."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRegistrations();
    }, []);

    const workshopOptions = useMemo(() => {
        const map = new Map();
        registrations.forEach((r) => {
            if (r.workshop) {
                map.set(r.workshop.workshopId, r.workshop.workshopName);
            }
        });
        return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
    }, [registrations]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return registrations.filter((r) => {
            const matchesSearch =
                !q ||
                r.user?.fullName?.toLowerCase().includes(q) ||
                r.user?.email?.toLowerCase().includes(q);

            const matchesWorkshop =
                workshopFilter === "ALL" ||
                String(r.workshopId) === String(workshopFilter);

            const matchesStatus =
                statusFilter === "ALL" || r.status === statusFilter;

            const matchesCert =
                certFilter === "ALL" ||
                (certFilter === "GENERATED" && Boolean(r.certificate)) ||
                (certFilter === "NOT_GENERATED" && !r.certificate) ||
                (certFilter === "SENT" && r.certificate?.emailStatus === "SENT") ||
                (certFilter === "PENDING" && r.certificate?.emailStatus === "PENDING") ||
                (certFilter === "FAILED" && r.certificate?.emailStatus === "FAILED");

            return matchesSearch && matchesWorkshop && matchesStatus && matchesCert;
        });
    }, [registrations, search, workshopFilter, statusFilter, certFilter]);

    useEffect(() => {
        setPage(1);
    }, [search, workshopFilter, statusFilter, certFilter]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const paginated = filtered.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    const activeCount = registrations.filter((r) => r.status === "REGISTERED").length;
    const certGeneratedCount = registrations.filter((r) => Boolean(r.certificate)).length;

    return (
        <div className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <p className="admin-eyebrow">ENROLLMENTS</p>
                    <h1>Registration Management</h1>
                    <p>Monitor student workshop registrations and certificate status.</p>
                </div>

                <button
                    type="button"
                    className="admin-secondary-btn"
                    onClick={fetchRegistrations}
                    disabled={loading}
                >
                    <RefreshCwIcon size={14} />
                    <span>Refresh</span>
                </button>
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

            <div className="workshop-admin-stats">
                <div className="workshop-admin-stat">
                    <span>Total Registrations</span>
                    <strong>{registrations.length}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Active</span>
                    <strong>{activeCount}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Cancelled</span>
                    <strong>{registrations.length - activeCount}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Certificates Issued</span>
                    <strong>{certGeneratedCount}</strong>
                </div>
            </div>

            <div className="workshop-admin-toolbar toolbar-wrap">
                <input
                    type="search"
                    placeholder="Search by student name or email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                <select
                    className="admin-filter-select"
                    value={workshopFilter}
                    onChange={(e) => setWorkshopFilter(e.target.value)}
                    aria-label="Filter by workshop"
                >
                    <option value="ALL">All Workshops</option>
                    {workshopOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                            {w.name}
                        </option>
                    ))}
                </select>

                <select
                    className="admin-filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by registration status"
                >
                    <option value="ALL">All Statuses</option>
                    <option value="REGISTERED">Registered</option>
                    <option value="CANCELLED">Cancelled</option>
                </select>

                <select
                    className="admin-filter-select"
                    value={certFilter}
                    onChange={(e) => setCertFilter(e.target.value)}
                    aria-label="Filter by certificate status"
                >
                    <option value="ALL">All Certificates</option>
                    <option value="GENERATED">Generated</option>
                    <option value="NOT_GENERATED">Not Generated</option>
                    <option value="SENT">Email Sent</option>
                    <option value="PENDING">Email Pending</option>
                    <option value="FAILED">Email Failed</option>
                </select>
            </div>

            <div className="workshop-admin-table-card">
                {loading ? (
                    <div className="admin-table-message">Loading registrations...</div>
                ) : paginated.length === 0 ? (
                    <div className="admin-table-message">
                        No registrations match the current filters.
                    </div>
                ) : (
                    <>
                        <div className="admin-table-scroll">
                            <table className="workshop-admin-table">
                                <thead>
                                    <tr>
                                        <th>Reg ID</th>
                                        <th>Student Name</th>
                                        <th>Student Email</th>
                                        <th>Workshop Name</th>
                                        <th>Workshop Date</th>
                                        <th>Registered On</th>
                                        <th>Status</th>
                                        <th>Certificate</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginated.map((reg) => {
                                        const certBadge = getCertificateBadge(reg.certificate);
                                        return (
                                            <tr key={reg.registrationId}>
                                                <td>#{reg.registrationId}</td>
                                                <td>
                                                    <strong>{reg.user?.fullName || "—"}</strong>
                                                </td>
                                                <td>{reg.user?.email || "—"}</td>
                                                <td>{reg.workshop?.workshopName || "—"}</td>
                                                <td>{formatDate(reg.workshop?.workshopDate)}</td>
                                                <td>{formatDate(reg.registrationDate)}</td>
                                                <td>
                                                    <span
                                                        className={`workshop-status ${
                                                            reg.status === "REGISTERED"
                                                                ? "status-completed"
                                                                : "status-cancelled"
                                                        }`}
                                                    >
                                                        {reg.status}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className={`workshop-status ${certBadge.cls}`}>
                                                        {certBadge.label}
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="admin-edit-btn"
                                                        onClick={() => setSelectedReg(reg)}
                                                    >
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="admin-pagination">
                            <span>
                                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                                {Math.min(currentPage * PAGE_SIZE, filtered.length)} of{" "}
                                {filtered.length}
                            </span>
                            <div className="admin-pagination-btns">
                                <button
                                    type="button"
                                    className="admin-secondary-btn"
                                    disabled={currentPage <= 1}
                                    onClick={() => setPage((p) => p - 1)}
                                >
                                    Previous
                                </button>
                                <span className="admin-page-num">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    type="button"
                                    className="admin-secondary-btn"
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {selectedReg && (
                <div className="admin-modal-backdrop" onClick={() => setSelectedReg(null)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <div>
                                <h2>Registration Details</h2>
                                <p>Registration #{selectedReg.registrationId}</p>
                            </div>
                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={() => setSelectedReg(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-detail-grid">
                            <div className="admin-detail-item">
                                <span>Student Name</span>
                                <strong>{selectedReg.user?.fullName || "—"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Student Email</span>
                                <strong>{selectedReg.user?.email || "—"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Phone</span>
                                <strong>{selectedReg.user?.phone || "Not provided"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Department</span>
                                <strong>{selectedReg.user?.department || "—"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Workshop</span>
                                <strong>{selectedReg.workshop?.workshopName || "—"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Workshop Date</span>
                                <strong>{formatDate(selectedReg.workshop?.workshopDate)}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Registration Status</span>
                                <strong>{selectedReg.status}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Registered On</span>
                                <strong>{formatDate(selectedReg.registrationDate)}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Certificate Number</span>
                                <strong>{selectedReg.certificate?.certificateNumber || "Not generated"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Certificate Email Status</span>
                                <strong>{selectedReg.certificate?.emailStatus || "—"}</strong>
                            </div>
                        </div>

                        <div className="admin-modal-actions">
                            <button
                                type="button"
                                className="admin-primary-btn"
                                onClick={() => setSelectedReg(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminRegistrations;
