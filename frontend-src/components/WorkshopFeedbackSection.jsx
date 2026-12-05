import { useEffect, useState } from "react";
import api from "../services/api";
import {
  AlertCircleIcon,
  SparklesIcon,
  Spinner,
} from "./Icons";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

function StarRatingInput({ questionId, value, onChange, disabled = false }) {
  const [hovered, setHovered] = useState(0);
  const activeValue = hovered || value || 0;

  return (
    <div className="star-rating-row">
      <div
        className="star-rating-group"
        role="radiogroup"
        aria-label={`Rating for question ${questionId}`}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= activeValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} star${star > 1 ? "s" : ""} - ${RATING_LABELS[star]}`}
              disabled={disabled}
              className={`star-btn ${isFilled ? "filled" : ""}`}
              onClick={() => onChange(questionId, star)}
              onMouseEnter={() => !disabled && setHovered(star)}
              onMouseLeave={() => setHovered(0)}
            >
              {isFilled ? "★" : "☆"}
            </button>
          );
        })}
      </div>
      <span className={`star-rating-caption ${value ? "selected" : ""}`}>
        {value ? `${value}/5 · ${RATING_LABELS[value]}` : "Select rating"}
      </span>
    </div>
  );
}

export default function WorkshopFeedbackSection({
  workshopId,
  isRegistered,
  onStateChange,
}) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackState, setFeedbackState] = useState(null);
  const [ratings, setRatings] = useState({});
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");

  const fetchFeedbackState = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get(`/feedback/workshop/${workshopId}`);
      setFeedbackState(res.data);
    } catch (err) {
      console.error("Feedback state fetch error:", err);
      setError(
        err.response?.data?.message || "Unable to load workshop feedback status."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedbackState();
  }, [workshopId, isRegistered]);

  useEffect(() => {
    if (feedbackState) {
      onStateChange?.(feedbackState);
    }
  }, [feedbackState, onStateChange]);

  const handleRatingChange = (questionId, star) => {
    setRatings((prev) => ({ ...prev, [questionId]: star }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !feedbackState?.questions) return;

    setError("");

    const questions = feedbackState.questions;
    const unanswered = questions.filter((q) => !ratings[q.questionId]);

    if (unanswered.length > 0) {
      setError("Please rate all questions before submitting your feedback.");
      return;
    }

    if (remarks.trim().length > 1000) {
      setError("Additional comments cannot exceed 1000 characters.");
      return;
    }

    try {
      setSubmitting(true);
      const answers = questions.map((q) => ({
        questionId: q.questionId,
        rating: ratings[q.questionId],
      }));

      await api.post(`/feedback/workshop/${workshopId}`, {
        answers,
        remarks: remarks.trim(),
      });

      setFeedbackState((prev) => ({
        ...prev,
        alreadySubmitted: true,
        eligible: false,
        reason: "ALREADY_SUBMITTED",
      }));
    } catch (err) {
      console.error("Submit feedback error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to submit feedback. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Only show feedback section when the workshop has active questions and is eligible.
  if (loading) {
    return null;
  }

  if (!feedbackState) {
    return error ? (
      <section
        className="feedback-section-card"
        aria-label="Workshop Feedback"
      >
        <div className="toast-notification error" role="alert">
          <div className="toast-notification-content">
            <AlertCircleIcon size={18} />
            <span>{error}</span>
          </div>
        </div>
      </section>
    ) : null;
  }

  if (feedbackState.reason !== "ELIGIBLE") {
    return null;
  }

  return (
    <section
      className="feedback-section-card"
      aria-label="Workshop Feedback"
    >
      <div className="feedback-section-header">
        <div className="feedback-section-badge">
          <SparklesIcon size={15} />
          <span>WORKSHOP FEEDBACK</span>
        </div>
        <h2 className="feedback-section-title">Tell us how it went</h2>
        <p className="feedback-section-subtitle">
          Your ratings and suggestions help us improve future workshops.
        </p>
      </div>

      {error && (
        <div className="toast-notification error" role="alert">
          <div className="toast-notification-content">
            <AlertCircleIcon size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="feedback-form">
        <div className="feedback-questions-list">
          {(feedbackState.questions || []).map((q, idx) => (
            <div key={q.questionId} className="feedback-question-item">
              {q.category && (
                <span className="feedback-category-tag">{q.category}</span>
              )}
              <p className="feedback-question-text">
                {idx + 1}. {q.questionText}
              </p>
              <StarRatingInput
                questionId={q.questionId}
                value={ratings[q.questionId] || 0}
                onChange={handleRatingChange}
                disabled={submitting}
              />
            </div>
          ))}
        </div>

        <div className="feedback-remarks-group">
          <label htmlFor="feedback-remarks" className="feedback-remarks-label">
            Additional Comments &amp; Suggestions (Optional)
          </label>
          <textarea
            id="feedback-remarks"
            className="feedback-remarks-textarea"
            rows={4}
            maxLength={1000}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            disabled={submitting}
            placeholder="Share your experience, suggestions for improvement, or anything else you'd like us to know..."
          />
          <div className="feedback-char-counter">
            {remarks.length} / 1000 characters
          </div>
        </div>

        <div className="feedback-submit-row">
          <button
            type="submit"
            className="btn-submit-feedback"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Spinner size={18} />
                <span>Submitting Feedback...</span>
              </>
            ) : (
              <span>Submit Feedback</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
