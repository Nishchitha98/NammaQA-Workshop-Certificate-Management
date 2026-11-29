import { Link, useLocation } from "react-router-dom";
import {
  NammaQALogo,
  CheckCircleIcon,
  SocialXIcon,
  SocialLinkedInIcon,
  SocialInstagramIcon,
  SocialFacebookIcon,
  SocialYouTubeIcon,
  SocialWhatsAppIcon,
} from "./Icons";

export function PortalNavbar({ isDashboard = false }) {
  const { pathname } = useLocation();

  return (
    <nav className="portal-topbar" aria-label="Portal Header">
      <div className="portal-topbar-inner">
        <Link to={isDashboard ? "/workshops" : "/"} className="portal-brand-link">
          <NammaQALogo height={32} />
        </Link>

        <div className="portal-nav-links">
          {isDashboard ? (
            <>
              <Link
                to="/workshops"
                className={`portal-nav-item ${pathname.startsWith("/workshops") ? "active" : ""}`}
              >
                Workshops
              </Link>
              <Link
                to="/certificates"
                className={`portal-nav-item ${pathname === "/certificates" ? "active" : ""}`}
              >
                Certificates
              </Link>
              <div className="portal-badge">
                <CheckCircleIcon size={14} />
                <span>Student Dashboard</span>
              </div>
            </>
          ) : (
            <span className="portal-nav-item active">Student Registration</span>
          )}
        </div>
      </div>
    </nav>
  );
}

export function PortalFooter({ isDashboard = false }) {
  return (
    <footer className="nammaqa-footer">
      <div className="nammaqa-footer-container">
        <div className="nammaqa-footer-top">
          {/* Left Column */}
          <div className="nammaqa-footer-left">
            <div className="nammaqa-footer-logo-pill">
              <NammaQALogo height={32} />
            </div>

            <p className="nammaqa-footer-desc">
              Bengaluru&apos;s community-first platform for QA engineers,
              developers, and future builders.
            </p>

            <div className="nammaqa-footer-socials" aria-label="Social Media">
              <a
                href="https://x.com/NammaQA"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (Twitter)"
                className="nammaqa-social-link"
              >
                <SocialXIcon size={18} />
              </a>

              <a
                href="https://www.linkedin.com/company/nammaqa"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="nammaqa-social-link"
              >
                <SocialLinkedInIcon size={18} />
              </a>

              <a
                href="https://www.instagram.com/nammaqa"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="nammaqa-social-link"
              >
                <SocialInstagramIcon size={18} />
              </a>

              <a
                href="https://www.facebook.com/nammaqa"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="nammaqa-social-link"
              >
                <SocialFacebookIcon size={18} />
              </a>

              <a
                href="https://www.youtube.com/@NammaQA"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="nammaqa-social-link"
              >
                <SocialYouTubeIcon size={18} />
              </a>

              <a
                href="https://www.whatsapp.com/channel/0029VaBY9Vl6GcGDnAzEQY1N"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="nammaqa-social-link"
              >
                <SocialWhatsAppIcon size={18} />
              </a>
            </div>
          </div>

          {/* Right Columns */}
          <div className="nammaqa-footer-cols">
            <div>
              <p className="nammaqa-footer-col-title">Explore</p>
              <ul className="nammaqa-footer-list">
                <li>
                  <Link
                    to={isDashboard ? "/workshops" : "/"}
                    className="nammaqa-footer-link"
                  >
                    Home
                  </Link>
                </li>
                <li>
                  <a
                    href="https://nammaqa.com/#nacademy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nammaqa-footer-link"
                  >
                    nAcademy
                  </a>
                </li>
                <li>
                  <a
                    href="https://nammaqa.com/coming-soon?feature=gronet"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nammaqa-footer-link"
                  >
                    Gronet
                  </a>
                </li>
                <li>
                  <a
                    href="https://nammaqa.com/blogs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nammaqa-footer-link"
                  >
                    Blogs
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="nammaqa-footer-col-title">Company</p>
              <ul className="nammaqa-footer-list">
                <li>
                  <a
                    href="https://nammaqa.com/parichaya"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nammaqa-footer-link"
                  >
                    About
                  </a>
                </li>
                <li>
                  <a
                    href="https://nammaqa.com/reach-out"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nammaqa-footer-link"
                  >
                    Reach Out
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="nammaqa-footer-divider" />

        {/* Bottom Legal Row */}
        <div className="nammaqa-footer-bottom">
          <span>NammaQA &middot; Crafted by Wizzybox &middot; &copy; 2026</span>
          <div className="nammaqa-footer-legal">
            <a
              href="https://nammaqa.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="nammaqa-footer-legal-link"
            >
              Privacy Policy
            </a>
            <a
              href="https://nammaqa.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="nammaqa-footer-legal-link"
            >
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
