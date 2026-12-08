import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import api from "../services/api";
import { PortalNavbar, PortalFooter } from "../components/PortalChrome";
import WorkshopFeedbackSection from "../components/WorkshopFeedbackSection";
import {
  formatDate,
  formatTime,
  getIstTimestamp,
  WorkshopCountdown,
} from "../components/WorkshopCard";
import {
  ArrowLeftIcon,
  CalendarIcon,
  MapPinIcon,
  UsersIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  Spinner,
  ArrowRightIcon,
  DownloadIcon,
  EyeIcon,
} from "../components/Icons";
import { getCertificateFilename } from "../utils/certificateFilename";

function parseDescriptionContent(description) {
  if (!description) {
    return {
      paragraphs: [
        "Join this hands-on workshop to build practical skills and learn directly from mentors and industry professionals.",
      ],
      bullets: [],
    };
  }

  const lines = description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const paragraphs = [];
  const bullets = [];

  for (const line of lines) {
    if (/^[-*•]\s+/.test(line)) {
      bullets.push(line.replace(/^[-*•]\s+/, ""));
    } else if (!/^what you'?ll explore:?$/i.test(line)) {
      paragraphs.push(line);
    }
  }

  return { paragraphs, bullets };
}

function WorkshopDetails() {
  const { workshopId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const feedbackOnlyPage = /^\/feedbacks?\/\d+\/?$/.test(pathname);

  const [workshop, setWorkshop] = useState(null);
  const [registration, setRegistration] = useState(null);
  const [feedbackState, setFeedbackState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [downloadingCertificateId, setDownloadingCertificateId] = useState(null);
  const [viewingCertificateId, setViewingCertificateId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const redirectToSignIn = () => {
    localStorage.removeItem("token");
    navigate("/", {
      replace: true,
      state: {
        from: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      },
    });
  };

  useEffect(() => {
    fetchDetails();
  }, [workshopId]);

  useEffect(() => {
    if (!loading && workshop && window.location.hash === "#feedback") {
      document.getElementById("feedback")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [loading, workshop]);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      setError("");

      const [workshopRes, registrationsRes] = await Promise.all([
        api.get(`/workshops/${workshopId}`),
        api.get("/registrations/my"),
      ]);

      setWorkshop(workshopRes.data.workshop || null);

      const myReg = (registrationsRes.data.registrations || []).find(
        (reg) =>
          Number(reg.workshopId) === Number(workshopId) &&
          reg.status === "REGISTERED"
      );

      setRegistration(myReg || null);
    } catch (err) {
      console.error("Workshop details error:", err);

      if (err.response?.status === 401) {
        redirectToSignIn();
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to load workshop details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (resendConfirmation = false) => {
    try {
      setRegistering(true);
      setError("");
      setMessage("");

      const response = await api.post(
        `/workshops/${workshopId}/register`,
        resendConfirmation ? { resendConfirmation: true } : {}
      );

      if (response.data?.registration) {
        setRegistration(response.data.registration);
      } else {
        await fetchDetails();
      }

      if (response.data?.confirmationEmailSent === false) {
        setError(
          response.data.message ||
            "Registration is complete, but the confirmation email could not be sent."
        );
      } else {
        setMessage(
          response.data?.message || "Registration successful! You are enrolled."
        );
      }
    } catch (err) {
      console.error("Registration error:", err);

      if (err.response?.status === 401) {
        redirectToSignIn();
        return;
      }

      setError(
        err.response?.data?.message ||
          "Workshop registration failed. Please try again."
      );
    } finally {
      setRegistering(false);
    }
  };

  const handleDownloadCertificate = async (certificateId) => {
    try {
      setError("");
      setMessage("");
      setDownloadingCertificateId(certificateId);

      const response = await api.get(
        `/certificates/my/${certificateId}/download`,
        {
          responseType: "blob",
        }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", getCertificateFilename(response.headers));
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);

      setMessage("Certificate downloaded successfully!");
    } catch (err) {
      console.error("Certificate download error:", err);

      if (err.response?.status === 401) {
        redirectToSignIn();
        return;
      }

      setError("Certificate could not be downloaded. Please try again.");
    } finally {
      setDownloadingCertificateId(null);
    }
  };

  const handleViewCertificate = async (certificateId) => {
    try {
      setError("");
      setViewingCertificateId(certificateId);
      const response = await api.get(
        `/certificates/my/${certificateId}/download`,
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: "application/pdf" })
      );
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error("Certificate preview error:", err);
      if (err.response?.status === 401) {
        redirectToSignIn();
        return;
      }
      setError("Certificate could not be opened. Please try again.");
    } finally {
      setViewingCertificateId(null);
    }
  };

  const isRegistered = Boolean(registration);
  const workshopEnd = workshop
    ? getIstTimestamp(workshop.workshopDate, workshop.endTime)
    : null;
  const isPast = workshopEnd !== null && Date.now() > workshopEnd;

  const { paragraphs, bullets } = parseDescriptionContent(
    workshop?.description
  );

  return (
    <div className="portal-shell details-page-bg">
      <PortalNavbar isDashboard={!feedbackOnlyPage} />

      <main className="workshop-details-main">
        {!feedbackOnlyPage && (
          <Link to="/" className="back-to-workshops-link">
            <ArrowLeftIcon size={16} />
            <span>Back to Student Portal</span>
          </Link>
        )}

        {loading ? (
          <div className="details-skeleton">
            <div className="skeleton-shimmer skeleton-badge" />
            <div className="skeleton-shimmer skeleton-title" style={{ height: "38px" }} />
            {!feedbackOnlyPage && (
              <div className="skeleton-shimmer" style={{ height: "240px", borderRadius: "16px" }} />
            )}
            <div className="skeleton-shimmer skeleton-meta" />
          </div>
        ) : !workshop ? (
          <div className="empty-state-box">
            <h2 className="empty-state-title">Workshop Not Found</h2>
            <p className="empty-state-desc">
              {error || "The requested workshop could not be found."}
            </p>
          </div>
        ) : (
          <div
            className={`workshop-details-container fade-in${feedbackOnlyPage ? " feedback-only-page" : ""}`}
          >
            {!feedbackOnlyPage && (
              <div className="workshop-pills-row">
                <span className="pill pill-yellow">Workshop</span>
                <span className="pill pill-green">Mode: Offline</span>
                {isRegistered ? (
                  <span className="pill pill-enrolled">
                    <CheckCircleIcon size={12} />
                    Enrolled
                  </span>
                ) : (
                  <span className={`pill ${isPast ? "pill-neutral" : "pill-navy"}`}>
                    {isPast ? "Past" : "Upcoming"}
                  </span>
                )}
              </div>
            )}

            <h1 className="workshop-details-title">{workshop.workshopName}</h1>

            {!feedbackOnlyPage && (
              <>
                <div className="workshop-details-poster">
                  <div className="poster-header-row">
                    <span className="poster-tag">
                      HANDS-ON WORKSHOP &middot; {workshop.organizer || "NAMMAQA"}
                    </span>
                  </div>

                  <h2 className="poster-headline">{workshop.workshopName}</h2>
                </div>

                <div className="details-info-box">
                  <div className="details-info-group">
                    <span className="details-info-label">WHEN</span>
                    <div className="details-info-value">
                      <CalendarIcon size={16} />
                      <span>
                        {formatDate(workshop.workshopDate)} &middot;{" "}
                        {formatTime(workshop.startTime)}
                        {workshop.endTime && ` – ${formatTime(workshop.endTime)}`}
                      </span>
                    </div>
                  </div>

                  <div className="details-info-group">
                    <span className="details-info-label">WHERE</span>
                    <div className="details-info-value">
                      <MapPinIcon size={16} />
                      <span>{workshop.venue || "Venue to be announced"}</span>
                    </div>
                  </div>

                  <div className="details-info-row-2col">
                    <div className="details-info-group">
                      <span className="details-info-label">ORGANIZER</span>
                      <div className="details-info-value">
                        <UsersIcon size={16} />
                        <span>{workshop.organizer || "NammaQA"}</span>
                      </div>
                    </div>

                    <div className="details-info-group">
                      <span className="details-info-label">MODE</span>
                      <div className="details-info-value">
                        <span>Offline</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="details-description-section">
                  {paragraphs.map((para, idx) => (
                    <p key={idx} className="details-paragraph">
                      {para}
                    </p>
                  ))}

                  {bullets.length > 0 && (
                    <div className="details-explore-block">
                      <h3>What you&apos;ll explore:</h3>
                      <ul className="details-explore-list">
                        {bullets.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="details-organizer-signoff">
                    Organised by {workshop.organizer || "NammaQA"}
                  </p>
                </div>

                <hr className="details-divider" />
              </>
            )}

            {/* Toasts */}
            {message && (
              <div className="toast-notification success" role="status">
                <div className="toast-notification-content">
                  <CheckCircleIcon size={18} />
                  <span>{message}</span>
                </div>
                <button
                  type="button"
                  className="toast-close-btn"
                  onClick={() => setMessage("")}
                  aria-label="Dismiss message"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            )}

            {error && (
              <div className="toast-notification error" role="alert">
                <div className="toast-notification-content">
                  <AlertCircleIcon size={18} />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  className="toast-close-btn"
                  onClick={() => setError("")}
                  aria-label="Dismiss error"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            )}

            {/* Below Details: Register Button, Timer, Certificate Availability */}
            {!feedbackOnlyPage && (
              <section className="details-action-section" aria-label="Workshop Registration and Certificate">
                {workshop.status === "COMPLETED" ? (
                  <div className="details-register-cta-row">
                    <button
                      type="button"
                      className="btn-register-details"
                      disabled
                    >
                      Registration Closed
                    </button>
                    {isRegistered && (
                      <button
                        type="button"
                        className="btn-register-details"
                        onClick={() => handleRegister(true)}
                        disabled={registering}
                      >
                        {registering
                          ? "Sending confirmation..."
                          : "Resend confirmation email"}
                      </button>
                    )}
                  </div>
                ) : isRegistered ? (
                  <div className="details-registered-panel">
                    <div className="details-registered-status">
                      <CheckCircleIcon size={20} />
                      <span>Already Registered for this Workshop</span>
                    </div>

                    <WorkshopCountdown workshop={workshop} />
                    <button
                      type="button"
                      className="btn-register-details"
                      onClick={() => handleRegister(true)}
                      disabled={registering}
                    >
                      {registering
                        ? "Sending confirmation..."
                        : "Resend confirmation email"}
                    </button>
                  </div>
                ) : (
                  <div className="details-register-cta-row">
                    <button
                      type="button"
                      className="btn-register-details"
                      onClick={handleRegister}
                      disabled={registering}
                    >
                      {registering ? (
                        <>
                          <Spinner size={18} />
                          <span>Registering...</span>
                        </>
                      ) : (
                        <>
                          <span>Register Now</span>
                          <ArrowRightIcon size={16} />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Student Workshop Feedback Section */}
            <div id="feedback" className={feedbackOnlyPage ? "feedback-only-section" : undefined}>
              <WorkshopFeedbackSection
                workshopId={workshop.workshopId}
                isRegistered={isRegistered}
                onStateChange={setFeedbackState}
              />

              {feedbackState?.alreadySubmitted && isRegistered && (
                <section
                  className="feedback-section-card"
                  aria-label="Certificate Availability"
                >
                  <div className="feedback-section-header">
                    <h2 className="feedback-section-title">
                      Certificate availability
                    </h2>
                    <p className="feedback-section-subtitle">
                      Your feedback has been submitted. View or download your
                      available workshop certificate here.
                    </p>
                  </div>

                  {registration.certificate ? (
                    <div className="student-certificate-card-actions">
                      <button
                        type="button"
                        className="student-certificate-view"
                        onClick={() =>
                          handleViewCertificate(
                            registration.certificate.certificateId
                          )
                        }
                        disabled={
                          viewingCertificateId ===
                          registration.certificate.certificateId
                        }
                      >
                        <EyeIcon size={16} />
                        {viewingCertificateId ===
                        registration.certificate.certificateId
                          ? "Opening..."
                          : "View Certificate"}
                      </button>
                      <button
                        type="button"
                        className="student-certificate-download"
                        onClick={() =>
                          handleDownloadCertificate(
                            registration.certificate.certificateId
                          )
                        }
                        disabled={
                          downloadingCertificateId ===
                          registration.certificate.certificateId
                        }
                      >
                        <DownloadIcon size={16} />
                        {downloadingCertificateId ===
                        registration.certificate.certificateId
                          ? "Preparing download..."
                          : "Download Certificate"}
                      </button>
                    </div>
                  ) : (
                    <p className="feedback-section-subtitle" role="status">
                      {registration.certificateReviewStatus ===
                      "PENDING_APPROVAL"
                        ? "Your certificate is being reviewed and will appear here after approval."
                        : "Your certificate will appear here when it is available."}
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>
        )}
      </main>

      <PortalFooter />
    </div>
  );
}

export default WorkshopDetails;
