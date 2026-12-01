import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import RegistrationForm from "../components/RegistrationForm";
import { PortalNavbar, PortalFooter } from "../components/PortalChrome";

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/workshops";
  const [checkingSession, setCheckingSession] = useState(() =>
    Boolean(localStorage.getItem("token"))
  );

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    let active = true;
    api
      .get("/auth/profile")
      .then((res) => {
        if (!active) return;
        const role = res.data?.user?.role;
        if (role === "ADMIN") {
          navigate("/admin/dashboard", { replace: true });
        } else {
          navigate(redirectTo, { replace: true });
        }
      })
      .catch(() => {
        if (active) {
          localStorage.removeItem("token");
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  if (checkingSession) {
    return (
      <div className="portal-shell">
        <PortalNavbar />
        <main className="register-split-wrapper" style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
          <p style={{ color: "var(--navy-primary)", fontWeight: 700 }}>
            Checking your session...
          </p>
        </main>
        <PortalFooter />
      </div>
    );
  }

  return (
    <div className="portal-shell">
      <PortalNavbar />

      {/* Main Split Hero + Registration Card */}
      <main className="register-split-wrapper">
        <div className="register-split-container">
          {/* Left Column: Editorial Pitch */}
          <div className="register-pitch">
            <h1 className="pitch-headline">
              Transform your skills into a{" "}
              <span className="headline-underline">career you&apos;ll be proud of</span>
            </h1>
            <p className="pitch-subtitle">
              Learn in-demand tech skills through hands-on workshops, live sessions,
              and mentorship designed to make you industry-ready from day one.
            </p>

            <section className="register-workshop-overview" aria-labelledby="register-workshop-title">
              <span className="register-workshop-eyebrow">
                Hands-on learning · NammaQA
              </span>
              <h2 id="register-workshop-title">Workshops</h2>
              <p className="register-workshop-description">
                Hands-on learning sessions led by active industry professionals.
                Small batches, real-world tools, practical exercises, and interactive
                guidance — focused on learning by doing, not just theory.
              </p>
              <div className="register-workshop-stats" aria-label="Workshop community stats">
                <div>
                  <p className="register-workshop-stat-value">8</p>
                  <p className="register-workshop-stat-label">Workshops Conducted</p>
                </div>
                <div>
                  <p className="register-workshop-stat-value">2351</p>
                  <p className="register-workshop-stat-label">Participants</p>
                </div>
                <div>
                  <p className="register-workshop-stat-value">100%</p>
                  <p className="register-workshop-stat-label">Community Driven</p>
                </div>
              </div>
            </section>

            <div className="pitch-highlights">
              <div className="pitch-highlight-item accent-gold">
                <h3>Hands-on workshops</h3>
                <p>Practical sessions and live training led by mentors and faculty.</p>
              </div>

              <div className="pitch-highlight-item accent-crimson">
                <h3>Verified certificates</h3>
                <p>Download official digital certificates as soon as they are released.</p>
              </div>

              <div className="pitch-highlight-item accent-navy">
                <h3>One-time registration</h3>
                <p>Verify your college email once to enroll in any upcoming workshop.</p>
              </div>
            </div>
          </div>

          {/* Right Column: Registration Card */}
          <div className="register-card-col">
            <div className="auth-card">
              <RegistrationForm redirectTo={redirectTo} />
            </div>
          </div>
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}

export default Register;
