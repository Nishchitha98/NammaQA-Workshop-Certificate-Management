import { useEffect, useState } from "react";
import api from "../services/api";
import { RefreshCwIcon, AlertCircleIcon, CheckCircleIcon } from "../components/Icons";
import "./admin.css";

const emptyForm = {
    workshopName: "",
    description: "",
    workshopDate: "",
    startTime: "",
    endTime: "",
    venue: "",
    organizer: "",
    status: "SCHEDULED",
};

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function formatTime(value) {
    if (!value) return "—";
    return new Date(value).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "UTC",
    });
}

function getDateInput(value) {
    if (!value) return "";
    return new Date(value).toISOString().slice(0, 10);
}

function getTimeInput(value) {
    if (!value) return "";
    return new Date(value).toISOString().slice(11, 16);
}

function getGenerationFailureDetails(generation) {
    return (generation?.failures || [])
        .map(({ registrationId, message }) => `Registration ${registrationId}: ${message}`)
        .join("; ")
        .slice(0, 1000);
}

function AdminWorkshops() {
    const [workshops, setWorkshops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [message, setMessage] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    const fetchWorkshops = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/workshops/admin/all");
            setWorkshops(response.data?.workshops || []);
        } catch (err) {
            console.error("Admin workshop loading error:", err);
            setError(
                err.response?.data?.message || "Unable to load workshops."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchWorkshops();
    }, []);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((previous) => ({ ...previous, [name]: value }));
    };

    const openCreateForm = () => {
        setEditingId(null);
        setForm(emptyForm);
        setFormError("");
        setError("");
        setMessage("");
        setShowForm(true);
    };

    const openEditForm = (workshop) => {
        setEditingId(workshop.workshopId);
        setForm({
            workshopName: workshop.workshopName || "",
            description: workshop.description || "",
            workshopDate: getDateInput(workshop.workshopDate),
            startTime: getTimeInput(workshop.startTime),
            endTime: getTimeInput(workshop.endTime),
            venue: workshop.venue || "",
            organizer: workshop.organizer || "",
            status: workshop.status || "SCHEDULED",
        });
        setFormError("");
        setError("");
        setMessage("");
        setShowForm(true);
    };

    const closeForm = () => {
        if (saving) return;
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
        setFormError("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (saving) return;

        setFormError("");
        setMessage("");

        if (!form.workshopName.trim() || !form.workshopDate) {
            setFormError("Workshop name and date are required.");
            return;
        }

        if (form.startTime && form.endTime && form.endTime <= form.startTime) {
            setFormError("End time must be later than start time.");
            return;
        }

        let generationFailureMessage = "";
        try {
            setSaving(true);

            const payload = {
                ...form,
                workshopName: form.workshopName.trim(),
                description: form.description.trim(),
                venue: form.venue.trim(),
                organizer: form.organizer.trim(),
            };

            if (editingId) {
                const response = await api.put(`/workshops/${editingId}`, payload);
                setMessage(response.data?.message || "Workshop updated successfully.");
                const generation = response.data?.certificateGeneration;
                if (generation?.failed > 0) {
                    const details = getGenerationFailureDetails(generation);
                    generationFailureMessage =
                        `Certificate generation failed for ${generation.failed} registration(s). Save the completed workshop again to retry.` +
                        (details ? ` Details: ${details}` : "");
                } else if (generation?.emailDelivery?.failed > 0) {
                    generationFailureMessage = `${generation.emailDelivery.failed} certificate email(s) failed. Retry them from the Certificates dashboard.`;
                }
            } else {
                await api.post("/workshops", payload);
                setMessage("Workshop created successfully.");
            }

            setShowForm(false);
            setEditingId(null);
            setForm(emptyForm);
            await fetchWorkshops();
            if (generationFailureMessage) setError(generationFailureMessage);
        } catch (err) {
            console.error("Workshop save error:", err);
            setFormError(
                err.response?.data?.message || "Unable to save workshop."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleStatusChange = async (workshop, newStatus) => {
        if (workshop.status === newStatus) return;

        if (
            newStatus === "CANCELLED" &&
            (workshop._count?.registrations ?? 0) > 0 &&
            !window.confirm(
                `Cancel "${workshop.workshopName}"? Students will no longer be able to register for this workshop.`
            )
        ) {
            return;
        }

        setError("");
        setMessage("");

        let generationFailureMessage = "";
        try {
            const response = await api.put(`/workshops/${workshop.workshopId}`, {
                workshopName: workshop.workshopName,
                description: workshop.description || "",
                workshopDate: getDateInput(workshop.workshopDate),
                startTime: getTimeInput(workshop.startTime),
                endTime: getTimeInput(workshop.endTime),
                venue: workshop.venue || "",
                organizer: workshop.organizer || "",
                status: newStatus,
            });
            setMessage(
                response.data?.message || `Workshop status updated to ${newStatus}.`
            );
            const generation = response.data?.certificateGeneration;
            if (generation?.failed > 0) {
                const details = getGenerationFailureDetails(generation);
                generationFailureMessage =
                    `Certificate generation failed for ${generation.failed} registration(s). Edit and save the completed workshop to retry.` +
                    (details ? ` Details: ${details}` : "");
            } else if (generation?.emailDelivery?.failed > 0) {
                generationFailureMessage = `${generation.emailDelivery.failed} certificate email(s) failed. Retry them from the Certificates dashboard.`;
            }
            await fetchWorkshops();
            if (generationFailureMessage) setError(generationFailureMessage);
        } catch (err) {
            console.error("Status update error:", err);
            setError(
                err.response?.data?.message || "Unable to update workshop status."
            );
        }
    };

    const handleDelete = async (workshop) => {
        const regCount = workshop._count?.registrations ?? 0;
        const fbCount = workshop._count?.feedbacks ?? 0;

        if (regCount > 0 || fbCount > 0) {
            setError(
                `"${workshop.workshopName}" has ${regCount} registration(s) and ${fbCount} feedback submission(s), so it cannot be deleted. Cancel it instead.`
            );
            return;
        }

        const confirmed = window.confirm(
            `Delete "${workshop.workshopName}"? This action cannot be undone.`
        );
        if (!confirmed) return;

        setError("");
        setMessage("");

        try {
            await api.delete(`/workshops/${workshop.workshopId}`);
            setMessage("Workshop deleted successfully.");
            await fetchWorkshops();
        } catch (err) {
            console.error("Workshop deletion error:", err);
            setError(
                err.response?.data?.message || "Unable to delete workshop."
            );
        }
    };

    const filteredWorkshops = workshops.filter((w) => {
        const q = search.trim().toLowerCase();
        const matchesQuery =
            !q ||
            w.workshopName?.toLowerCase().includes(q) ||
            w.venue?.toLowerCase().includes(q) ||
            w.organizer?.toLowerCase().includes(q);
        const matchesStatus =
            statusFilter === "ALL" || w.status === statusFilter;
        return matchesQuery && matchesStatus;
    });

    const counts = {
        total: workshops.length,
        scheduled: workshops.filter((w) => w.status === "SCHEDULED").length,
        completed: workshops.filter((w) => w.status === "COMPLETED").length,
        cancelled: workshops.filter((w) => w.status === "CANCELLED").length,
    };

    return (
        <div className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <p className="admin-eyebrow">WORKSHOP CATALOG</p>
                    <h1>Workshop Management</h1>
                    <p>Create, update, and manage all college workshops.</p>
                </div>

                <button
                    type="button"
                    className="admin-primary-btn"
                    onClick={openCreateForm}
                >
                    + Create Workshop
                </button>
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

            <div className="workshop-admin-stats">
                <div className="workshop-admin-stat">
                    <span>Total Workshops</span>
                    <strong>{counts.total}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Scheduled</span>
                    <strong>{counts.scheduled}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Completed</span>
                    <strong>{counts.completed}</strong>
                </div>
                <div className="workshop-admin-stat">
                    <span>Cancelled</span>
                    <strong>{counts.cancelled}</strong>
                </div>
            </div>

            <div className="workshop-admin-toolbar">
                <input
                    type="search"
                    placeholder="Search by workshop name, venue, or organizer..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />

                <select
                    className="admin-filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by workshop status"
                >
                    <option value="ALL">All Statuses</option>
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                </select>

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

            <div className="workshop-admin-table-card">
                {loading ? (
                    <div className="admin-table-message">Loading workshops...</div>
                ) : filteredWorkshops.length === 0 ? (
                    <div className="admin-table-message">No workshops found.</div>
                ) : (
                    <div className="admin-table-scroll">
                        <table className="workshop-admin-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Workshop Name</th>
                                    <th>Date</th>
                                    <th>Time</th>
                                    <th>Venue</th>
                                    <th>Organizer</th>
                                    <th>Status</th>
                                    <th>Registrations</th>
                                    <th>Feedback</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredWorkshops.map((workshop) => (
                                    <tr key={workshop.workshopId}>
                                        <td>#{workshop.workshopId}</td>

                                        <td>
                                            <strong>{workshop.workshopName}</strong>
                                        </td>

                                        <td>{formatDate(workshop.workshopDate)}</td>

                                        <td>
                                            {workshop.startTime
                                                ? `${formatTime(workshop.startTime)}${
                                                      workshop.endTime
                                                          ? ` – ${formatTime(workshop.endTime)}`
                                                          : ""
                                                  }`
                                                : "—"}
                                        </td>

                                        <td>{workshop.venue || "—"}</td>

                                        <td>{workshop.organizer || "—"}</td>

                                        <td>
                                            <select
                                                className={`workshop-status-select status-${workshop.status?.toLowerCase()}`}
                                                value={workshop.status}
                                                onChange={(e) =>
                                                    handleStatusChange(workshop, e.target.value)
                                                }
                                                aria-label={`Status for ${workshop.workshopName}`}
                                            >
                                                <option value="SCHEDULED">SCHEDULED</option>
                                                <option value="COMPLETED">COMPLETED</option>
                                                <option value="CANCELLED">CANCELLED</option>
                                            </select>
                                        </td>

                                        <td>{workshop._count?.registrations ?? 0}</td>

                                        <td>{workshop._count?.feedbacks ?? 0}</td>

                                        <td>
                                            <div className="workshop-actions">
                                                <button
                                                    type="button"
                                                    className="admin-edit-btn"
                                                    onClick={() => openEditForm(workshop)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-delete-btn"
                                                    onClick={() => handleDelete(workshop)}
                                                >
                                                    Delete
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

            {showForm && (
                <div className="admin-modal-backdrop">
                    <div className="admin-modal">
                        <div className="admin-modal-header">
                            <div>
                                <h2>
                                    {editingId ? "Edit Workshop" : "Create Workshop"}
                                </h2>
                                <p>Enter the workshop information below.</p>
                            </div>

                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={closeForm}
                                disabled={saving}
                            >
                                ×
                            </button>
                        </div>

                        {formError && (
                            <div className="admin-alert admin-alert-error" role="alert">
                                <div className="admin-alert-content">
                                    <AlertCircleIcon size={16} />
                                    <span>{formError}</span>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <div className="admin-form-grid">
                                <label className="admin-form-full">
                                    Workshop Name *
                                    <input
                                        name="workshopName"
                                        value={form.workshopName}
                                        onChange={handleChange}
                                        maxLength={150}
                                        required
                                        placeholder="Enter workshop name"
                                    />
                                </label>

                                <label className="admin-form-full">
                                    Description
                                    <textarea
                                        name="description"
                                        value={form.description}
                                        onChange={handleChange}
                                        rows={4}
                                        placeholder="Describe the workshop"
                                    />
                                </label>

                                <label>
                                    Workshop Date *
                                    <input
                                        type="date"
                                        name="workshopDate"
                                        value={form.workshopDate}
                                        onChange={handleChange}
                                        required
                                    />
                                </label>

                                <label>
                                    Status
                                    <select
                                        name="status"
                                        value={form.status}
                                        onChange={handleChange}
                                    >
                                        <option value="SCHEDULED">Scheduled</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CANCELLED">Cancelled</option>
                                    </select>
                                </label>

                                <label>
                                    Start Time
                                    <input
                                        type="time"
                                        name="startTime"
                                        value={form.startTime}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label>
                                    End Time
                                    <input
                                        type="time"
                                        name="endTime"
                                        value={form.endTime}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label>
                                    Venue
                                    <input
                                        name="venue"
                                        value={form.venue}
                                        onChange={handleChange}
                                        placeholder="Workshop venue"
                                    />
                                </label>

                                <label>
                                    Organizer
                                    <input
                                        name="organizer"
                                        value={form.organizer}
                                        onChange={handleChange}
                                        placeholder="Organizer name"
                                    />
                                </label>
                            </div>

                            <div className="admin-modal-actions">
                                <button
                                    type="button"
                                    className="admin-secondary-btn"
                                    onClick={closeForm}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="admin-primary-btn"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingId
                                            ? "Save Changes"
                                            : "Create Workshop"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminWorkshops;
