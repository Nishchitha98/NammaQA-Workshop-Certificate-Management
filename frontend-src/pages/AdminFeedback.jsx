import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import {
    RefreshCwIcon,
    AlertCircleIcon,
    CheckCircleIcon,
    ArrowLeftIcon,
} from "../components/Icons";
import "./admin.css";

const CATEGORIES = [
    "Content and Learning",
    "Presenter and Delivery",
    "Practical Experience",
    "Organization",
    "Overall Satisfaction",
    "General",
];

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function formatDateTime(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function renderStars(rating) {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return "★".repeat(r) + "☆".repeat(5 - r);
}

function getQuestionList(value) {
    if (Array.isArray(value)) return value;
    if (Array.isArray(value?.questions)) return value.questions;
    return [];
}

function AdminFeedback() {
    const [workshops, setWorkshops] = useState([]);
    const [selectedWorkshopId, setSelectedWorkshopId] = useState(null);
    const [activeTab, setActiveTab] = useState("questions"); // questions | analytics

    // Questions state
    const [questions, setQuestions] = useState([]);
    const [selectedWorkshop, setSelectedWorkshop] = useState(null);
    const [showQuestionModal, setShowQuestionModal] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [questionForm, setQuestionForm] = useState({
        questionText: "",
        category: "Content and Learning",
        displayOrder: 1,
        isActive: true,
    });
    const [savingQuestion, setSavingQuestion] = useState(false);

    // Analytics state
    const [analytics, setAnalytics] = useState(null);
    const [filters, setFilters] = useState({
        search: "",
        rating: "ALL",
        department: "ALL",
        dateFrom: "",
        dateTo: "",
    });
    const [selectedSubmission, setSelectedSubmission] = useState(null);

    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchWorkshops = async () => {
        try {
            setLoading(true);
            setError("");
            const res = await api.get("/feedback/admin/workshops");
            setWorkshops(res.data?.workshops || []);
        } catch (err) {
            console.error("Load feedback workshops error:", err);
            setError(
                err.response?.data?.message ||
                    "Unable to load workshops for feedback management."
            );
        } finally {
            setLoading(false);
        }
    };

    const fetchWorkshopQuestions = async (wId) => {
        try {
            setDetailLoading(true);
            setError("");
            const res = await api.get(`/feedback/admin/workshops/${wId}/questions`);
            setSelectedWorkshop(res.data?.workshop || null);
            setQuestions(getQuestionList(res.data?.questions));
        } catch (err) {
            console.error("Load questions error:", err);
            setError(
                err.response?.data?.message || "Unable to load workshop questions."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    const fetchWorkshopAnalytics = async (wId, currentFilters = filters) => {
        try {
            setDetailLoading(true);
            setError("");
            const params = new URLSearchParams();
            if (currentFilters.search.trim()) params.set("search", currentFilters.search.trim());
            if (currentFilters.rating !== "ALL") params.set("rating", currentFilters.rating);
            if (currentFilters.department !== "ALL") params.set("department", currentFilters.department);
            if (currentFilters.dateFrom) params.set("dateFrom", currentFilters.dateFrom);
            if (currentFilters.dateTo) params.set("dateTo", currentFilters.dateTo);

            const res = await api.get(
                `/feedback/admin/workshops/${wId}/analytics?${params.toString()}`
            );
            setSelectedWorkshop(res.data?.workshop || null);
            setAnalytics(res.data);
        } catch (err) {
            console.error("Load analytics error:", err);
            setError(
                err.response?.data?.message || "Unable to load feedback analytics."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    useEffect(() => {
        fetchWorkshops();
    }, []);

    const openWorkshop = (workshopId, tab = "questions") => {
        setSelectedWorkshopId(workshopId);
        setActiveTab(tab);
        setMessage("");
        setError("");
        if (tab === "questions") {
            fetchWorkshopQuestions(workshopId);
        } else {
            fetchWorkshopAnalytics(workshopId);
        }
    };

    const switchTab = (tab) => {
        setActiveTab(tab);
        setMessage("");
        setError("");
        if (tab === "questions") {
            fetchWorkshopQuestions(selectedWorkshopId);
        } else {
            fetchWorkshopAnalytics(selectedWorkshopId);
        }
    };

    const handleInitStandardQuestions = async () => {
        if (
            !window.confirm(
                "Initialize this workshop with the 8 standard feedback questions?"
            )
        ) {
            return;
        }
        try {
            setDetailLoading(true);
            setError("");
            setMessage("");
            const res = await api.post(
                `/feedback/admin/workshops/${selectedWorkshopId}/questions/init`
            );
            setQuestions(getQuestionList(res.data?.questions));
            setMessage("Standard feedback questions initialized.");
            fetchWorkshops();
        } catch (err) {
            console.error("Init standard questions error:", err);
            setError(
                err.response?.data?.message ||
                    "Unable to initialize standard questions."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    const openCreateQuestion = () => {
        setEditingQuestion(null);
        setQuestionForm({
            questionText: "",
            category: "Content and Learning",
            displayOrder: questions.length + 1,
            isActive: true,
        });
        setShowQuestionModal(true);
    };

    const openEditQuestion = (q) => {
        setEditingQuestion(q);
        setQuestionForm({
            questionText: q.questionText,
            category: q.category || "General",
            displayOrder: q.displayOrder || 1,
            isActive: q.isActive,
        });
        setShowQuestionModal(true);
    };

    const handleSaveQuestion = async (e) => {
        e.preventDefault();
        if (savingQuestion) return;

        if (!questionForm.questionText.trim()) {
            setError("Question text is required.");
            return;
        }

        try {
            setSavingQuestion(true);
            setError("");
            setMessage("");

            if (editingQuestion) {
                await api.put(
                    `/feedback/admin/questions/${editingQuestion.questionId}`,
                    questionForm
                );
                setMessage("Feedback question updated.");
            } else {
                await api.post(
                    `/feedback/admin/workshops/${selectedWorkshopId}/questions`,
                    questionForm
                );
                setMessage("Feedback question added.");
            }

            setShowQuestionModal(false);
            await fetchWorkshopQuestions(selectedWorkshopId);
            fetchWorkshops();
        } catch (err) {
            console.error("Save question error:", err);
            setError(
                err.response?.data?.message || "Unable to save feedback question."
            );
        } finally {
            setSavingQuestion(false);
        }
    };

    const handleToggleActive = async (q) => {
        const actionLabel = q.isActive ? "deactivate" : "activate";
        if (
            !window.confirm(
                `Are you sure you want to ${actionLabel} this question?`
            )
        ) {
            return;
        }
        try {
            setError("");
            setMessage("");
            await api.patch(`/feedback/admin/questions/${q.questionId}/status`, {
                isActive: !q.isActive,
            });
            setMessage(`Question ${q.isActive ? "deactivated" : "activated"}.`);
            await fetchWorkshopQuestions(selectedWorkshopId);
        } catch (err) {
            console.error("Toggle status error:", err);
            setError(
                err.response?.data?.message || "Unable to update question status."
            );
        }
    };

    const handleDeleteQuestion = async (q) => {
        if ((q._count?.feedbacks ?? 0) > 0) {
            setError(
                "This question already has student responses and cannot be deleted. Deactivate it instead."
            );
            return;
        }
        if (
            !window.confirm(
                "Permanently delete this question? This action cannot be undone."
            )
        ) {
            return;
        }
        try {
            setError("");
            setMessage("");
            await api.delete(`/feedback/admin/questions/${q.questionId}`);
            setMessage("Question deleted.");
            await fetchWorkshopQuestions(selectedWorkshopId);
            fetchWorkshops();
        } catch (err) {
            console.error("Delete question error:", err);
            setError(
                err.response?.data?.message || "Unable to delete question."
            );
        }
    };

    const handleMoveQuestion = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= questions.length) return;

        const reordered = [...questions];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);

        setQuestions(reordered);

        try {
            setError("");
            const orderedQuestionIds = reordered.map((q) => q.questionId);
            const res = await api.put(
                `/feedback/admin/workshops/${selectedWorkshopId}/questions/reorder`,
                { orderedQuestionIds }
            );
            setQuestions(getQuestionList(res.data?.questions).length
                ? getQuestionList(res.data?.questions)
                : reordered);
            setMessage("Question order updated.");
        } catch (err) {
            console.error("Reorder error:", err);
            setError(
                err.response?.data?.message || "Unable to reorder questions."
            );
            fetchWorkshopQuestions(selectedWorkshopId);
        }
    };

    const departmentOptions = useMemo(() => {
        const set = new Set();
        (analytics?.submissions || []).forEach((s) => {
            if (s.user?.department) set.add(s.user.department);
        });
        return Array.from(set).sort();
    }, [analytics]);

    const applyFilters = (nextFilters) => {
        setFilters(nextFilters);
        fetchWorkshopAnalytics(selectedWorkshopId, nextFilters);
    };

    // ========================================================================
    // VIEW 1: WORKSHOP LIST
    // ========================================================================
    if (!selectedWorkshopId) {
        return (
            <div className="admin-page">
                <div className="admin-page-heading">
                    <div>
                        <p className="admin-eyebrow">FEEDBACK &amp; ANALYTICS</p>
                        <h1>Feedback Management</h1>
                        <p>
                            Select a workshop to manage its feedback questions and inspect student analytics.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="admin-secondary-btn"
                        onClick={fetchWorkshops}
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

                <div className="workshop-admin-table-card">
                    {loading ? (
                        <div className="admin-table-message">Loading workshops...</div>
                    ) : workshops.length === 0 ? (
                        <div className="admin-table-message">No workshops found.</div>
                    ) : (
                        <div className="admin-table-scroll">
                            <table className="workshop-admin-table">
                                <thead>
                                    <tr>
                                        <th>Workshop</th>
                                        <th>Date</th>
                                        <th>Status</th>
                                        <th>Questions</th>
                                        <th>Submissions</th>
                                        <th>Avg Rating</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {workshops.map((w) => (
                                        <tr key={w.workshopId}>
                                            <td>
                                                <strong>{w.workshopName}</strong>
                                                <small>ID: #{w.workshopId} &middot; {w.organizer || "NammaQA"}</small>
                                            </td>
                                            <td>{formatDate(w.workshopDate)}</td>
                                            <td>
                                                <span className={`workshop-status status-${w.status?.toLowerCase()}`}>
                                                    {w.status}
                                                </span>
                                            </td>
                                            <td>{w._count?.feedbackQuestions ?? 0}</td>
                                            <td>{w._count?.feedbackSubmissions ?? 0}</td>
                                            <td>
                                                {w._count?.feedbacks > 0 ? (
                                                    <span className="admin-stars-inline">
                                                        ★ {w.averageRating} / 5
                                                    </span>
                                                ) : (
                                                    "—"
                                                )}
                                            </td>
                                            <td>
                                                <div className="workshop-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-edit-btn"
                                                        onClick={() => openWorkshop(w.workshopId, "questions")}
                                                    >
                                                        Questions
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="admin-primary-btn admin-btn-compact"
                                                        onClick={() => openWorkshop(w.workshopId, "analytics")}
                                                    >
                                                        Analytics
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // ========================================================================
    // VIEW 2: SELECTED WORKSHOP (QUESTIONS & ANALYTICS TABS)
    // ========================================================================
    const overview = analytics?.overview || {};
    const dist = overview.ratingDistribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    return (
        <div className="admin-page">
            <button
                type="button"
                className="admin-back-btn"
                onClick={() => {
                    setSelectedWorkshopId(null);
                    setAnalytics(null);
                    setQuestions([]);
                    setError("");
                    setMessage("");
                }}
            >
                <ArrowLeftIcon size={15} />
                <span>Back to All Workshops</span>
            </button>

            <div className="admin-page-heading">
                <div>
                    <p className="admin-eyebrow">WORKSHOP FEEDBACK</p>
                    <h1>{selectedWorkshop?.workshopName || `Workshop #${selectedWorkshopId}`}</h1>
                    <p>
                        {formatDate(selectedWorkshop?.workshopDate)} &middot;{" "}
                        {selectedWorkshop?.organizer || "NammaQA"}
                    </p>
                </div>

                <div className="admin-tabs">
                    <button
                        type="button"
                        className={`admin-tab-btn ${activeTab === "questions" ? "active" : ""}`}
                        onClick={() => switchTab("questions")}
                    >
                        Question Management
                    </button>
                    <button
                        type="button"
                        className={`admin-tab-btn ${activeTab === "analytics" ? "active" : ""}`}
                        onClick={() => switchTab("analytics")}
                    >
                        Feedback Reports &amp; Analytics
                    </button>
                </div>
            </div>

            {message && (
                <div className="admin-alert admin-alert-success" role="status">
                    <div className="admin-alert-content">
                        <CheckCircleIcon size={16} />
                        <span>{message}</span>
                    </div>
                    <button type="button" onClick={() => setMessage("")}>×</button>
                </div>
            )}

            {error && (
                <div className="admin-alert admin-alert-error" role="alert">
                    <div className="admin-alert-content">
                        <AlertCircleIcon size={16} />
                        <span>{error}</span>
                    </div>
                    <button type="button" onClick={() => setError("")}>×</button>
                </div>
            )}

            {activeTab === "questions" ? (
                <>
                    <div className="workshop-admin-toolbar">
                        <button
                            type="button"
                            className="admin-primary-btn"
                            onClick={openCreateQuestion}
                        >
                            + Add Question
                        </button>

                        {questions.length === 0 && !detailLoading && (
                            <button
                                type="button"
                                className="admin-secondary-btn"
                                onClick={handleInitStandardQuestions}
                            >
                                Initialize Standard 8 Questions
                            </button>
                        )}

                        <button
                            type="button"
                            className="admin-secondary-btn"
                            onClick={() => fetchWorkshopQuestions(selectedWorkshopId)}
                            disabled={detailLoading}
                        >
                            <RefreshCwIcon size={14} />
                            <span>Refresh</span>
                        </button>
                    </div>

                    <div className="workshop-admin-table-card">
                        {detailLoading ? (
                            <div className="admin-table-message">Loading questions...</div>
                        ) : questions.length === 0 ? (
                            <div className="admin-table-message">
                                No feedback questions configured for this workshop yet. Click &ldquo;Initialize Standard 8 Questions&rdquo; or &ldquo;+ Add Question&rdquo;.
                            </div>
                        ) : (
                            <div className="admin-table-scroll">
                                <table className="workshop-admin-table">
                                    <thead>
                                        <tr>
                                            <th>Order</th>
                                            <th>Question</th>
                                            <th>Category</th>
                                            <th>Status</th>
                                            <th>Responses</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {questions.map((q, idx) => (
                                            <tr key={q.questionId}>
                                                <td>
                                                    <div className="order-controls">
                                                        <span className="order-num">{idx + 1}</span>
                                                        <button
                                                            type="button"
                                                            className="order-arrow-btn"
                                                            disabled={idx === 0}
                                                            onClick={() => handleMoveQuestion(idx, -1)}
                                                            title="Move up"
                                                        >
                                                            ↑
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="order-arrow-btn"
                                                            disabled={idx === questions.length - 1}
                                                            onClick={() => handleMoveQuestion(idx, 1)}
                                                            title="Move down"
                                                        >
                                                            ↓
                                                        </button>
                                                    </div>
                                                </td>
                                                <td>
                                                    <strong>{q.questionText}</strong>
                                                </td>
                                                <td>{q.category}</td>
                                                <td>
                                                    <span
                                                        className={`workshop-status ${
                                                            q.isActive ? "status-completed" : "status-cancelled"
                                                        }`}
                                                    >
                                                        {q.isActive ? "ACTIVE" : "INACTIVE"}
                                                    </span>
                                                </td>
                                                <td>{q._count?.feedbacks ?? 0}</td>
                                                <td>
                                                    <div className="workshop-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-edit-btn"
                                                            onClick={() => openEditQuestion(q)}
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-secondary-btn admin-btn-compact"
                                                            onClick={() => handleToggleActive(q)}
                                                        >
                                                            {q.isActive ? "Deactivate" : "Activate"}
                                                        </button>
                                                        {(q._count?.feedbacks ?? 0) === 0 && (
                                                            <button
                                                                type="button"
                                                                className="admin-delete-btn"
                                                                onClick={() => handleDeleteQuestion(q)}
                                                            >
                                                                Delete
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <>
                    {/* Filters */}
                    <div className="workshop-admin-toolbar toolbar-wrap">
                        <input
                            type="search"
                            placeholder="Search student name, email, or remarks..."
                            value={filters.search}
                            onChange={(e) =>
                                applyFilters({ ...filters, search: e.target.value })
                            }
                        />
                        <select
                            className="admin-filter-select"
                            value={filters.rating}
                            onChange={(e) =>
                                applyFilters({ ...filters, rating: e.target.value })
                            }
                            aria-label="Filter by rating"
                        >
                            <option value="ALL">All Ratings</option>
                            <option value="5">5 Stars</option>
                            <option value="4">4 Stars</option>
                            <option value="3">3 Stars</option>
                            <option value="2">2 Stars</option>
                            <option value="1">1 Star</option>
                        </select>
                        <select
                            className="admin-filter-select"
                            value={filters.department}
                            onChange={(e) =>
                                applyFilters({ ...filters, department: e.target.value })
                            }
                            aria-label="Filter by department"
                        >
                            <option value="ALL">All Departments</option>
                            {departmentOptions.map((d) => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                        <input
                            type="date"
                            className="admin-filter-select"
                            value={filters.dateFrom}
                            onChange={(e) =>
                                applyFilters({ ...filters, dateFrom: e.target.value })
                            }
                            aria-label="From date"
                        />
                        <input
                            type="date"
                            className="admin-filter-select"
                            value={filters.dateTo}
                            onChange={(e) =>
                                applyFilters({ ...filters, dateTo: e.target.value })
                            }
                            aria-label="To date"
                        />
                    </div>

                    {detailLoading ? (
                        <div className="admin-card">
                            <div className="admin-table-message">Loading analytics...</div>
                        </div>
                    ) : (
                        <>
                            {/* Overview KPIs */}
                            <div className="workshop-admin-stats">
                                <div className="workshop-admin-stat">
                                    <span>Total Submissions</span>
                                    <strong>{overview.totalSubmissions ?? 0}</strong>
                                </div>
                                <div className="workshop-admin-stat">
                                    <span>Average Overall Rating</span>
                                    <strong>
                                        {overview.totalResponses > 0
                                            ? `${overview.averageOverallRating} / 5`
                                            : "—"}
                                    </strong>
                                </div>
                                <div className="workshop-admin-stat">
                                    <span>Total Question Responses</span>
                                    <strong>{overview.totalResponses ?? 0}</strong>
                                </div>
                                <div className="workshop-admin-stat">
                                    <span>Students Responded</span>
                                    <strong>{overview.totalStudentsResponded ?? 0}</strong>
                                </div>
                            </div>

                            {/* Rating Distribution + Question-wise Chart */}
                            <div className="admin-dashboard-grid">
                                <div className="admin-card">
                                    <div className="admin-card-header">
                                        <div>
                                            <h3>Overall Rating Distribution</h3>
                                            <p>Breakdown across all question responses</p>
                                        </div>
                                    </div>
                                    <div className="rating-dist-bars">
                                        {[5, 4, 3, 2, 1].map((star) => {
                                            const count = dist[star] || 0;
                                            const pct =
                                                overview.totalResponses > 0
                                                    ? Math.round((count / overview.totalResponses) * 100)
                                                    : 0;
                                            return (
                                                <div key={star} className="rating-dist-row">
                                                    <span className="rating-star-label">{star} ★</span>
                                                    <div className="admin-progress-track">
                                                        <div
                                                            className="admin-progress-fill fill-gold"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                    <span className="rating-count-label">
                                                        {count} ({pct}%)
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="admin-card">
                                    <div className="admin-card-header">
                                        <div>
                                            <h3>Question-wise Average Rating</h3>
                                            <p>Average score out of 5 per question</p>
                                        </div>
                                    </div>
                                    <div className="admin-breakdown-list">
                                        {(analytics?.questionAnalytics || []).map((q, idx) => (
                                            <div key={q.questionId} className="admin-breakdown-row">
                                                <div className="admin-breakdown-label">
                                                    <span className="truncate-question">
                                                        {idx + 1}. {q.questionText}
                                                    </span>
                                                    <strong>{q.averageRating || 0} / 5</strong>
                                                </div>
                                                <div className="admin-progress-track">
                                                    <div
                                                        className="admin-progress-fill fill-navy"
                                                        style={{ width: `${(q.averageRating / 5) * 100}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Question-wise Analytics Table */}
                            <div className="workshop-admin-table-card" style={{ marginBottom: 20 }}>
                                <div className="admin-card-header" style={{ padding: "18px 20px 0" }}>
                                    <div>
                                        <h3>Question-wise Detailed Breakdown</h3>
                                        <p>Response counts per star rating for each question</p>
                                    </div>
                                </div>
                                <div className="admin-table-scroll">
                                    <table className="workshop-admin-table">
                                        <thead>
                                            <tr>
                                                <th>Question</th>
                                                <th>Category</th>
                                                <th>Responses</th>
                                                <th>Avg Rating</th>
                                                <th>5★</th>
                                                <th>4★</th>
                                                <th>3★</th>
                                                <th>2★</th>
                                                <th>1★</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(analytics?.questionAnalytics || []).map((q) => (
                                                <tr key={q.questionId}>
                                                    <td>
                                                        <strong>{q.questionText}</strong>
                                                        {!q.isActive && <small>Deactivated</small>}
                                                    </td>
                                                    <td>{q.category}</td>
                                                    <td>{q.totalResponses}</td>
                                                    <td><strong>{q.averageRating}</strong></td>
                                                    <td>{q.distribution[5]}</td>
                                                    <td>{q.distribution[4]}</td>
                                                    <td>{q.distribution[3]}</td>
                                                    <td>{q.distribution[2]}</td>
                                                    <td>{q.distribution[1]}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Individual Student Submissions */}
                            <div className="workshop-admin-table-card">
                                <div className="admin-card-header" style={{ padding: "18px 20px 0" }}>
                                    <div>
                                        <h3>Individual Student Submissions</h3>
                                        <p>Click View to inspect all question ratings for a submission</p>
                                    </div>
                                </div>
                                {(analytics?.submissions || []).length === 0 ? (
                                    <div className="admin-table-message">
                                        No feedback submissions match the current filters.
                                    </div>
                                ) : (
                                    <div className="admin-table-scroll">
                                        <table className="workshop-admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Student</th>
                                                    <th>Email</th>
                                                    <th>Department</th>
                                                    <th>Submitted On</th>
                                                    <th>Avg Rating</th>
                                                    <th>Remarks</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {analytics.submissions.map((sub) => (
                                                    <tr key={sub.submissionId}>
                                                        <td><strong>{sub.user?.fullName || "—"}</strong></td>
                                                        <td>{sub.user?.email || "—"}</td>
                                                        <td>{sub.user?.department || "—"}</td>
                                                        <td>{formatDateTime(sub.submittedAt)}</td>
                                                        <td>
                                                            <span className="admin-stars">
                                                                {renderStars(sub.averageRating)}
                                                            </span>{" "}
                                                            <small>({sub.averageRating}/5)</small>
                                                        </td>
                                                        <td className="admin-comment-cell">
                                                            {sub.remarks || "—"}
                                                        </td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="admin-edit-btn"
                                                                onClick={() => setSelectedSubmission(sub)}
                                                            >
                                                                View
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </>
            )}

            {/* Create/Edit Question Modal */}
            {showQuestionModal && (
                <div className="admin-modal-backdrop" onClick={() => !savingQuestion && setShowQuestionModal(false)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <div>
                                <h2>{editingQuestion ? "Edit Feedback Question" : "Add Feedback Question"}</h2>
                                <p>
                                    {editingQuestion && (editingQuestion._count?.feedbacks ?? 0) > 0
                                        ? "This question already has responses. Its text is locked to preserve historical accuracy."
                                        : "Configure question text, category, and display order."}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={() => setShowQuestionModal(false)}
                                disabled={savingQuestion}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleSaveQuestion}>
                            <div className="admin-form-grid">
                                <label className="admin-form-full">
                                    Question Text *
                                    <textarea
                                        rows={3}
                                        maxLength={500}
                                        required
                                        disabled={
                                            Boolean(editingQuestion) &&
                                            (editingQuestion._count?.feedbacks ?? 0) > 0
                                        }
                                        value={questionForm.questionText}
                                        onChange={(e) =>
                                            setQuestionForm((p) => ({
                                                ...p,
                                                questionText: e.target.value,
                                            }))
                                        }
                                        placeholder="Enter feedback question"
                                    />
                                </label>

                                <label>
                                    Category
                                    <select
                                        value={questionForm.category}
                                        onChange={(e) =>
                                            setQuestionForm((p) => ({
                                                ...p,
                                                category: e.target.value,
                                            }))
                                        }
                                    >
                                        {CATEGORIES.map((c) => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Display Order
                                    <input
                                        type="number"
                                        min={1}
                                        value={questionForm.displayOrder}
                                        onChange={(e) =>
                                            setQuestionForm((p) => ({
                                                ...p,
                                                displayOrder: Number(e.target.value) || 1,
                                            }))
                                        }
                                    />
                                </label>

                                <label className="admin-form-full">
                                    Status
                                    <select
                                        value={questionForm.isActive ? "true" : "false"}
                                        onChange={(e) =>
                                            setQuestionForm((p) => ({
                                                ...p,
                                                isActive: e.target.value === "true",
                                            }))
                                        }
                                    >
                                        <option value="true">Active (visible to students)</option>
                                        <option value="false">Inactive (hidden from new submissions)</option>
                                    </select>
                                </label>
                            </div>

                            <div className="admin-modal-actions">
                                <button
                                    type="button"
                                    className="admin-secondary-btn"
                                    onClick={() => setShowQuestionModal(false)}
                                    disabled={savingQuestion}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="admin-primary-btn"
                                    disabled={savingQuestion}
                                >
                                    {savingQuestion ? "Saving..." : "Save Question"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Submission Detail Modal */}
            {selectedSubmission && (
                <div className="admin-modal-backdrop" onClick={() => setSelectedSubmission(null)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="admin-modal-header">
                            <div>
                                <h2>{selectedSubmission.user?.fullName || "Student"}&apos;s Feedback</h2>
                                <p>
                                    {selectedSubmission.user?.email} &middot; Submitted{" "}
                                    {formatDateTime(selectedSubmission.submittedAt)}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={() => setSelectedSubmission(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-submission-responses">
                            {(selectedSubmission.responses || []).map((r, idx) => (
                                <div key={r.feedbackId} className="admin-detail-item">
                                    <span>{r.categorySnapshot || "Question"}</span>
                                    <strong>{idx + 1}. {r.questionTextSnapshot}</strong>
                                    <div className="admin-stars" style={{ marginTop: 6 }}>
                                        {renderStars(r.rating)} <small>({r.rating}/5)</small>
                                    </div>
                                </div>
                            ))}

                            <div className="admin-detail-item">
                                <span>Additional Comments &amp; Suggestions</span>
                                <strong>{selectedSubmission.remarks || "No remarks provided."}</strong>
                            </div>
                        </div>

                        <div className="admin-modal-actions">
                            <button
                                type="button"
                                className="admin-primary-btn"
                                onClick={() => setSelectedSubmission(null)}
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

export default AdminFeedback;
