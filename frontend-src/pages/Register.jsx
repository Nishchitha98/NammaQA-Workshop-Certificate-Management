import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import RegistrationForm from "../components/RegistrationForm";
import { PortalNavbar, PortalFooter } from "../components/PortalChrome";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  MapPinIcon,
  SocialFacebookIcon,
  SocialInstagramIcon,
  SocialLinkedInIcon,
  SocialYouTubeIcon,
  Spinner,
  UsersIcon,
} from "../components/Icons";
import {
  formatDate,
  formatTime,
  WorkshopCountdown,
} from "../components/WorkshopCard";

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
    Icon: SocialInstagramIcon,
    platform: "instagram",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@NammaQA",
    Icon: SocialYouTubeIcon,
    platform: "youtube",
  },
  {
    name: "Threads",
    href: "https://www.threads.net/@nammaqa",
    platform: "threads",
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/company/nammaqa",
    Icon: SocialLinkedInIcon,
    platform: "linkedin",
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/nammaqa",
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
        {workshopSocialLinks.map(({ name, href, Icon, platform }) => (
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
              <span className="workshop-social-link-text">
                Follow NammaQA on {name}
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

function isAiMlWorkshop(workshop) {
  const name = String(workshop?.workshopName || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  return (
    (name.includes("artificial intelligence") &&
      name.includes("machine learning")) ||
    (/\bai\b/.test(name) && /\bml\b/.test(name))
  );
}

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { workshopId: routeWorkshopId } = useParams();
  const redirectedWorkshopId = location.state?.from?.match(
    /^\/(?:workshops|feedback)\/(\d+)/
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
  const [registeredMessage, setRegisteredMessage] = useState("");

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
      const aiMlWorkshop = workshopList.find(isAiMlWorkshop) || null;
      const initialRegistration = requestedWorkshopId
        ? requestedRegistration
        : aiMlWorkshop
          ? registeredWorkshops.find(
              (registration) =>
                Number(registration.workshopId) ===
                Number(aiMlWorkshop.workshopId)
            ) || null
          : registeredWorkshops[0] || null;

      if (!requestedWorkshopId && aiMlWorkshop) {
        setSelectedWorkshop(aiMlWorkshop);
        setSelectedRegistration(initialRegistration);
      } else if (initialRegistration) {
        setSelectedRegistration(initialRegistration);
        setSelectedWorkshop(
          initialRegistration.workshop || requestedWorkshop || null
        );
      } else if (requestedWorkshop) {
        setSelectedWorkshop(requestedWorkshop);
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

    try {
      const response = await api.get("/registrations/my");
      const studentRegistrations = response.data?.registrations || [];
      setRegistrations(studentRegistrations);

      if (!requestedWorkshopId) return;

      let workshop = workshops.find(
        (item) => Number(item.workshopId) === Number(requestedWorkshopId)
      );
      if (!workshop) {
        const workshopResponse = await api.get("/workshops");
        const latestWorkshops = workshopResponse.data?.workshops || [];
        setWorkshops(latestWorkshops);
        workshop = latestWorkshops.find(
          (item) => Number(item.workshopId) === Number(requestedWorkshopId)
        );
      }
      if (workshop) setSelectedWorkshop(workshop);

      let registration = studentRegistrations.find(
        (item) =>
          item.status === "REGISTERED" &&
          Number(item.workshopId) === Number(requestedWorkshopId)
      );

      if (!registration && workshop?.status === "SCHEDULED") {
        const registrationResponse = await api.post(
          `/workshops/${requestedWorkshopId}/register`
        );
        registration = registrationResponse.data?.registration;
        if (!registration) {
          throw new Error("REGISTRATION_RESPONSE_MISSING");
        }
        setRegisteredMessage(
          registrationResponse.data?.message ||
            "Successfully registered for this workshop."
        );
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
    setRegisteredMessage("");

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
      setRegisteredMessage(
        response.data?.message || "Successfully registered for this workshop."
      );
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

  const selectedIsRegistered =
    selectedRegistration?.status === "REGISTERED";
  const selectedIsAiMlWorkshop = isAiMlWorkshop(selectedWorkshop);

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
              Transform your skills into a{" "}
              <span className="headline-underline">
                career you&apos;ll be proud of
              </span>
            </h1>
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
                  <RegistrationForm
                    redirectTo="/"
                    onComplete={handleAccountRegistration}
                  />
                </div>

                <section
                  className="register-card-face register-card-back auth-card"
                  aria-labelledby="student-workshop-title"
                  aria-hidden={!cardFlipped}
                >
                  <div className="auth-header">
                    <h2 id="student-workshop-title">
                      {selectedWorkshop
                        ? selectedWorkshop.workshopName
                        : "Choose a workshop"}
                    </h2>
                    {selectedIsAiMlWorkshop ? null : (
                      <p>
                        {selectedWorkshop
                          ? selectedIsRegistered
                            ? "You are registered. Keep this page for workshop updates."
                            : "Review the workshop details and register to join."
                          : "AI and machine learning workshop details."}
                      </p>
                    )}
                  </div>

                  {registrationError && !selectedIsAiMlWorkshop && (
                    <div className="alert-box error" role="alert">
                      <AlertCircleIcon size={18} />
                      <span>{registrationError}</span>
                    </div>
                  )}

                  {workshopError ? (
                    <div className="alert-box error" role="alert">
                      <AlertCircleIcon size={18} />
                      <span>{workshopError}</span>
                    </div>
                  ) : selectedWorkshop ? (
                    <>
                      <div className="registered-workshop-meta">
                        <p>
                          <CalendarIcon size={16} />
                          <span>
                            {formatDate(selectedWorkshop.workshopDate)} ·{" "}
                            {formatTime(selectedWorkshop.startTime)}
                            {selectedWorkshop.endTime &&
                              ` – ${formatTime(selectedWorkshop.endTime)}`}
                          </span>
                        </p>
                        {(selectedWorkshop.venue || !selectedIsAiMlWorkshop) && (
                          <p>
                            <MapPinIcon size={16} />
                            <span>
                              {selectedWorkshop.venue || "Venue to be announced"}
                            </span>
                          </p>
                        )}
                        {selectedWorkshop.status && !selectedIsAiMlWorkshop && (
                          <p>
                            <span>Status: {selectedWorkshop.status}</span>
                          </p>
                        )}
                        {!selectedIsAiMlWorkshop && (
                          <p>
                            <UsersIcon size={16} />
                            <span>
                              {selectedWorkshop.organizer || "NammaQA"}
                            </span>
                          </p>
                        )}
                      </div>

                      {selectedWorkshop.description && (
                        <p className="registered-workshop-description">
                          {selectedWorkshop.description}
                        </p>
                      )}

                      {selectedIsAiMlWorkshop && (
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

                      {selectedIsAiMlWorkshop && (
                        <WorkshopNotifySection />
                      )}
                      {selectedIsAiMlWorkshop && <WorkshopSocialSection />}

                      {!selectedIsAiMlWorkshop && (
                        <>
                          {selectedIsRegistered ? (
                            <div className="registered-workshop-status">
                              <CheckCircleIcon size={18} />
                              <span>
                                {registeredMessage || "Successfully registered."}
                              </span>
                            </div>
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
                                to={`/feedback/${selectedWorkshop.workshopId}#feedback`}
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
                              setRegisteredMessage("");
                              setRegistrationError("");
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
                      ) : !workshops.some(isAiMlWorkshop) ? (
                        <p>The AI and machine learning workshop is not currently available.</p>
                      ) : (
                        workshops.filter(isAiMlWorkshop).map((workshop) => {
                          return (
                            <article
                              className="register-workshop-option"
                              key={workshop.workshopId}
                            >
                              <h3>{workshop.workshopName}</h3>
                              <p>
                                {formatDate(workshop.workshopDate)} ·{" "}
                                {formatTime(workshop.startTime)}
                                {workshop.endTime &&
                                  ` – ${formatTime(workshop.endTime)}`}
                              </p>
                              {workshop.venue && <p>{workshop.venue}</p>}
                              {workshop.description && (
                                <p className="registered-workshop-description">
                                  {workshop.description}
                                </p>
                              )}
                              <p className="registered-workshop-organizer">
                                Organized by {workshop.organizer || "NammaQA"}
                              </p>
                              <WorkshopCountdown workshop={workshop} />
                              <WorkshopNotifySection />
                              <WorkshopSocialSection />
                            </article>
                          );
                        })
                      )}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}

export default Register;
