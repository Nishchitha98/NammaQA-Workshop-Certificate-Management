import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import RegistrationForm from "../components/RegistrationForm";
import { PortalNavbar, PortalFooter } from "../components/PortalChrome";
import { TestimonialsSection } from "../components/TestimonialsSection";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  LockIcon,
  MailIcon,
  SocialFacebookIcon,
  SocialInstagramIcon,
  SocialLinkedInIcon,
  SocialYouTubeIcon,
  Spinner,
  UsersIcon,
} from "../components/Icons";
import { WorkshopCountdown } from "../components/WorkshopCard";

function formatWorkshopDate(value) {
  if (!value) return "Date not available";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not available";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatWorkshopTime(value) {
  if (!value) return "Time not specified";

  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return "Time not specified";

  return time.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

function WorkshopNotifySection() {
  return (
    <section className="workshop-notify-section">
      <h3>Want to get notified?</h3>
      <p>
        Workshop seats go fast. Join our WhatsApp channel to hear the moment a
        new one drops.
      </p>
      <div className="workshop-notify-actions">
        <a
          className="workshop-notify-primary"
          href="https://www.whatsapp.com/channel/0029VaBY9Vl6GcGDnAzEQY1N"
          target="_blank"
          rel="noopener noreferrer"
        >
          Join WhatsApp Channel
          <ArrowRightIcon size={16} />
        </a>
        <a
          className="workshop-notify-secondary"
          href="https://www.nammaqa.com/meetups"
          target="_blank"
          rel="noopener noreferrer"
        >
          See Meetups Too
        </a>
      </div>
    </section>
  );
}

const workshopSocialLinks = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/nammaqa",
    username: "@nammaqa",
    Icon: SocialInstagramIcon,
    platform: "instagram",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@NammaQA",
    username: "@NammaQA",
    Icon: SocialYouTubeIcon,
    platform: "youtube",
  },
  {
    name: "Threads",
    href: "https://www.threads.net/@nammaqa",
    username: "@nammaqa",
    platform: "threads",
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/company/nammaqa",
    username: "nammaqa",
    Icon: SocialLinkedInIcon,
    platform: "linkedin",
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/nammaqa",
    username: "nammaqa",
    Icon: SocialFacebookIcon,
    platform: "facebook",
  },
];

function WorkshopSocialSection() {
  return (
    <section className="workshop-social-panel">
      <h3>Follow us for recent posts</h3>
      <p>Stay connected with NammaQA across our social channels.</p>
      <div className="workshop-social-list">
        {workshopSocialLinks.map(
          ({ name, href, username, Icon, platform }) => (
            <a
              className="workshop-social-row"
              href={href}
              key={name}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className={`workshop-social-icon ${platform}`}>
                {Icon ? <Icon size={24} /> : <span aria-hidden="true">@</span>}
              </span>
              <span className="workshop-social-copy">
                <span className="workshop-social-name">{name}</span>
                <span className="workshop-social-link-text">{username}</span>
              </span>
            </a>
          )
        )}
      </div>
    </section>
  );
}

function WorkshopInfoRows({ workshop }) {
  return (
    <div className="workshop-info-rows">
      <div className="workshop-info-item">
        <span className="workshop-info-label">When</span>
        <span className="workshop-info-value">
          {formatWorkshopDate(workshop.workshopDate)} ·{" "}
          {formatWorkshopTime(workshop.startTime)}
          {workshop.endTime && ` – ${formatWorkshopTime(workshop.endTime)}`}
        </span>
      </div>
      <div className="workshop-info-item">
        <span className="workshop-info-label">Where</span>
        <span className="workshop-info-value">
          {workshop.venue || "Venue to be announced"}
        </span>
      </div>
      <div className="workshop-info-item">
        <span className="workshop-info-label">Mode</span>
        <span className="workshop-info-value">{workshop.mode || "Offline"}</span>
      </div>
    </div>
  );
}

