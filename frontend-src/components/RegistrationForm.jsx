import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
  UserIcon,
  MailIcon,
  PhoneIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  Spinner,
  RefreshCwIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  BuildingIcon,
  BookOpenIcon,
  LayersIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
} from "./Icons";

function RegistrationForm({ redirectTo = "/workshops" }) {
  const [formData, setFormData] = useState(() => ({
    fullName: "",
    email: "",
    phone: "",
    collegeName: "",
    department: "",
    currentSemester: "",
    password: "",
    confirmPassword: "",
  }));

  const [showPassword, setShowPassword] = useState(false);
  const [isLogin, setIsLogin] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Inline OTP states
  const [otpSent, setOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [formError, setFormError] = useState("");

  const inputRefs = useRef([]);
  const navigate = useNavigate();

  // Focus first OTP digit when OTP is sent
  useEffect(() => {
    if (otpSent && !isVerified && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [otpSent, isVerified]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // If user changes email after sending OTP, reset OTP state so they must re-verify the new email
    if (name === "email") {
      setOtpSent(false);
      setIsVerified(false);
      setVerifiedToken(null);
      setDigits(["", "", "", "", "", ""]);
      setOtpError("");
      setOtpMessage("");
    }
  };

  const handleDigitChange = (index, value) => {
    const cleanValue = value.replace(/\D/g, "");

    if (cleanValue.length <= 1) {
      const nextDigits = [...digits];
      nextDigits[index] = cleanValue;
      setDigits(nextDigits);

      if (cleanValue && index < 5 && inputRefs.current[index + 1]) {
        inputRefs.current[index + 1].focus();
      }
    } else {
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

  const otpString = digits.join("");

  // Handler: Send OTP
  const handleSendOtp = async () => {
    const trimmedEmail = formData.email.trim();
    if (!formData.fullName.trim()) {
      setOtpError("Please enter your full name first.");
      return;
    }
    if (!trimmedEmail) {
      setOtpError("Please enter your email address first.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setOtpError("Please enter a valid email address.");
      return;
    }

    try {
      setSendingOtp(true);
      setOtpError("");
      setOtpMessage("");
      setFormError("");

      const payload = {
        fullName: formData.fullName.trim(),
        email: trimmedEmail,
      };

      try {
        await api.post("/auth/register", payload);
        setOtpSent(true);
        setOtpMessage("OTP sent to your email.");
      } catch (regErr) {
        const message = regErr.response?.data?.message || "";

        if (
          regErr.response?.status === 409 &&
          /not verified|EMAIL_NOT_VERIFIED/i.test(message)
        ) {
          const resendResponse = await api.post("/auth/resend-otp", { email: trimmedEmail });
          setOtpSent(true);
          setOtpMessage(resendResponse.data?.message || "Verification code sent to your email!");
          return;
        }

        if (
          regErr.response?.status === 409 &&
          /already exists|ACCOUNT_EXISTS/i.test(message)
        ) {
          setIsLogin(true);
          setOtpError("");
          setFormError("This email is already registered. Sign in to continue.");
          return;
        }

        setOtpError(message || "Unable to send OTP. Please check your details.");
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || "Failed to send OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  // Handler: Verify OTP
  const handleVerifyOtp = async () => {
    if (otpString.length !== 6) {
      setOtpError("Please enter the complete 6-digit OTP.");
      return;
    }

    try {
      setVerifyingOtp(true);
      setOtpError("");
      setOtpMessage("");

      const response = await api.post("/auth/verify-otp", {
        email: formData.email.trim(),
        otp: otpString,
      });

      if (!response.data.token) {
        setOtpError("Email verified, but authentication token was not returned.");
        return;
      }

      setIsVerified(true);
      setVerifiedToken(response.data.token);
      setOtpMessage("Email verified! Please complete the remaining details below.");
    } catch (err) {
      setOtpError(
        err.response?.data?.message || "Invalid or expired OTP. Please try again."
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Handler: Resend OTP
  const handleResendOtp = async () => {
    try {
      setResendingOtp(true);
      setOtpError("");
      setOtpMessage("");

      await api.post("/auth/resend-otp", {
        email: formData.email.trim(),
      });

      setOtpMessage("OTP sent to your email.");
      setDigits(["", "", "", "", "", ""]);
      if (inputRefs.current[0]) {
        inputRefs.current[0].focus();
      }
    } catch (err) {
      setOtpError(
        err.response?.data?.message || "Unable to resend OTP. Please try again."
      );
    } finally {
      setResendingOtp(false);
    }
  };

  // Complete registration after email verification.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!isVerified) {
      setFormError("Please verify your email with OTP before registering.");
      return;
    }

    if (
      !formData.fullName.trim() ||
      !formData.collegeName.trim() ||
      !formData.department.trim() ||
      !formData.currentSemester ||
      !formData.password
    ) {
      setFormError("Please fill in all required details.");
      return;
    }

    if (formData.password.length < 8) {
      setFormError("Password must contain at least 8 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    try {
      const response = await api.post("/auth/complete-registration", {
        token: verifiedToken,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || null,
        collegeName: formData.collegeName.trim(),
        department: formData.department.trim(),
        currentSemester: Number(formData.currentSemester),
        password: formData.password,
      });

      const token = response.data?.token;
      if (!token) {
        setFormError("Registration completed, but authentication failed.");
        return;
      }

      localStorage.setItem("token", token);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
        "Unable to complete registration. Please try again."
      );
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setFormError("");

    try {
      setLoginSubmitting(true);
      const response = await api.post("/auth/login", {
        email: formData.email.trim(),
        password: formData.password,
      });
      const token = response.data?.token;
      if (!token) {
        setFormError("Sign in succeeded, but authentication failed.");
        return;
      }

      localStorage.setItem("token", token);
      navigate(
        response.data?.user?.role === "ADMIN"
          ? "/admin/dashboard"
          : redirectTo,
        { replace: true }
      );
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to sign in. Please try again."
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  if (isLogin) {
    return (
      <form onSubmit={handleLogin} className="fade-in">
        <div className="auth-header">
          <h2>Welcome Back</h2>
          <p>Sign in to continue to your workshops.</p>
        </div>

        <div className="form-group">
          <label htmlFor="login-email" className="form-label">
            Email Address
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <MailIcon size={18} />
            </span>
            <input
              id="login-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="student@college.edu"
              className="form-input"
              required
              autoComplete="email"
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="login-password" className="form-label">
            Password
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <LockIcon size={18} />
            </span>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="form-input"
              required
              autoComplete="current-password"
            />
          </div>
        </div>

        {formError && (
          <div className="alert-box error" role="alert">
            <span className="alert-icon">
              <AlertCircleIcon size={18} />
            </span>
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={loginSubmitting}
        >
          {loginSubmitting ? (
            <>
              <Spinner size={18} />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>

        <p className="auth-mode-switch">
          New here?{" "}
          <button type="button" onClick={() => setIsLogin(false)}>
            Create an account
          </button>
        </p>
      </form>
    );
  }

  const isEmailEntered = formData.email.trim().length > 0;

  return (
    <form onSubmit={handleSubmit} className="fade-in">
      <div className="auth-header">
        <h2>Create Your Account</h2>
        <p>Register once to participate in workshops.</p>
      </div>

      {/* Full Name */}
      <div className="form-group">
        <label htmlFor="fullName" className="form-label">
          Full Name
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <UserIcon size={18} />
          </span>
          <input
            id="fullName"
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            placeholder="e.g. Alex Johnson"
            className="form-input"
            required
            autoComplete="name"
          />
        </div>
      </div>

      {/* Email Address */}
      <div className="form-group">
        <label htmlFor="email" className="form-label">
          Email Address
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <MailIcon size={18} />
          </span>
          <input
            id="email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="student@college.edu"
            className="form-input"
            required
            autoComplete="email"
          />
        </div>
      </div>

      {/* VERIFY OTP COLUMN: Appears only when user enters email ID */}
      {isEmailEntered && (
        <div className="verify-otp-column fade-in" aria-live="polite">
          <div className="verify-otp-column-header">
            <div className="verify-otp-column-title">
              <ShieldCheckIcon size={16} />
              <span>Email Verification</span>
            </div>
            {isVerified && (
              <span className="badge-verified">
                <CheckCircleIcon size={14} />
                Verified
              </span>
            )}
          </div>

          {!isVerified ? (
            <>
              {!otpSent ? (
                /* Step 1: Send OTP button */
                <div className="otp-send-step">
                  <p className="otp-hint-text">
                    Verify your email to continue. Click below to receive a 6-digit OTP.
                  </p>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="btn-send-otp"
                    disabled={sendingOtp}
                  >
                    {sendingOtp ? (
                      <>
                        <Spinner size={16} />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      "Send OTP"
                    )}
                  </button>
                </div>
              ) : (
                /* Step 2: After OTP is sent -> Enter OTP with two options: Verify OTP and Resend OTP */
                <div className="otp-input-step fade-in">
                  <p className="otp-hint-text">
                    Enter the 6-digit code sent to <strong>{formData.email}</strong>:
                  </p>

                  <div className="otp-input-container inline-otp-boxes" onPaste={handlePaste}>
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
                        disabled={verifyingOtp || resendingOtp}
                        autoComplete="one-time-code"
                      />
                    ))}
                  </div>

                  {/* Two options: Verify OTP & Resend OTP */}
                  <div className="otp-inline-actions">
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      className="btn-verify-otp"
                      disabled={verifyingOtp || otpString.length !== 6}
                    >
                      {verifyingOtp ? (
                        <>
                          <Spinner size={16} />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        "Verify OTP"
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResendOtp}
                      className="btn-resend-inline"
                      disabled={resendingOtp || verifyingOtp}
                    >
                      {resendingOtp ? (
                        <>
                          <Spinner size={14} />
                          <span>Resending...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCwIcon size={14} />
                          <span>Resend OTP</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline OTP Feedback */}
              {otpError && (
                <div className="alert-box error inline-alert" role="alert">
                  <span className="alert-icon">
                    <AlertCircleIcon size={16} />
                  </span>
                  <span>{otpError}</span>
                </div>
              )}

              {otpMessage && (
                <div className="alert-box success inline-alert" role="status">
                  <span className="alert-icon">
                    <CheckCircleIcon size={16} />
                  </span>
                  <span>{otpMessage}</span>
                </div>
              )}
            </>
          ) : (
            /* Verified state */
            <div className="otp-verified-state">
              <CheckCircleIcon size={20} className="icon-success" />
              <span>
                Email has been verified successfully.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Phone Number */}
      <div className="form-group">
        <label htmlFor="phone" className="form-label">
          Phone Number
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <PhoneIcon size={18} />
          </span>
          <input
            id="phone"
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="e.g. +91 98765 43210"
            className="form-input"
            autoComplete="tel"
          />
        </div>
      </div>

      {/* College Name */}
      <div className="form-group">
        <label htmlFor="collegeName" className="form-label">
          College Name
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <BuildingIcon size={18} />
          </span>
          <input
            id="collegeName"
            type="text"
            name="collegeName"
            value={formData.collegeName}
            onChange={handleChange}
            placeholder="Enter your college name"
            className="form-input"
            required
          />
        </div>
      </div>

      {/* Department & Current Semester */}
      <div className="form-row-2col">
        <div className="form-group">
          <label htmlFor="department" className="form-label">
            Department
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <BookOpenIcon size={18} />
            </span>
            <input
              id="department"
              type="text"
              name="department"
              value={formData.department}
              onChange={handleChange}
              placeholder="e.g. CSE / ECE"
              className="form-input"
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="currentSemester" className="form-label">
            Current Semester
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <LayersIcon size={18} />
            </span>
            <select
              id="currentSemester"
              name="currentSemester"
              value={formData.currentSemester}
              onChange={handleChange}
              className="form-input form-select"
              required
            >
              <option value="">Select semester</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Password */}
      <div className="form-group">
        <label htmlFor="password" className="form-label">
          Password
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <LockIcon size={18} />
          </span>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            name="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Create a strong password (min. 8 chars)"
            minLength="8"
            className="form-input"
            style={{ paddingRight: "44px" }}
            required
            autoComplete="new-password"
          />
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => setShowPassword(!showPassword)}
            title={showPassword ? "Hide password" : "Show password"}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
          </button>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="confirmPassword" className="form-label">
          Confirm Password
        </label>
        <div className="input-wrapper">
          <span className="input-icon-left">
            <LockIcon size={18} />
          </span>
          <input
            id="confirmPassword"
            type={showPassword ? "text" : "password"}
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter your password"
            minLength="8"
            className="form-input"
            required
            autoComplete="new-password"
          />
        </div>
      </div>

      {/* Global Form Error */}
      {formError && (
        <div className="alert-box error" role="alert">
          <span className="alert-icon">
            <AlertCircleIcon size={18} />
          </span>
          <span>{formError}</span>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        className="btn-primary"
        disabled={sendingOtp || verifyingOtp}
      >
        <span>Register</span>
        <ArrowRightIcon size={16} />
      </button>

      <p className="auth-mode-switch">
        Already registered?{" "}
        <button type="button" onClick={() => setIsLogin(true)}>
          Sign in
        </button>
      </p>
    </form>
  );
}

export default RegistrationForm;
