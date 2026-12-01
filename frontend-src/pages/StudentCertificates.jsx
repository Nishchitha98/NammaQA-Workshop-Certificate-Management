import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { PortalFooter, PortalNavbar } from "../components/PortalChrome";
import { AlertCircleIcon, DownloadIcon, EyeIcon, RefreshCwIcon } from "../components/Icons";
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

function StudentCertificates() {
    const [certificates, setCertificates] = useState([]);
    const [pendingReviewCount, setPendingReviewCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);
    const [viewingId, setViewingId] = useState(null);
    const navigate = useNavigate();

    const fetchCertificates = async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/certificates/my");
            setCertificates(response.data?.certificates || []);
            setPendingReviewCount(response.data?.pendingReviewCount || 0);
        } catch (requestError) {
            console.error("Student certificates load error:", requestError);
            if (requestError.response?.status === 401) {
                localStorage.removeItem("token");
                navigate("/", { replace: true });
                return;
            }
            setError(
                requestError.response?.data?.message ||
                "Unable to load your certificates. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;

        api.get("/certificates/my")
            .then((response) => {
                if (active) {
                    setCertificates(response.data?.certificates || []);
                    setPendingReviewCount(response.data?.pendingReviewCount || 0);
                }
            })
            .catch((requestError) => {
                console.error("Student certificates load error:", requestError);
                if (!active) return;

                if (requestError.response?.status === 401) {
                    localStorage.removeItem("token");
                    navigate("/", { replace: true });
                    return;
                }
                setError(
                    requestError.response?.data?.message ||
                    "Unable to load your certificates. Please try again."
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [navigate]);

    const downloadCertificate = async (certificate) => {
        try {
            setDownloadingId(certificate.certificateId);
            const response = await api.get(
                `/certificates/my/${certificate.certificateId}/download`,
                { responseType: "blob" }
            );
            const url = URL.createObjectURL(
                new Blob([response.data], { type: "application/pdf" })
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = `${certificate.certificateNumber}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch (requestError) {
            console.error("Student certificate download error:", requestError);
            let message = "Unable to download this certificate. Please try again.";
            const responseData = requestError.response?.data;

            if (responseData instanceof Blob) {
                try {
                    const errorBody = JSON.parse(await responseData.text());
                    const messages = {
                        CERTIFICATE_FILE_NOT_FOUND:
                            "The emailed certificate file could not be retrieved. Please contact an administrator.",
                        CERTIFICATE_EMAIL_NOT_SENT:
                            "The certificate is available to download after it has been sent to your email.",
                        CERTIFICATE_NOT_FOUND: "Certificate not found.",
                    };
                    message = messages[errorBody.message] || errorBody.message || message;
                } catch {
                    message = "The certificate download failed. Please try again.";
                }
            } else {
                message = responseData?.message || message;
            }

            if (requestError.response?.status === 401) {
                localStorage.removeItem("token");
                navigate("/", { replace: true });
                return;
            }

            setError(message);
        } finally {
            setDownloadingId(null);
        }
    };

    const viewCertificate = async (certificate) => {
        try {
            setViewingId(certificate.certificateId);
            const response = await api.get(
                `/certificates/my/${certificate.certificateId}/download`,
                { responseType: "blob" }
            );
            const pdfUrl = URL.createObjectURL(
                new Blob([response.data], { type: "application/pdf" })
            );
            window.open(pdfUrl, "_blank", "noopener,noreferrer");
            window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60000);
        } catch (requestError) {
            console.error("Student certificate preview error:", requestError);
            setError("Unable to view this certificate. Please try again.");
        } finally {
            setViewingId(null);
        }
    };

    return (
        <div className="student-certificates-page">
            <PortalNavbar isDashboard />
            <main className="student-certificates-main">
                <header className="student-certificates-heading">
                    <div>
                        <p className="certificate-eyebrow">STUDENT DASHBOARD</p>
                        <h1>My Certificates</h1>
                        <p>View and download certificates for your completed workshops.</p>
                    </div>
                    <button
                        type="button"
                        className="certificate-refresh-btn"
                        onClick={fetchCertificates}
                        disabled={loading}
                    >
                        <RefreshCwIcon size={15} />
                        {loading ? "Refreshing..." : "Refresh"}
                    </button>
                </header>

                {error && (
                    <div className="certificate-student-error" role="alert">
                        <AlertCircleIcon size={18} />
                        <span>{error}</span>
                        <button type="button" onClick={() => setError("")} aria-label="Dismiss error">×</button>
                    </div>
                )}

                {pendingReviewCount > 0 && (
                    <div className="student-certificate-pending-message" role="status">
                        Your certificate{pendingReviewCount === 1 ? " is" : "s are"} being reviewed by the administrator. {pendingReviewCount === 1 ? "It will" : "They will"} be available after approval.
                    </div>
                )}

                {loading ? (
                    <div className="student-certificate-state">Loading your certificates...</div>
                ) : error && certificates.length === 0 ? (
                    <div className="student-certificate-state">
                        Your certificates could not be loaded. Use Refresh to try again.
                    </div>
                ) : certificates.length === 0 ? (
                    <div className="student-certificate-state">
                        <h2>{pendingReviewCount > 0 ? "No approved certificates yet" : "No certificates available yet"}</h2>
                        <p>
                            {pendingReviewCount > 0
                                ? "Approved certificates will appear here when the review is complete."
                                : "Successfully generated certificates for your registrations will appear here after administrator review."}
                        </p>
                    </div>
                ) : (
                    <div className="student-certificate-list">
                        {certificates.map((certificate) => (
                            <article className="student-certificate-card" key={certificate.certificateId}>
                                <div className="student-certificate-card-header">
                                    <div>
                                        <p className="certificate-eyebrow">WORKSHOP CERTIFICATE</p>
                                        <h2>{certificate.workshopName}</h2>
                                    </div>
                                    <div className="student-certificate-card-actions">
                                        <span className="certificate-badge approved">Approved</span>
                                        {certificate.emailStatus === "SENT" && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="student-certificate-view"
                                                    onClick={() => viewCertificate(certificate)}
                                                    disabled={viewingId === certificate.certificateId}
                                                >
                                                    <EyeIcon size={16} />
                                                    {viewingId === certificate.certificateId ? "Opening..." : "View Certificate"}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="student-certificate-download"
                                                    onClick={() => downloadCertificate(certificate)}
                                                    disabled={downloadingId === certificate.certificateId}
                                                >
                                                    {downloadingId === certificate.certificateId ? (
                                                        "Preparing download..."
                                                    ) : (
                                                        <>
                                                            <DownloadIcon size={16} />
                                                            Download Certificate
                                                        </>
                                                    )}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="student-certificate-meta">
                                    <div><span>Certificate number</span><strong>{certificate.certificateNumber}</strong></div>
                                    <div><span>Generated date</span><strong>{formatDate(certificate.generatedAt)}</strong></div>
                                    <div><span>Approval status</span><strong>Approved</strong></div>
                                </div>
                                {certificate.emailStatus !== "SENT" && (
                                    <p className="student-certificate-availability-message" role="status">
                                        Your certificate will be available to download after it has been sent to your email.
                                    </p>
                                )}
                            </article>
                        ))}
                    </div>
                )}
            </main>
            <PortalFooter isDashboard />
        </div>
    );
}

export default StudentCertificates;
