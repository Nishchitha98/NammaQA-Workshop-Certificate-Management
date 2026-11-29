import { useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api";
import { AlertCircleIcon, RefreshCwIcon } from "../components/Icons";
import "./admin.css";
import "./certificates.css";

function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function StatusBadge({ value, kind }) {
    const labels = {
        GENERATED: "Generated",
        FAILED: kind === "email" ? "Email Failed" : "Failed",
        PROCESSING: "Processing",
        SENDING: "Sending",
        PENDING: kind === "approval"
            ? "Pending Approval"
            : kind === "email"
                ? "Email Pending"
                : "Pending",
        APPROVED: "Approved",
        SENT: "Email Sent",
        NOT_ELIGIBLE: "Not eligible",
    };
    const statusClass = {
        GENERATED: "generated",
        FAILED: "failed",
        PROCESSING: "processing",
        SENDING: "sending",
        PENDING: kind === "approval" ? "pending-approval" : "neutral",
        APPROVED: "approved",
        SENT: "approved",
        NOT_ELIGIBLE: "neutral",
    };

    return (
        <span className={`certificate-badge ${statusClass[value] || "neutral"}`}>
            {labels[value] || value || "Unknown"}
        </span>
    );
}

function AdminCertificates() {
    const [certificates, setCertificates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [workshopFilter, setWorkshopFilter] = useState("ALL");
    const [approvalFilter, setApprovalFilter] = useState("ALL");
    const [generationFilter, setGenerationFilter] = useState("ALL");
    const [selectedIds, setSelectedIds] = useState([]);
    const [preview, setPreview] = useState(null);
    const [busy, setBusy] = useState(false);
    const [emailBusyId, setEmailBusyId] = useState(null);
    const [bulkEmailBusy, setBulkEmailBusy] = useState(false);
    const emailOperationLock = useRef(false);
    const [toast, setToast] = useState(null);
    const previewRequestId = useRef(0);

    useEffect(() => {
        if (preview?.pdfUrl) {
            return () => URL.revokeObjectURL(preview.pdfUrl);
        }
    }, [preview?.pdfUrl]);

    useEffect(() => () => {
        previewRequestId.current += 1;
    }, []);

    const fetchCertificates = async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/certificates/admin/list");
            setCertificates(response.data?.certificates || []);
        } catch (requestError) {
            console.error("Admin certificates load error:", requestError);
            setError(
                requestError.response?.data?.message ||
                "Unable to load certificates. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;

        api.get("/certificates/admin/list")
            .then((response) => {
                if (active) setCertificates(response.data?.certificates || []);
            })
            .catch((requestError) => {
                console.error("Admin certificates load error:", requestError);
                if (active) {
                    setError(
                        requestError.response?.data?.message ||
                        "Unable to load certificates. Please try again."
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const workshops = useMemo(() => {
        const values = new Map();
        certificates.forEach((certificate) => {
            if (certificate.workshop?.workshopId) {
                values.set(
                    certificate.workshop.workshopId,
                    certificate.workshop.workshopName
                );
            }
        });
        return Array.from(values, ([id, name]) => ({ id, name }));
    }, [certificates]);

    const filteredCertificates = useMemo(() => {
        const query = search.trim().toLowerCase();
        return certificates.filter((certificate) => {
            const matchesSearch =
                !query ||
                certificate.student?.fullName?.toLowerCase().includes(query) ||
                certificate.student?.email?.toLowerCase().includes(query);
            const matchesWorkshop =
                workshopFilter === "ALL" ||
                String(certificate.workshop?.workshopId) === workshopFilter;
            const matchesApproval =
                approvalFilter === "ALL" ||
                certificate.approvalStatus === approvalFilter;
            const matchesGeneration =
                generationFilter === "ALL" ||
                certificate.generationStatus === generationFilter;
            return (
                matchesSearch &&
                matchesWorkshop &&
                matchesApproval &&
                matchesGeneration
            );
        });
    }, [
        certificates,
        search,
        workshopFilter,
        approvalFilter,
        generationFilter,
    ]);

    const generatedCount = certificates.filter(
        (certificate) => certificate.generationStatus === "GENERATED"
    ).length;
    const pendingApprovalCount = certificates.filter(
        (certificate) =>
            certificate.generationStatus === "GENERATED" &&
            certificate.approvalStatus === "PENDING"
    ).length;
    const approvedCount = certificates.filter(
        (certificate) =>
            certificate.generationStatus === "GENERATED" &&
            certificate.approvalStatus === "APPROVED"
    ).length;
    const approvedForSending = certificates.filter(
        (certificate) =>
            certificate.emailEligible
    ).length;
    const emailedCount = certificates.filter((certificate) => certificate.emailStatus === "SENT").length;
    const failedEmailCount = certificates.filter((certificate) => certificate.emailStatus === "FAILED").length;
    const retryableFailedEmailCount = certificates.filter(
        (certificate) => certificate.emailEligible && certificate.emailStatus === "FAILED"
    ).length;

    const eligibleVisible = filteredCertificates.filter(
        (certificate) =>
            certificate.generationStatus === "GENERATED" &&
            certificate.approvalStatus === "PENDING"
    );
    const eligibleCertificateIds = certificates
        .filter((certificate) =>
            certificate.generationStatus === "GENERATED" &&
            certificate.approvalStatus === "PENDING"
        )
        .map((certificate) => certificate.certificateId);
    const selectedEligibleIds = selectedIds.filter((id) =>
        eligibleCertificateIds.includes(id)
    );
    const selectedSendIds = selectedIds.filter((id) =>
        certificates.some((certificate) =>
            certificate.certificateId === id &&
            certificate.emailEligible
        )
    );
    const pendingVisibleCount = filteredCertificates.filter(
        (certificate) =>
            certificate.generationStatus === "GENERATED" &&
            certificate.approvalStatus === "PENDING"
    ).length;

    const openPreview = async (certificate) => {
        const requestId = previewRequestId.current + 1;
        previewRequestId.current = requestId;
        setPreview({ certificate, pdfUrl: "", loading: true, error: "" });
        try {
            const [detailsResponse, pdfResponse] = await Promise.all([
                api.get(`/certificates/admin/details/${certificate.certificateId}`),
                api.get(`/certificates/admin/preview/${certificate.certificateId}`, {
                    responseType: "blob",
                }),
            ]);
            if (!pdfResponse.headers["content-type"]?.includes("application/pdf")) {
                throw new Error("The preview endpoint did not return a PDF.");
            }
            const pdfUrl = URL.createObjectURL(
                new Blob([pdfResponse.data], { type: "application/pdf" })
            );
            if (previewRequestId.current !== requestId) {
                URL.revokeObjectURL(pdfUrl);
                return;
            }
            setPreview({
                certificate: detailsResponse.data?.certificate || certificate,
                pdfUrl,
                loading: false,
                error: "",
            });
        } catch (requestError) {
            if (previewRequestId.current !== requestId) return;
            console.error("Certificate preview error:", requestError);
            setPreview({
                certificate,
                pdfUrl: "",
                loading: false,
                error:
                    requestError.response?.data?.message ||
                    "Unable to load this certificate PDF.",
            });
        }
    };

    const handleSingleApproval = async () => {
        if (!preview?.certificate || !preview.pdfUrl) return;
        const certificate = preview.certificate;
        if (!window.confirm(`Approve certificate ${certificate.certificateNumber}?`)) {
            return;
        }

        try {
            setBusy(true);
            const response = await api.post(
                `/certificates/admin/approve/${certificate.certificateId}`
            );
            setToast({ type: "success", message: response.data?.message || "Certificate approved." });
            setSelectedIds((ids) => ids.filter((id) => id !== certificate.certificateId));
            setPreview(null);
            await fetchCertificates();
        } catch (requestError) {
            console.error("Certificate approval error:", requestError);
            setToast({
                type: "error",
                message: requestError.response?.data?.message || "Unable to approve certificate.",
            });
        } finally {
            setBusy(false);
        }
    };

    const handleBulkApproval = async () => {
        if (!selectedEligibleIds.length) return;
        if (!window.confirm(`Approve ${selectedEligibleIds.length} selected certificate(s)?`)) {
            return;
        }

        try {
            setBusy(true);
            const response = await api.post("/certificates/admin/bulk-approve", {
                certificateIds: selectedEligibleIds,
            });
            setToast({ type: "success", message: response.data?.message || "Bulk approval complete." });
            setSelectedIds((ids) => ids.filter((id) => !selectedEligibleIds.includes(id)));
            await fetchCertificates();
        } catch (requestError) {
            console.error("Bulk certificate approval error:", requestError);
            setToast({
                type: "error",
                message: requestError.response?.data?.message || "Unable to approve selected certificates.",
            });
        } finally {
            setBusy(false);
        }
    };

    const handleCertificateEmail = async (certificate) => {
        if (emailOperationLock.current) return;
        const retrying = certificate.emailStatus === "FAILED";
        const action = retrying ? "retry" : "send";
        emailOperationLock.current = true;
        setEmailBusyId(certificate.certificateId);

        try {
            const response = await api.post(
                `/certificates/admin/${retrying ? "retry-email" : "send-email"}/${certificate.certificateId}`
            );
            setToast({
                type: "success",
                message: response.data?.message ||
                    `Certificate email ${retrying ? "retried" : "sent"} successfully.`,
            });
            await fetchCertificates();
        } catch (requestError) {
            console.error(`Certificate email ${action} error:`, requestError);
            setToast({
                type: "error",
                message:
                    requestError.response?.data?.error ||
                    requestError.response?.data?.message ||
                    `Unable to ${action} certificate email.`,
            });
            await fetchCertificates();
        } finally {
            emailOperationLock.current = false;
            setEmailBusyId(null);
        }
    };

    const handleSendSelectedCertificates = async () => {
        if (emailOperationLock.current || selectedSendIds.length === 0) return;
        if (!window.confirm(`Send certificate emails to ${selectedSendIds.length} selected student(s)?`)) {
            return;
        }

        emailOperationLock.current = true;
        setBulkEmailBusy(true);
        let sent = 0;
        let failed = 0;

        try {
            for (const certificateId of selectedSendIds) {
                try {
                    await api.post(`/certificates/admin/send-email/${certificateId}`);
                    sent += 1;
                } catch {
                    failed += 1;
                }
            }
            setToast({
                type: failed > 0 ? "error" : "success",
                message: `Email delivery complete: ${sent} sent, ${failed} failed.`,
            });
            setSelectedIds((ids) => ids.filter((id) => !selectedSendIds.includes(id)));
            await fetchCertificates();
        } finally {
            emailOperationLock.current = false;
            setBulkEmailBusy(false);
        }
    };

    const handleSendAllCertificates = async () => {
        if (emailOperationLock.current || approvedForSending === 0) return;
        if (!window.confirm(`Send certificate emails to ${approvedForSending} eligible student(s)?`)) {
            return;
        }

        emailOperationLock.current = true;
        setBulkEmailBusy(true);
        try {
            const response = await api.post("/certificates/admin/send-all");
            const result = response.data;
            setToast({
                type: result.failed > 0 ? "error" : "success",
                message: result.message ||
                    `Email delivery complete: ${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped.`,
            });
            await fetchCertificates();
        } catch (requestError) {
            console.error("Bulk certificate email error:", requestError);
            setToast({
                type: "error",
                message: requestError.response?.data?.message || "Unable to send eligible certificate emails.",
            });
        } finally {
            emailOperationLock.current = false;
            setBulkEmailBusy(false);
        }
    };

    const handleRetryFailedEmails = async () => {
        if (emailOperationLock.current || retryableFailedEmailCount === 0) return;
        if (!window.confirm(`Retry ${retryableFailedEmailCount} failed certificate email(s)?`)) {
            return;
        }

        emailOperationLock.current = true;
        setBulkEmailBusy(true);
        try {
            const response = await api.post("/certificates/admin/retry-failed");
            const result = response.data;
            setToast({
                type: result.failed > 0 ? "error" : "success",
                message: result.message ||
                    `Failed email retry complete: ${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped.`,
            });
            await fetchCertificates();
        } catch (requestError) {
            console.error("Bulk certificate retry error:", requestError);
            setToast({
                type: "error",
                message: requestError.response?.data?.message || "Unable to retry failed certificate emails.",
            });
        } finally {
            emailOperationLock.current = false;
            setBulkEmailBusy(false);
        }
    };

    const toggleSelection = (certificateId) => {
        setSelectedIds((ids) =>
            ids.includes(certificateId)
                ? ids.filter((id) => id !== certificateId)
                : [...ids, certificateId]
        );
    };

    const selectAllPending = () => {
        const visibleIds = eligibleVisible.map((certificate) => certificate.certificateId);
        setSelectedIds((ids) => [...new Set([...ids, ...visibleIds])]);
    };

    const closePreview = () => {
        previewRequestId.current += 1;
        setPreview(null);
    };

    return (
        <div className="certificate-admin-page">
            <div className="admin-page-heading certificate-page-heading">
                <div>
                    <p className="admin-eyebrow">CERTIFICATE WORKFLOW</p>
                    <h1>Certificate Management</h1>
                    <p>Review generated certificates and manage Admin approvals.</p>
                </div>
                <button
                    type="button"
                    className="admin-secondary-btn"
                    onClick={fetchCertificates}
                    disabled={loading}
                >
                    <RefreshCwIcon size={14} />
                    <span>{loading ? "Refreshing..." : "Refresh"}</span>
                </button>
            </div>

            {toast && (
                <div className={`certificate-toast ${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
                    <span>{toast.message}</span>
                    <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button>
                </div>
            )}

            <div className="certificate-summary">
                <div>
                    <span>Generated</span>
                    <strong>{loading ? "—" : generatedCount}</strong>
                </div>
                <div>
                    <span>Pending Approval</span>
                    <strong>{loading ? "—" : pendingApprovalCount}</strong>
                </div>
                <div>
                    <span>Approved</span>
                    <strong>{loading ? "—" : approvedCount}</strong>
                </div>
                <div>
                    <span>Email Eligible</span>
                    <strong>{loading ? "—" : approvedForSending}</strong>
                </div>
                <div>
                    <span>Email Sent</span>
                    <strong>{loading ? "—" : emailedCount}</strong>
                </div>
                <div>
                    <span>Email Failed</span>
                    <strong>{loading ? "—" : failedEmailCount}</strong>
                </div>
            </div>

            <div className="certificate-toolbar">
                <input
                    type="search"
                    placeholder="Search student name or email..."
                    aria-label="Search by student name or email"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <select
                    value={workshopFilter}
                    onChange={(event) => setWorkshopFilter(event.target.value)}
                    aria-label="Filter by workshop"
                >
                    <option value="ALL">All workshops</option>
                    {workshops.map((workshop) => (
                        <option key={workshop.id} value={workshop.id}>{workshop.name}</option>
                    ))}
                </select>
                <select
                    value={approvalFilter}
                    onChange={(event) => setApprovalFilter(event.target.value)}
                    aria-label="Filter by approval status"
                >
                    <option value="ALL">All approval statuses</option>
                    <option value="PENDING">Pending Approval</option>
                    <option value="APPROVED">Approved</option>
                </select>
                <select
                    value={generationFilter}
                    onChange={(event) => setGenerationFilter(event.target.value)}
                    aria-label="Filter by generation status"
                >
                    <option value="ALL">All generation statuses</option>
                    <option value="GENERATED">Generated</option>
                    <option value="PROCESSING">Processing</option>
                    <option value="PENDING">Pending</option>
                    <option value="FAILED">Failed</option>
                </select>
            </div>

            <div className="certificate-bulk-bar">
                <div>
                    <strong>{selectedIds.length} certificate(s) selected</strong>
                    <span>
                        {pendingVisibleCount === 0
                            ? "No certificates are pending approval in this view. Already-approved certificates cannot be approved again."
                            : eligibleVisible.length
                                ? "Tick certificates to select them, then approve or send the selected certificates."
                                : "No eligible certificates are available in this view."}
                    </span>
                </div>
                <div className="certificate-bulk-actions">
                    <button type="button" className="certificate-text-btn" onClick={selectAllPending} disabled={!eligibleVisible.length}>
                        Select All
                    </button>
                    <button
                        type="button"
                        className="admin-primary-btn"
                        onClick={handleBulkApproval}
                        disabled={!selectedEligibleIds.length || busy}
                    >
                        Approve Selected
                    </button>
                </div>
            </div>

            <section className="certificate-table-card" aria-label="Certificates">
                {loading ? (
                    <div className="certificate-table-message">Loading certificates...</div>
                ) : error ? (
                    <div className="certificate-table-message certificate-error-state" role="alert">
                        <AlertCircleIcon size={18} />
                        <span>{error}</span>
                        <button type="button" className="admin-secondary-btn" onClick={fetchCertificates}>Try again</button>
                    </div>
                ) : filteredCertificates.length === 0 ? (
                    <div className="certificate-table-message">
                        {certificates.length === 0 ? "No certificates have been generated yet." : "No certificates match the current filters."}
                    </div>
                ) : (
                    <div className="certificate-table-scroll">
                        <table className="certificate-table">
                            <thead>
                                <tr>
                                    <th aria-label="Select" />
                                    <th>Certificate ID</th>
                                    <th>Student Name</th>
                                    <th>Student Email</th>
                                    <th>Workshop Name</th>
                                    <th>Certificate Number</th>
                                    <th>Generation Status</th>
                                    <th>Approval Status</th>
                                    <th>Email Status</th>
                                    <th>Generated Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCertificates.map((certificate) => {
                                    const eligible =
                                        certificate.generationStatus === "GENERATED" &&
                                        certificate.approvalStatus === "PENDING";
                                    const selectableForSend = certificate.emailEligible;
                                    return (
                                        <tr key={certificate.certificateId}>
                                            <td>
                                                <input
                                                    type="checkbox"
                                                    aria-label={`Select certificate ${certificate.certificateNumber}`}
                                                    checked={selectedIds.includes(certificate.certificateId)}
                                                    disabled={(!eligible && !selectableForSend) || busy}
                                                    title={
                                                        !eligible
                                                            ? (selectableForSend ? "Select this approved certificate for sending." : "Only pending or approved eligible certificates can be selected.")
                                                            : "Select this certificate for approval."
                                                    }
                                                    onChange={() => toggleSelection(certificate.certificateId)}
                                                />
                                            </td>
                                            <td>#{certificate.certificateId}</td>
                                            <td><strong>{certificate.student?.fullName || "—"}</strong></td>
                                            <td>{certificate.student?.email || "—"}</td>
                                            <td>{certificate.workshop?.workshopName || "—"}</td>
                                            <td className="certificate-number">{certificate.certificateNumber}</td>
                                            <td><StatusBadge value={certificate.generationStatus} kind="generation" /></td>
                                            <td>
                                                <StatusBadge
                                                    value={certificate.generationStatus === "GENERATED" ? certificate.approvalStatus : "NOT_ELIGIBLE"}
                                                    kind="approval"
                                                />
                                            </td>
                                            <td>
                                                <span title={certificate.emailError || ""}>
                                                    <StatusBadge value={certificate.emailStatus} kind="email" />
                                                </span>
                                                {certificate.emailError && (
                                                    <small className="certificate-email-error">
                                                        {certificate.emailError}
                                                    </small>
                                                )}
                                                {certificate.emailAttempts > 0 && (
                                                    <small className="certificate-email-meta">
                                                        {certificate.emailAttempts} attempt{certificate.emailAttempts === 1 ? "" : "s"}
                                                        {certificate.emailLastAttemptAt
                                                            ? ` · Last: ${formatDate(certificate.emailLastAttemptAt)}`
                                                            : ""}
                                                        {certificate.emailedAt
                                                            ? ` · Sent: ${formatDate(certificate.emailedAt)}`
                                                            : ""}
                                                    </small>
                                                )}
                                            </td>
                                            <td>{formatDate(certificate.generationStatus === "GENERATED" ? certificate.generatedAt : null)}</td>
                                            <td>
                                                {certificate.generationStatus === "GENERATED" ? (
                                                    <div className="certificate-row-actions">
                                                        <button
                                                            type="button"
                                                            className="certificate-view-btn"
                                                            onClick={() => openPreview(certificate)}
                                                        >
                                                            View Certificate
                                                        </button>
                                                        {certificate.emailEligible && (
                                                            <button
                                                                type="button"
                                                                className="certificate-email-action"
                                                                onClick={() => handleCertificateEmail(certificate)}
                                                                disabled={emailBusyId === certificate.certificateId || bulkEmailBusy}
                                                            >
                                                                {emailBusyId === certificate.certificateId
                                                                    ? "Sending..."
                                                                    : certificate.emailStatus === "FAILED"
                                                                        ? "Retry Email"
                                                                        : "Send Certificate"}
                                                            </button>
                                                        )}
                                                        {certificate.emailStatus === "SENDING" && (
                                                            <span className="certificate-muted">Sending...</span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="certificate-muted">Unavailable</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="certificate-email-panel">
                <div>
                    <h2>Send Certificates</h2>
                    <p>{approvedForSending} approved certificate(s) eligible for sending.</p>
                </div>
                <div className="certificate-bulk-actions">
                    <button
                        type="button"
                        className="admin-secondary-btn"
                        onClick={handleSendSelectedCertificates}
                        disabled={!selectedSendIds.length || bulkEmailBusy || emailBusyId !== null}
                    >
                        {bulkEmailBusy ? "Sending..." : `Send Selected (${selectedSendIds.length})`}
                    </button>
                    <button
                        type="button"
                        className="admin-secondary-btn"
                        onClick={handleRetryFailedEmails}
                        disabled={!retryableFailedEmailCount || bulkEmailBusy || emailBusyId !== null}
                    >
                        {bulkEmailBusy ? "Processing..." : `Retry Failed Emails (${retryableFailedEmailCount})`}
                    </button>
                    <button
                        type="button"
                        className="admin-primary-btn"
                        onClick={handleSendAllCertificates}
                        disabled={!approvedForSending || bulkEmailBusy || emailBusyId !== null}
                    >
                        {bulkEmailBusy ? "Sending..." : `Send All Eligible Certificates (${approvedForSending})`}
                    </button>
                </div>
            </section>

            {preview && (
                <div className="admin-modal-backdrop certificate-modal-backdrop" onClick={closePreview}>
                    <section
                        className="certificate-preview-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="certificate-preview-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="certificate-preview-header">
                            <div>
                                <p className="admin-eyebrow">CERTIFICATE REVIEW</p>
                                <h2 id="certificate-preview-title">{preview.certificate.certificateNumber}</h2>
                                <span>{preview.certificate.student?.fullName} · {preview.certificate.workshop?.workshopName}</span>
                            </div>
                            <button type="button" className="admin-modal-close" onClick={closePreview} aria-label="Close preview">×</button>
                        </header>
                        <div className="certificate-preview-content">
                            {preview.loading ? (
                                <div className="certificate-table-message">Loading secure PDF preview...</div>
                            ) : preview.error ? (
                                <div className="certificate-table-message certificate-error-state" role="alert">
                                    <AlertCircleIcon size={18} />
                                    <span>{preview.error}</span>
                                </div>
                            ) : (
                                <iframe
                                    title={`Certificate ${preview.certificate.certificateNumber}`}
                                    src={preview.pdfUrl}
                                />
                            )}
                        </div>
                        <footer className="certificate-preview-footer">
                            <span>
                                This certificate is available for approval.
                            </span>
                            <div>
                                <button type="button" className="admin-secondary-btn" onClick={closePreview}>Close</button>
                                {preview.certificate.generationStatus === "GENERATED" && preview.certificate.approvalStatus === "PENDING" && (
                                    <button
                                        type="button"
                                        className="admin-primary-btn"
                                        onClick={handleSingleApproval}
                                        disabled={!preview.pdfUrl || busy}
                                    >
                                        {busy ? "Approving..." : "Approve Certificate"}
                                    </button>
                                )}
                            </div>
                        </footer>
                    </section>
                </div>
            )}
        </div>
    );
}

export default AdminCertificates;