const studentTestimonials = [
  {
    author: { name: "Siddharth", handle: "Student · 5-star testimonial" },
    text: "Over the past six months, I have had the wonderful opportunity to be a part of NammaQA, where I gained strong foundational knowledge in Java under the guidance of Nagashree Ma’am…",
    href: "https://www.nammaqa.com/success-stories",
  },
  {
    author: { name: "Shubhashree Bhat", handle: "Student · 5-star testimonial" },
    text: "For the past 3 months, I have been part of NammaQA, where I gained valuable knowledge in Java under the guidance of Nagashree ma’am…",
    href: "https://www.nammaqa.com/success-stories",
  },
  {
    author: { name: "Sanjana Shet", handle: "Student · 5-star testimonial" },
    text: "I joined NammaQA during my 7th sem and it has been a really good learning experience for me…",
    href: "https://www.nammaqa.com/success-stories",
  },
];

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { workshopId: routeWorkshopId } = useParams();
  const feedbackReturnPath =
    typeof location.state?.from === "string" &&
    /^\/feedbacks?\/\d+(?:[?#].*)?$/.test(location.state.from)
      ? location.state.from
      : null;
  const redirectedWorkshopId = location.state?.from?.match(
    /^\/(?:workshops|feedbacks?)\/(\d+)/
  )?.[1];
  const requestedWorkshopId = routeWorkshopId || redirectedWorkshopId || null;

  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [loadingWorkshops, setLoadingWorkshops] = useState(true);
  const [registeringWorkshop, setRegisteringWorkshop] = useState(false);
  const [workshops, setWorkshops] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [selectedWorkshop, setSelectedWorkshop] = useState(null);
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [workshopError, setWorkshopError] = useState("");
  const [registrationError, setRegistrationError] = useState("");
  const [registrationEmailError, setRegistrationEmailError] = useState("");
  const [studentLoginEmail, setStudentLoginEmail] = useState("");
  const [studentLoginPassword, setStudentLoginPassword] = useState("");
  const [studentLoginError, setStudentLoginError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let active = true;

    const initialize = async () => {
      let hasSession = false;
      const token = localStorage.getItem("token");

      if (token) {
        try {
          const response = await api.get("/auth/profile");
          const role = response.data?.user?.role;
          if (role === "ADMIN") {
            navigate("/admin/dashboard", { replace: true });
            return;
          }
          hasSession = role === "STUDENT";
        } catch {
          localStorage.removeItem("token");
        }
      } else if (active) {
        setCheckingSession(false);
      }

      if (active) setAuthenticated(hasSession);

      let workshopList = [];
      try {
        const response = await api.get("/workshops");
        workshopList = response.data?.workshops || [];
        if (active) {
          setWorkshops(workshopList);
          setWorkshopError("");
        }
      } catch (error) {
        if (active) {
          setWorkshopError(
            error.response?.data?.message ||
              "Unable to load workshops. Please try again."
          );
        }
      } finally {
        if (active) setLoadingWorkshops(false);
      }

      let studentRegistrations = [];
      if (hasSession) {
        try {
          const response = await api.get("/registrations/my");
          studentRegistrations = response.data?.registrations || [];
        } catch (error) {
          if (error.response?.status === 401) {
            localStorage.removeItem("token");
            hasSession = false;
            if (active) setAuthenticated(false);
          } else if (active) {
            setRegistrationError(
              error.response?.data?.message ||
                "Unable to load your registrations."
            );
          }
        }
      }

      if (!active) return;

      setRegistrations(studentRegistrations);
      const registeredWorkshops = studentRegistrations.filter(
        (registration) => registration.status === "REGISTERED"
      );
      const requestedRegistration = requestedWorkshopId
        ? registeredWorkshops.find(
            (registration) =>
              Number(registration.workshopId) === Number(requestedWorkshopId)
          )
        : null;
      const requestedWorkshop = requestedWorkshopId
        ? workshopList.find(
            (workshop) =>
              Number(workshop.workshopId) === Number(requestedWorkshopId)
          )
        : null;
      const initialRegistration = requestedWorkshopId
        ? requestedRegistration
        : null;

      if (initialRegistration) {
        setSelectedRegistration(initialRegistration);
        setSelectedWorkshop(
          initialRegistration.workshop || requestedWorkshop || null
        );
      } else if (requestedWorkshop) {
        setSelectedWorkshop(requestedWorkshop);
        setSelectedRegistration(null);
      } else {
        setSelectedWorkshop(null);
        setSelectedRegistration(null);
      }

      setCardFlipped(hasSession);
      setCheckingSession(false);
    };

    initialize().catch((error) => {
      console.error("Student portal initialization error:", error);
      if (active) {
        setWorkshopError("Unable to initialize the student portal. Please refresh and try again.");
        setCheckingSession(false);
      }
    });

    return () => {
      active = false;
    };
  }, [navigate, requestedWorkshopId]);

  const handleRegistrationComplete = async () => {
    setAuthenticated(true);
    setCardFlipped(true);
    setRegistrationError("");
    setRegistrationEmailError("");

    try {
      const response = await api.get("/registrations/my");
      const studentRegistrations = response.data?.registrations || [];
      setRegistrations(studentRegistrations);

      let registrationWorkshopId = requestedWorkshopId;
      if (!registrationWorkshopId) {
        const scheduledWorkshops = workshops.filter(
          (item) => item.status === "SCHEDULED"
        );
        if (scheduledWorkshops.length !== 1) {
          setRegistrationError(
            scheduledWorkshops.length === 0
              ? "No scheduled workshop is currently available for registration."
              : "Open the selected workshop's registration page to register."
          );
          return;
        }
        registrationWorkshopId = String(scheduledWorkshops[0].workshopId);
      }

      let workshop = workshops.find(
        (item) => Number(item.workshopId) === Number(registrationWorkshopId)
      );
      if (!workshop) {
        const workshopResponse = await api.get("/workshops");
        const latestWorkshops = workshopResponse.data?.workshops || [];
        setWorkshops(latestWorkshops);
        workshop = latestWorkshops.find(
          (item) => Number(item.workshopId) === Number(registrationWorkshopId)
        );
      }
      if (workshop) setSelectedWorkshop(workshop);

      let registration = studentRegistrations.find(
        (item) =>
          item.status === "REGISTERED" &&
          Number(item.workshopId) === Number(registrationWorkshopId)
      );

      if (!registration && workshop?.status === "SCHEDULED") {
        const registrationResponse = await api.post(
          `/workshops/${registrationWorkshopId}/register`
        );
        registration = registrationResponse.data?.registration;
        if (!registration) {
          throw new Error("REGISTRATION_RESPONSE_MISSING");
        }
        if (registrationResponse.data?.confirmationEmailSent === false) {
          setRegistrationEmailError(
            registrationResponse.data.message ||
              "Registration is complete, but the confirmation email could not be sent."
          );
        }
      } else if (!registration) {
        setRegistrationError(
          workshop
            ? "This workshop is no longer accepting registrations."
            : "The selected workshop could not be found."
        );
      }

      if (registration) {
        setSelectedRegistration(registration);
        setSelectedWorkshop(registration.workshop || workshop);
        setRegistrations((previous) => [
          registration,
          ...previous.filter(
            (item) => item.workshopId !== registration.workshopId
          ),
        ]);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        setAuthenticated(false);
        setCardFlipped(false);
        setRegistrationError("Your session could not be established. Please register again.");
      } else {
        setRegistrationError(
          error.response?.data?.message ||
            "Your account was created, but workshop registration could not be completed."
        );
      }
    }
  };

  const handleWorkshopRegistration = async (workshop) => {
    if (!workshop || registeringWorkshop) return;

    setRegistrationError("");
    setRegistrationEmailError("");

    if (!authenticated) {
      setRegistrationError("Complete your student registration before enrolling.");
      return;
    }

    try {
      setRegisteringWorkshop(true);
      const response = await api.post(
        `/workshops/${workshop.workshopId}/register`
      );
      const registration = response.data?.registration;
      if (!registration) {
        throw new Error("REGISTRATION_RESPONSE_MISSING");
      }

      const registeredWorkshop = registration.workshop || workshop;
      setSelectedWorkshop(registeredWorkshop);
      setSelectedRegistration(registration);
      setRegistrations((previous) => [
        registration,
        ...previous.filter(
          (item) => item.workshopId !== registration.workshopId
        ),
      ]);
      setCardFlipped(true);
      if (response.data?.confirmationEmailSent === false) {
        setRegistrationEmailError(
          response.data.message ||
            "Registration is complete, but the confirmation email could not be sent."
        );
      }
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        setAuthenticated(false);
        setCardFlipped(false);
        setRegistrationError("Your session expired. Please register again.");
      } else {
        setRegistrationError(
          error.response?.data?.message ||
            "Unable to register for this workshop. Please try again."
        );
      }
    } finally {
      setRegisteringWorkshop(false);
    }
  };

  const handleAccountRegistration = async () => {
    await handleRegistrationComplete();
  };

  const handleStudentLogin = async (event) => {
    event.preventDefault();
    setStudentLoginError("");
    setSigningIn(true);

    try {
      const response = await api.post("/auth/login", {
        email: studentLoginEmail.trim(),
        password: studentLoginPassword,
      });
      const token = response.data?.token;

      if (response.data?.user?.role !== "STUDENT" || !token) {
        throw new Error("Please sign in with your student account.");
      }

      localStorage.setItem("token", token);
      navigate(feedbackReturnPath, { replace: true });
    } catch (error) {
      setStudentLoginError(
        error.response?.data?.message ||
          error.message ||
          "Unable to sign in. Please check your credentials and try again."
      );
    } finally {
      setSigningIn(false);
    }
  };

  const selectedIsRegistered =
    selectedRegistration?.status === "REGISTERED";
  const selectedIsScheduledWorkshop =
    selectedWorkshop?.status === "SCHEDULED";
  const scheduledWorkshops = workshops.filter(
    (workshop) => workshop.status === "SCHEDULED"
  );

  if (checkingSession) {
    return (
      <div className="portal-shell">
        <PortalNavbar />
        <main className="register-split-wrapper register-loading">
          <p role="status">Checking your session...</p>
        </main>
        <PortalFooter />
      </div>
    );
  }

  return (
    <div className="portal-shell">
      <PortalNavbar />

      <main className="register-split-wrapper">
        <div className="register-split-container">
          <div className="register-pitch">
           <h1 className="pitch-headline">
  <span>
    Transform Your Skills Into a
    <span className="pitch-headline-highlight"> Career </span>
    <span className="pitch-headline-highlight">
      You&apos;ll Be Proud Of
    </span>
  </span>
</h1>
<br></br>
            <p className="pitch-subtitle">
              Learn in-demand tech skills through hands-on workshops, live
              sessions, and mentorship designed to make you industry-ready from
              day one.
            </p>

            <section
              className="register-workshop-overview"
              aria-labelledby="register-workshop-title"
            >
              <span className="register-workshop-eyebrow">
                Hands-on learning · NammaQA
              </span>
              <h2 id="register-workshop-title">Workshops</h2>
              <p className="register-workshop-description">
                Hands-on learning sessions led by active industry professionals.
                Small batches, real-world tools, practical exercises, and
                interactive guidance — focused on learning by doing, not just
                theory.
              </p>
              <div
                className="register-workshop-stats"
                aria-label="Workshop impact"
              >
                <div>
                  <p className="register-workshop-stat-value">8</p>
                  <p className="register-workshop-stat-label">
                    Workshops Conducted
                  </p>
                </div>
                <div>
                  <p className="register-workshop-stat-value">2351</p>
                  <p className="register-workshop-stat-label">Participants</p>
                </div>
                <div>
                  <p className="register-workshop-stat-value">100%</p>
                  <p className="register-workshop-stat-label">
                    Community Driven
                  </p>
                </div>
              </div>
            </section>

            <div className="pitch-highlights">
              <div className="pitch-highlight-item accent-gold">
                <h3>Hands-on workshops</h3>
                <p>Practical sessions led by mentors and faculty.</p>
              </div>
              <div className="pitch-highlight-item accent-crimson">
                <h3>Verified certificates</h3>
                <p>Approved certificates are available after feedback.</p>
              </div>
              <div className="pitch-highlight-item accent-navy">
                <h3>One-time registration</h3>
                <p>Verify your email once to join workshops.</p>
              </div>
            </div>
          </div>

          <div className="register-card-col">
            <div
              className={`register-card-flip ${cardFlipped ? "is-flipped" : ""}`}
            >
              <div className="register-card-flip-inner">
                <div
                  className="register-card-face register-card-front auth-card"
                  aria-hidden={cardFlipped}
                >
                  {feedbackReturnPath ? (
                    <form
                      onSubmit={handleStudentLogin}
                      className="fade-in"
                    >
                      <div className="auth-header">
                        <h2>Sign in to give feedback</h2>
                        <p>
                          Sign in to submit your workshop feedback and access
                          your certificate.
                        </p>
                      </div>

                      <div className="form-group">
                        <label
                          htmlFor="feedback-login-email"
                          className="form-label"
                        >
                          Email Address
                        </label>
                        <div className="input-wrapper">
                          <span className="input-icon-left">
                            <MailIcon size={18} />
                          </span>
                          <input
                            id="feedback-login-email"
                            type="email"
                            value={studentLoginEmail}
                            onChange={(event) =>
                              setStudentLoginEmail(event.target.value)
                            }
                            placeholder="student@college.edu"
                            className="form-input"
                            autoComplete="email"
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label
                          htmlFor="feedback-login-password"
                          className="form-label"
                        >
                          Password
                        </label>
                        <div className="input-wrapper">
                          <span className="input-icon-left">
                            <LockIcon size={18} />
                          </span>
                          <input
                            id="feedback-login-password"
                            type="password"
                            value={studentLoginPassword}
                            onChange={(event) =>
                              setStudentLoginPassword(event.target.value)
                            }
                            placeholder="Enter your password"
                            className="form-input"
                            autoComplete="current-password"
                            required
                          />
                        </div>
                      </div>

                      {studentLoginError && (
                        <div className="alert-box error" role="alert">
                          <AlertCircleIcon size={18} />
                          <span>{studentLoginError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="btn-primary"
                        disabled={signingIn}
                      >
                        {signingIn ? (
                          <>
                            <Spinner size={18} />
                            <span>Signing in...</span>
                          </>
                        ) : (
                          <>
                            <span>Sign in and continue</span>
                            <ArrowRightIcon size={16} />
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <RegistrationForm
                      redirectTo="/"
                      onComplete={handleAccountRegistration}
                    />
                  )}
                </div>

                <section
                  className="register-card-face register-card-back auth-card"
                  aria-labelledby="student-workshop-title"
                  aria-hidden={!cardFlipped}
                >
                  <h2
                    id="student-workshop-title"
                    className="register-selected-workshop-title"
                  >
                    {selectedWorkshop?.workshopName ||
                      scheduledWorkshops[0]?.workshopName ||
                      ""}
                  </h2>

                  {selectedWorkshop && !selectedIsScheduledWorkshop && (
                    <div className="auth-header">
                      <p>
                        {selectedIsRegistered
                          ? "You are registered. Keep this page for workshop updates."
                          : "Review the workshop details and register to join."}
                      </p>
                    </div>
                  )}

                  {registrationError && !selectedIsScheduledWorkshop && (
                    <div className="alert-box error" role="alert">
                      <AlertCircleIcon size={18} />
                      <span>{registrationError}</span>
                    </div>
                  )}
                  {registrationEmailError && (
                    <div className="alert-box error" role="alert">
                      <AlertCircleIcon size={18} />
                      <span>{registrationEmailError}</span>
                    </div>
                  )}

                  {workshopError ? (
                    <div className="alert-box error" role="alert">
                      <AlertCircleIcon size={18} />
                      <span>{workshopError}</span>
                    </div>
                  ) : selectedWorkshop ? (
                    <>
                      <WorkshopInfoRows workshop={selectedWorkshop} />

                      {!selectedIsScheduledWorkshop && (
                        <div className="registered-workshop-meta">
                          {selectedWorkshop.status && (
                            <p>
                              <span>Status: {selectedWorkshop.status}</span>
                            </p>
                          )}
                          <p>
                            <UsersIcon size={16} />
                            <span>
                              {selectedWorkshop.organizer || "NammaQA"}
                            </span>
                          </p>
                        </div>
                      )}

                      {selectedWorkshop.description && (
                        <p className="registered-workshop-description">
                          {selectedWorkshop.description}
                        </p>
                      )}

                      {selectedIsScheduledWorkshop && (
                        <p className="registered-workshop-organizer">
                          Organized by {selectedWorkshop.organizer || "NammaQA"}
                        </p>
                      )}

                      {selectedWorkshop.status === "COMPLETED" ? (
                        <p className="registered-workshop-status">
                          Workshop completed.
                        </p>
                      ) : (
                        <WorkshopCountdown workshop={selectedWorkshop} />
                      )}

                      {selectedIsScheduledWorkshop && (
                        <WorkshopNotifySection />
                      )}
                      {selectedIsScheduledWorkshop && (
                        <WorkshopSocialSection />
                      )}

                      {!selectedIsScheduledWorkshop && (
                        <>
                          {selectedIsRegistered ? (
                            null
                          ) : selectedWorkshop.status === "SCHEDULED" ? (
                            <button
                              type="button"
                              className="btn-register-details"
                              onClick={() =>
                                handleWorkshopRegistration(selectedWorkshop)
                              }
                              disabled={registeringWorkshop}
                            >
                              {registeringWorkshop ? (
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
                          ) : (
                            <p className="registered-workshop-status">
                              Registration is closed for this workshop.
                            </p>
                          )}

                          {selectedIsRegistered &&
                            selectedWorkshop.status === "COMPLETED" && (
                              <Link
                                className="btn-register-details"
                                to={`/feedbacks/${selectedWorkshop.workshopId}#feedback`}
                              >
                                Feedback and certificate
                                <ArrowRightIcon size={16} />
                              </Link>
                            )}

                          <button
                            type="button"
                            className="register-workshop-back-btn"
                            onClick={() => {
                              setSelectedWorkshop(null);
                              setSelectedRegistration(null);
                              setRegistrationError("");
                              setRegistrationEmailError("");
                            }}
                          >
                            Browse workshops
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <div className="register-workshop-picker">
                      {loadingWorkshops ? (
                        <p role="status">Loading workshops...</p>
                      ) : scheduledWorkshops.length === 0 ? (
                        <p>No scheduled workshops are currently available.</p>
                      ) : (
                        <>
                          {scheduledWorkshops.map((workshop, index) => (
                            <article
                              className="register-workshop-option"
                              key={workshop.workshopId}
                            >
                              {index > 0 && <h3>{workshop.workshopName}</h3>}
                              <WorkshopInfoRows workshop={workshop} />
                              {workshop.description && (
                                <p className="registered-workshop-description">
                                  {workshop.description}
                                </p>
                              )}
                              <p className="registered-workshop-organizer">
                                Organized by {workshop.organizer || "NammaQA"}
                              </p>
                              <WorkshopCountdown workshop={workshop} />
                            </article>
                          ))}
                          <WorkshopNotifySection />
                          <WorkshopSocialSection />
                        </>
                      )}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        </div>
      </main>

      <TestimonialsSection
        title="Google Reviews"
        description="Hear directly from students who turned learning into achievements, challenges into growth, and ambition into success."
        testimonials={studentTestimonials}
      />

      <PortalFooter />
    </div>
  );
}

export default Register;
