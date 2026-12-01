import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../services/api";
import WorkshopCard from "../components/WorkshopCard";
import { PortalNavbar, PortalFooter } from "../components/PortalChrome";
import {
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  SparklesIcon,
  CalendarIcon,
  ArrowRightIcon,
} from "../components/Icons";

const WHATSAPP_CHANNEL_URL =
  "https://www.whatsapp.com/channel/0029VaBY9Vl6GcGDnAzEQY1N";
const MEETUPS_URL = "https://nammaqa.com/meetups";

function Workshops() {
  const [workshops, setWorkshops] = useState([]);
  const [registrationsByWorkshop, setRegistrationsByWorkshop] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activeWorkshopFilter, setActiveWorkshopFilter] = useState("available");

  const navigate = useNavigate();

  const fetchWorkshopData = async () => {
    try {
      setLoading(true);
      setError("");

      const [workshopResponse, registrationResponse] = await Promise.all([
        api.get("/workshops"),
        api.get("/registrations/my"),
      ]);

      setWorkshops(workshopResponse.data.workshops || []);

      const regMap = {};
      (registrationResponse.data.registrations || []).forEach(
        (registration) => {
          if (registration.status === "REGISTERED") {
            regMap[registration.workshopId] = registration;
          }
        }
      );

      setRegistrationsByWorkshop(regMap);
    } catch (err) {
      console.error("Workshop loading error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/");
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to load workshops. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkshopData();
  }, []);

  const registeredCount = Object.keys(registrationsByWorkshop).length;
  const availableCount = workshops.length - registeredCount;
  const filteredWorkshops = workshops.filter((workshop) =>
    activeWorkshopFilter === "enrolled"
      ? Boolean(registrationsByWorkshop[workshop.workshopId])
      : !registrationsByWorkshop[workshop.workshopId]
  );

  return (
    <div className="workshops-page-container">
      <PortalNavbar isDashboard />

      {/* Hero Section */}
      <section className="workshops-hero-section">
        <div className="workshops-hero-content">
          <div className="workshops-hero-top">
            <div>
              <div className="workshops-hero-badge">
                <SparklesIcon size={12} />
                <span>Workshops &amp; Sessions</span>
              </div>

              <h1>Explore Workshops</h1>

              <p>
                Click any workshop card to view full details, register and download your certificate.
              </p>
            </div>

            {!loading && (
              <div className="workshops-stats-strip" aria-label="Workshop Summary">
                <button
                  type="button"
                  className={`stat-chip ${activeWorkshopFilter === "available" ? "stat-chip-accent" : ""}`}
                  onClick={() => setActiveWorkshopFilter("available")}
                  aria-pressed={activeWorkshopFilter === "available"}
                >
                  <span className="stat-chip-value">{availableCount}</span>
                  <span className="stat-chip-label">Available</span>
                </button>
                <button
                  type="button"
                  className={`stat-chip ${activeWorkshopFilter === "enrolled" ? "stat-chip-accent" : ""}`}
                  onClick={() => setActiveWorkshopFilter("enrolled")}
                  aria-pressed={activeWorkshopFilter === "enrolled"}
                >
                  <span className="stat-chip-value">{registeredCount}</span>
                  <span className="stat-chip-label">Enrolled</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="workshops-main-content">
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

        {/* Loading Skeletons */}
        {loading ? (
          <div className="workshops-grid" aria-label="Loading workshops">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton-card">
                <div className="skeleton-shimmer" style={{ height: "160px", borderRadius: "12px" }} />
                <div className="skeleton-shimmer skeleton-badge" />
                <div className="skeleton-shimmer skeleton-title" />
                <div className="skeleton-shimmer skeleton-meta" />
              </div>
            ))}
          </div>
        ) : workshops.length === 0 ? (
          <div className="empty-state-box">
            <div className="empty-state-icon">
              <CalendarIcon size={26} />
            </div>

            <h2 className="empty-state-title">No Workshops Available</h2>

            <p className="empty-state-desc">
              There are no workshops scheduled at this moment. Please check back
              later for upcoming campus sessions.
            </p>
          </div>
        ) : (
          filteredWorkshops.length === 0 ? (
            <div className="empty-state-box">
              <h2 className="empty-state-title">
                {activeWorkshopFilter === "enrolled"
                  ? "No Enrolled Workshops"
                  : "No Available Workshops"}
              </h2>
            </div>
          ) : (
            <div className="workshops-grid">
              {filteredWorkshops.map((workshop) => (
                <WorkshopCard
                  key={workshop.workshopId}
                  workshop={workshop}
                  registered={Boolean(
                    registrationsByWorkshop[workshop.workshopId]
                  )}
                />
              ))}
            </div>
          )
        )}

        <section className="workshop-notify-section">
          <div className="workshop-notify-content">
            <h2>Want to get notified?</h2>
            <p>
              Workshop seats go fast. Join our WhatsApp channel to hear the
              moment a new one drops.
            </p>
            <div className="workshop-notify-actions">
              <a
                className="workshop-notify-primary"
                href={WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join WhatsApp Channel
                <ArrowRightIcon size={16} />
              </a>
              <a
                className="workshop-notify-secondary"
                href={MEETUPS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                See Meetups Too
              </a>
            </div>
          </div>
        </section>
      </main>

      <PortalFooter />
    </div>
  );
}

export default Workshops;
