import { useT } from "./language";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicFrame } from "@/components/eventops/public-site";

type LegalPageKind = "privacy" | "terms" | "cookies";

const pageContent: Record<
  LegalPageKind,
  { title: string; summary: string; sections: [string, string][] }
> = {
  privacy: {
    title: "Privacy information",
    summary:
      "Only share information necessary to plan your event. Keep confidential documents and sensitive personal information out of this evaluation deployment.",
    sections: [
      [
        "Account and workspace data",
        "Utsav stores account names and emails, password hashes and authentication sessions, workspace membership, event records, enquiries, and uploaded sample documents in PostgreSQL. Do not upload confidential or personal records.",
      ],
      [
        "Customer requests and proposals",
        "When the client workflow is enabled, your chosen agency can review your event requirements, contact details, proposed budget and proposal decisions. Requests are not public listings. Only share the information necessary for planning, and use sample information while evaluating the pilot.",
      ],
      [
        "Email and sign-in",
        "When enabled, Resend processes email addresses and messages for recovery, verification and enquiry receipts. If you choose Google sign-in, Google shares basic account information with Utsav. Event enquiries are stored for follow-up.",
      ],
      [
        "Hosting and traffic",
        "The deployment uses Vercel hosting, Neon PostgreSQL, and self-hosted fonts. If enabled, aggregate public page counts store a page path, UTC day and count, not a visitor ID. Hosting providers may have their own request logs.",
      ],
      [
        "Access and retention",
        "Workspace access is role restricted. Platform administrators can review operational metadata. Exact retention, backup and deletion procedures need confirmation by the operator.",
      ],
      [
        "Requests",
        "Use the contact enquiry form to request help with your data. This is not a verified privacy contact or a legally reviewed rights process.",
      ],
    ],
  },
  terms: {
    title: "Event request terms",
    summary:
      "This deployment is for evaluation. Keep independent records and agree service terms separately for any live event.",
    sections: [
      [
        "Using Utsav",
        "Use a unique password and fictional event records. Do not attempt to access other workspaces, upload confidential files, or disrupt service.",
      ],
      [
        "Estimates and installments",
        "Submitting an event request is free. Estimates are indicative; quotations reflect the agreed requirements. Practice checkout does not transfer money, and simulated receipts are not proof of payment. Any real money transfer must be verified independently.",
      ],
      [
        "Customer proposal pilot",
        "Submitting a request does not reserve a venue or vendor. A proposal approval records your decision within Utsav; it does not take payment or confirm a booking. Agencies must independently agree service terms and confirm arrangements before any live event.",
      ],
      [
        "Availability",
        "Hosting and data may change. No uptime guarantee, support commitment, or commercial contractual terms are offered.",
      ],
      [
        "Review before commercial use",
        "A verified operator, retention policy, support process and legally reviewed terms are required before offering a real service.",
      ],
    ],
  },
  cookies: {
    title: "Cookies and browser storage",
    summary:
      "Authentication uses essential session cookies. Optional aggregate traffic does not rely on visitor identifiers.",
    sections: [
      [
        "Essential session storage",
        "Better Auth uses session cookies to keep signed-in users authenticated. Signing out should end the session. Browser settings can also remove site cookies.",
      ],
      [
        "Preferences and event drafts",
        "Language and autoplay preferences use local storage. Continuing from the calculator puts a draft in this tab’s session storage. It can be imported for 30 minutes. Saving or discarding it clears the draft. Close the tab on a shared device.",
      ],
      [
        "Traffic counts",
        "Optional page view counting records paths, days and aggregate counts. It is not a measure of unique visitors. No advertising tracking integration was added in this release.",
      ],
      [
        "Your choices",
        "You can clear site data in your browser. Disabling essential cookies may stop sign-in from working.",
      ],
      [
        "Review",
        "Verify the complete production cookie inventory, provider behavior and any consent requirements before commercial use.",
      ],
    ],
  },
};

export function LegalPage({ kind }: { kind: LegalPageKind }) {
  const t = useT();

  const content = pageContent[kind];
  return (
    <PublicFrame>
      <section className="v2-page-intro">
        <div className="v2-container v2-page-intro-inner">
          <div>
            <p className="v2-eyebrow">{t("Utsav · Legal information")}</p>
            <h1>{t(content.title ?? "")}</h1>
            <p>{t(content.summary ?? "")}</p>
          </div>
        </div>
      </section>
      <div className="v2-section">
        <div className="v2-container v2-legal-grid">
          <nav className="v2-legal-nav" aria-label={t("On this page")}>
            <strong>{t("On this page")}</strong>
            {content.sections.map(([title], i) => (
              <a key={title} href={`#section-${i + 1}`}>
                {t(title ?? "")}
              </a>
            ))}
          </nav>
          <div className="v2-legal-copy">
            {content.sections.map(([title, body], i) => (
              <section key={title} id={`section-${i + 1}`}>
                <h2>{t(title ?? "")}</h2>
                <p>{t(body ?? "")}</p>
              </section>
            ))}
            <div className="v2-notice">
              <p>{t("Evaluation deployment · No online money collection.")}</p>
            </div>
            <Link to="/contact" className="v2-button v2-button-primary">
              {t("Contact Utsav")} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </PublicFrame>
  );
}
