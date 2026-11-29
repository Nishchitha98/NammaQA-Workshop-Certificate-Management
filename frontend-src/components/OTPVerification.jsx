import { useState, useRef, useEffect } from "react";
import { MailIcon, RefreshCwIcon, Spinner } from "./Icons";

function OTPVerification({ email, onVerify, onResend, loading }) {
  // Support 6 individual digits for a modern, tactile experience
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const inputRefs = useRef([]);

  // Focus first digit box on mount
  useEffect(() => {
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, []);

  const otpString = digits.join("");

  const handleDigitChange = (index, value) => {
    const cleanValue = value.replace(/\D/g, "");

    // Handle single digit input
    if (cleanValue.length <= 1) {
      const nextDigits = [...digits];
      nextDigits[index] = cleanValue;
      setDigits(nextDigits);

      // Auto-advance to next input if digit entered
      if (cleanValue && index < 5 && inputRefs.current[index + 1]) {
        inputRefs.current[index + 1].focus();
      }
    } else {
      // Handle paste or multiple digits entered
      const pastedDigits = cleanValue.slice(0, 6).split("");
      const nextDigits = [...digits];
      pastedDigits.forEach((char, i) => {
        if (index + i < 6) {
          nextDigits[index + i] = char;
        }
      });
      setDigits(nextDigits);
      const nextFocusIndex = Math.min(index + pastedDigits.length, 5);
      if (inputRefs.current[nextFocusIndex]) {
        inputRefs.current[nextFocusIndex].focus();
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0 && inputRefs.current[index - 1]) {
        inputRefs.current[index - 1].focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0 && inputRefs.current[index - 1]) {
      inputRefs.current[index - 1].focus();
    } else if (e.key === "ArrowRight" && index < 5 && inputRefs.current[index + 1]) {
      inputRefs.current[index + 1].focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;

    const nextDigits = ["", "", "", "", "", ""];
    pastedData.split("").forEach((char, i) => {
      nextDigits[i] = char;
    });
    setDigits(nextDigits);

    const focusIdx = Math.min(pastedData.length, 5);
    if (inputRefs.current[focusIdx]) {
      inputRefs.current[focusIdx].focus();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (otpString.length === 6) {
      onVerify(otpString);
    }
  };

  return (
    <div className="fade-in">
      <div className="auth-header">
        <h2>Verify Your Email</h2>
        <p>A 6-digit verification code has been sent to</p>
        <span className="otp-target-email">
          <MailIcon size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "6px" }} />
          {email}
        </span>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="otp-input-container" onPaste={handlePaste}>
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              maxLength="1"
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className={`otp-digit-box ${digit ? "filled" : ""}`}
              aria-label={`Digit ${index + 1}`}
              disabled={loading}
              autoComplete="one-time-code"
            />
          ))}
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={loading || otpString.length !== 6}
        >
          {loading ? (
            <>
              <Spinner size={18} />
              <span>Verifying code...</span>
            </>
          ) : (
            "Verify Email"
          )}
        </button>
      </form>

      <div className="otp-actions-wrapper">
        <button
          type="button"
          onClick={onResend}
          className="btn-resend-otp"
          disabled={loading}
        >
          <RefreshCwIcon size={14} />
          <span>Resend OTP</span>
        </button>
      </div>
    </div>
  );
}

export default OTPVerification;
