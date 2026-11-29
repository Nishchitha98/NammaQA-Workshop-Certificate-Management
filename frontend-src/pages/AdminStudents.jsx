import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { RefreshCwIcon, AlertCircleIcon, CheckCircleIcon } from "../components/Icons";
import "./admin.css";

const PAGE_SIZE = 10;

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function AdminStudents() {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [departmentFilter, setDepartmentFilter] = useState("ALL");
    const [verifiedFilter, setVerifiedFilter] = useState("ALL");
    const [sortField, setSortField] = useState("createdAt");
    const [sortDir, setSortDir] = useState("desc");
    const [page, setPage] = useState(1);
    const [selectedStudent, setSelectedStudent] = useState(null);

    const fetchStudents = async () => {
        try {
            setLoading(true);
            setError("");

            const res = await api.get("/admin/students");
            setStudents(res.data?.students || []);
        } catch (err) {
            console.error("Admin students load error:", err);
            setError(
                err.response?.data?.message || "Unable to load registered students."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStudents();
    }, []);

    const departments = useMemo(() => {
        const set = new Set();
        students.forEach((s) => {
            if (s.department?.trim()) set.add(s.department.trim());
        });
        return Array.from(set).sort();
    }, [students]);

    const filteredStudents = useMemo(() => {
        const q = search.trim().toLowerCase();

        const list = students.filter((s) => {
            const matchesSearch =
                !q ||
                s.fullName?.toLowerCase().includes(q) ||
                s.email?.toLowerCase().includes(q) ||
                s.phone?.toLowerCase().includes(q);

            const matchesDept =
                departmentFilter === "ALL" ||
                (s.department?.trim() || "") === departmentFilter;

            const matchesVerified =
                verifiedFilter === "ALL" ||
                (verifiedFilter === "VERIFIED" && s.isEmailVerified) ||
                (verifiedFilter === "UNVERIFIED" && !s.isEmailVerified);

            return matchesSearch && matchesDept && matchesVerified;
        });

        return [...list].sort((a, b) => {
            let valA = a[sortField] ?? "";
            let valB = b[sortField] ?? "";

            if (sortField === "userId" || sortField === "currentSemester") {
                valA = Number(valA) || 0;
                valB = Number(valB) || 0;
            } else if (sortField === "createdAt") {
                valA = new Date(valA).getTime() || 0;
                valB = new Date(valB).getTime() || 0;
            } else if (sortField === "isEmailVerified") {
                valA = a.isEmailVerified ? 1 : 0;
                valB = b.isEmailVerified ? 1 : 0;
            } else {
                valA = String(valA).toLowerCase();
                valB = String(valB).toLowerCase();
            }

            if (valA < valB) return sortDir === "asc" ? -1 : 1;
            if (valA > valB) return sortDir === "asc" ? 1 : -1;
            return 0;
        });
    }, [students, search, departmentFilter, verifiedFilter, sortField, sortDir]);

    useEffect(() => {
        setPage(1);
    }, [search, departmentFilter, verifiedFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const paginated = filteredStudents.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    const toggleSort = (field) => {
        if (sortField === field) {
            setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortField(field);
            setSortDir("asc");
        }
    };

    const sortIndicator = (field) => {
        if (sortField !== field) return "";
        return sortDir === "asc" ? " ▲" : " ▼";
    };

    const verifiedCount = students.filter((s) => s.isEmailVerified).length;

    return (
        <div className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <p className="admin-eyebrow">DIRECTORY</p>
                    <h1>Student Management</h1>
                    <p>View and inspect registered student accounts.</p>
                </div>

                <button
                    type="button"
                    className="admin-secondary-btn"
                    onClick={fetchStudents}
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
                    <span>Total Students</span>
                    <strong>{students.length}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Email Verified</span>
                    <strong>{verifiedCount}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Pending Verification</span>
                    <strong>{students.length - verifiedCount}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Departments</span>
                    <strong>{departments.length}</strong>
                </div>
            </div>

            <div className="workshop-admin-toolbar">
                <input
                    type="search"
                    placeholder="Search by name, email, or phone number..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                <select
                    className="admin-filter-select"
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    aria-label="Filter by department"
                >
                    <option value="ALL">All Departments</option>
                    {departments.map((dept) => (
                        <option key={dept} value={dept}>
                            {dept}
                        </option>
                    ))}
                </select>

                <select
                    className="admin-filter-select"
                    value={verifiedFilter}
                    onChange={(e) => setVerifiedFilter(e.target.value)}
                    aria-label="Filter by verification status"
                >
                    <option value="ALL">All Verification</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="UNVERIFIED">Unverified</option>
                </select>
            </div>

            <div className="workshop-admin-table-card">
                {loading ? (
                    <div className="admin-table-message">Loading students...</div>
                ) : paginated.length === 0 ? (
                    <div className="admin-table-message">
                        No students match the current filters.
                    </div>
                ) : (
                    <>
                        <div className="admin-table-scroll">
                            <table className="workshop-admin-table">
                                <thead>
                                    <tr>
                                        <th className="sortable-th" onClick={() => toggleSort("userId")}>
                                            ID{sortIndicator("userId")}
                                        </th>
                                        <th className="sortable-th" onClick={() => toggleSort("fullName")}>
                                            Full Name{sortIndicator("fullName")}
                                        </th>
                                        <th className="sortable-th" onClick={() => toggleSort("email")}>
                                            Email{sortIndicator("email")}
                                        </th>
                                        <th>Phone</th>
                                        <th>College</th>
                                        <th className="sortable-th" onClick={() => toggleSort("department")}>
                                            Department{sortIndicator("department")}
                                        </th>
                                        <th className="sortable-th" onClick={() => toggleSort("currentSemester")}>
                                            Sem{sortIndicator("currentSemester")}
                                        </th>
                                        <th className="sortable-th" onClick={() => toggleSort("isEmailVerified")}>
                                            Verification{sortIndicator("isEmailVerified")}
                                        </th>
                                        <th className="sortable-th" onClick={() => toggleSort("createdAt")}>
                                            Joined{sortIndicator("createdAt")}
                                        </th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginated.map((student) => (
                                        <tr key={student.userId}>
                                            <td>#{student.userId}</td>
                                            <td>
                                                <strong>{student.fullName}</strong>
                                            </td>
                                            <td>{student.email}</td>
                                            <td>{student.phone || "—"}</td>
                                            <td>{student.collegeName || "—"}</td>
                                            <td>{student.department || "—"}</td>
                                            <td>{student.currentSemester ?? "—"}</td>
                                            <td>
                                                <span
                                                    className={`workshop-status ${
                                                        student.isEmailVerified
                                                            ? "status-completed"
                                                            : "status-cancelled"
                                                    }`}
                                                >
                                                    {student.isEmailVerified ? "VERIFIED" : "UNVERIFIED"}
                                                </span>
                                            </td>
                                            <td>{formatDate(student.createdAt)}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="admin-edit-btn"
                                                    onClick={() => setSelectedStudent(student)}
                                                >
                                                    View
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="admin-pagination">
                            <span>
                                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                                {Math.min(currentPage * PAGE_SIZE, filteredStudents.length)} of{" "}
                                {filteredStudents.length}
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

            {selectedStudent && (
                <div className="admin-modal-backdrop" onClick={() => setSelectedStudent(null)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <div>
                                <h2>Student Details</h2>
                                <p>Account #{selectedStudent.userId}</p>
                            </div>
                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={() => setSelectedStudent(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-detail-grid">
                            <div className="admin-detail-item">
                                <span>Full Name</span>
                                <strong>{selectedStudent.fullName}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Email Address</span>
                                <strong>{selectedStudent.email}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Phone Number</span>
                                <strong>{selectedStudent.phone || "Not provided"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Email Verification</span>
                                <strong>
                                    {selectedStudent.isEmailVerified ? (
                                        <span className="inline-verified">
                                            <CheckCircleIcon size={14} /> Verified
                                        </span>
                                    ) : (
                                        "Unverified"
                                    )}
                                </strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>College Name</span>
                                <strong>{selectedStudent.collegeName || "Not provided"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Department</span>
                                <strong>{selectedStudent.department || "Not provided"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Current Semester</span>
                                <strong>{selectedStudent.currentSemester ?? "—"}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Registered On</span>
                                <strong>{formatDate(selectedStudent.createdAt)}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Workshop Registrations</span>
                                <strong>{selectedStudent._count?.registrations ?? 0}</strong>
                            </div>
                            <div className="admin-detail-item">
                                <span>Feedback Submitted</span>
                                <strong>{selectedStudent._count?.feedbacks ?? 0}</strong>
                            </div>
                        </div>

                        <div className="admin-modal-actions">
                            <button
                                type="button"
                                className="admin-primary-btn"
                                onClick={() => setSelectedStudent(null)}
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

export default AdminStudents;
