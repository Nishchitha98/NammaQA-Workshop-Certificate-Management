import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  UsersIcon,
  CheckCircleIcon,
} from "./Icons";

// Interpret database date/time values as IST wall-clock values.
const IST_OFFSET_MINUTES = 330;

export function getIstTimestamp(dateValue, timeValue) {
  if (!dateValue || !timeValue) return null;

  const date = new Date(dateValue);
  const time = new Date(timeValue);

  if (Number.isNaN(date.getTime()) || Number.isNaN(time.getTime())) {
    return null;
  }

  const istWallClockAsUtc = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    time.getUTCHours(),
    time.getUTCMinutes(),
    time.getUTCSeconds()
  );

  return istWallClockAsUtc - IST_OFFSET_MINUTES * 60 * 1000;
}

export function getCertificateTimestamp(value) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return (
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    ) -
    IST_OFFSET_MINUTES * 60 * 1000
  );
}

export function formatDate(dateValue) {
  if (!dateValue) return "Date not available";

  const date = new Date(dateValue);

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatTime(timeValue) {
  if (!timeValue) return "Time not specified";

  const date = new Date(timeValue);

  return new Date(
    Date.UTC(2020, 0, 1, date.getUTCHours(), date.getUTCMinutes())
  ).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
}

function getCountdown(targetTimestamp, now) {
  const difference = Math.max(0, targetTimestamp - now);
  const totalSeconds = Math.floor(difference / 1000);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (value) => String(value).padStart(2, "0");

  return { days: pad(days), hours: pad(hours), minutes: pad(minutes), seconds: pad(seconds) };
}

function CountdownBoxes({ label, targetTimestamp, now }) {
  const { days, hours, minutes, seconds } = getCountdown(targetTimestamp, now);
  return (
    <div className="countdown-wrapper">
      <p className="countdown-label-text">{label}</p>
      <div className="countdown-boxes">
        <div className="countdown-box">
          <span className="countdown-box-num">{days}</span>
          <span className="countdown-box-unit">DAYS</span>
        </div>
        <div className="countdown-box">
          <span className="countdown-box-num">{hours}</span>
          <span className="countdown-box-unit">HOURS</span>
        </div>
        <div className="countdown-box">
          <span className="countdown-box-num">{minutes}</span>
          <span className="countdown-box-unit">MINS</span>
        </div>
        <div className="countdown-box">
          <span className="countdown-box-num">{seconds}</span>
          <span className="countdown-box-unit">SECS</span>
        </div>
      </div>
    </div>
  );
}

export function WorkshopCountdown({
  workshop,
  registration,
  onDownloadCertificate,
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const workshopStart = getIstTimestamp(workshop.workshopDate, workshop.startTime);
  const workshopEnd = getIstTimestamp(workshop.workshopDate, workshop.endTime);

  if (
    workshop.status === "COMPLETED" &&
    registration?.certificate?.generationStatus === "GENERATED" &&
    registration?.certificate?.approvalStatus === "APPROVED"
  ) {
    return (
      <div className="workshop-countdown">
        <strong>Certificate is ready!</strong>
        <button
          type="button"
          className="card-action-btn register"
          onClick={() =>
            onDownloadCertificate(registration.certificate.certificateId)
          }
        >
          Download Certificate
        </button>
      </div>
    );
  }

  if (
    workshop.status === "COMPLETED" &&
    registration?.certificateReviewStatus === "PENDING_APPROVAL"
  ) {
    return (
      <div className="workshop-countdown">
        <strong>Certificate pending approval</strong>
        <div>
          Your certificate is being reviewed by the administrator. It will be
          available after approval.
        </div>
      </div>
    );
  }

  if (workshopStart === null) {
    return (
      <div className="workshop-countdown">
        Workshop timing is not available yet.
      </div>
    );
  }

  if (now < workshopStart) {
    return (
      <div className="workshop-countdown">
        <CountdownBoxes
          label="EVENT STARTS IN"
          targetTimestamp={workshopStart}
          now={now}
        />
      </div>
    );
  }

  if (workshopEnd === null || now < workshopEnd) {
    return (
      <div className="workshop-countdown">
        <strong>Workshop in Progress</strong>
      </div>
    );
  }

  return (
    <div className="workshop-countdown">
      <strong>Workshop session ended</strong>
      <div>Waiting for the administrator to mark it completed.</div>
    </div>
  );
}

function WorkshopCard({ workshop, registered }) {
  const navigate = useNavigate();

  const workshopEnd = getIstTimestamp(workshop.workshopDate, workshop.endTime);
  const isPast = workshopEnd !== null && Date.now() > workshopEnd;

  const openDetails = () => {
    navigate(`/workshops/${workshop.workshopId}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDetails();
    }
  };

  return (
    <article
      className="workshop-card clickable-card"
      onClick={openDetails}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`View details for ${workshop.workshopName}`}
    >
      {/* Top Banner Poster Area */}
      <div className="workshop-card-banner">
        <div className="banner-decor-top">
          <span className="banner-org-tag">
            {workshop.organizer || "NAMMAQA"}
          </span>
          <span className="banner-session-tag">HANDS-ON WORKSHOP</span>
        </div>
        <div className="banner-title-preview">{workshop.workshopName}</div>
        <div className="banner-accent-bar" />
      </div>

      {/* Card Body */}
      <div className="workshop-card-body">
        <div className="workshop-pills-row">
          <span className="pill pill-yellow">Workshop</span>
          <span className="pill pill-green">Mode: Offline</span>
          {registered ? (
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

        <h3 className="workshop-card-title" title={workshop.workshopName}>
          {workshop.workshopName}
        </h3>

        <div className="workshop-compact-meta">
          <div className="compact-meta-row">
            <UsersIcon size={14} className="compact-meta-icon" />
            <span className="truncate-text" title={workshop.organizer}>
              {workshop.organizer || "NammaQA"}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export default WorkshopCard;
