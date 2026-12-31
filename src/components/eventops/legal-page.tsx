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
    title: "Demo privacy information",
    summary:
      "Utsav is an academic demonstration. This describes the intended demo data handling, not a finalized commercial privacy policy.",
    sections: [
      [
        "Account and workspace data",
        "The demo stores account names and emails, password hashes and authentication sessions, workspace membership, event records, enquiries, and uploaded demo documents in PostgreSQL. Do not upload confidential or personal records.",
      ],
      [
        "Hosting and traffic",
        "The deployment uses Vercel hosting, Neon PostgreSQL, and Google Fonts. If enabled, aggregate public page counts store a page path, UTC day and count, not a visitor ID. Hosting providers may have their own request logs.",
      ],
      [
        "Access and retention",
        "Workspace access is role restricted. Platform administrators can review operational metadata. Exact retention, backup and deletion procedures need confirmation by the operator.",
      ],
      [
        "Requests",
        "Use the contact enquiry form to request help with your demo data. This is not a verified privacy contact or a legally reviewed rights process.",
      ],
    ],
  },
  terms: {
    title: "Demo usage terms",
    summary:
      "This academic project is for evaluation and demonstration, not a paid or production-grade service.",
    sections: [
      [
        "Using the demo",
        "Use a unique password and fictional event records. Do not attempt to access other workspaces, upload confidential files, or disrupt service.",
      ],
      [
        "Simulated billing",
        "All plans and payments are simulations. No money is collected, no card information is required, and no commercial subscription is offered.",
      ],
      [
        "Availability",
        "Demo hosting and data may change. No uptime guarantee, support commitment, or commercial contractual terms are offered.",
      ],
      [
        "Review before commercial use",
        "A verified operator, retention policy, support process and legally reviewed terms are required before offering a real service.",
      ],
    ],
  },
  cookies: {
    title: "Demo cookie information",
    summary:
      "Authentication uses essential session cookies. Optional aggregate traffic does not rely on visitor identifiers.",
    sections: [
      [
        "Essential session storage",
        "Better Auth uses session cookies to keep signed-in users authenticated. Signing out should end the session. Browser settings can also remove site cookies.",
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
              <p>{t("Academic demo · Legal review required before commercial use.")}</p>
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
