import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicFooter } from "@/components/eventops/public-site";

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
  const content = pageContent[kind];
  return (
    <div className="utsav-public">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-[70px] max-w-[1320px] items-center justify-between px-5 md:px-8">
          <Link to="/" aria-label="Utsav home">
            <img src="/utsav-horizontal-logo-navbar.svg" alt="Utsav" className="h-11 w-auto" />
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/contact">Contact</Link>
          </Button>
        </div>
      </header>
      <main className="utsav-public-main min-h-[65vh] bg-secondary/35">
        <section data-utsav-reveal className="utsav-jaali-pattern border-b border-border">
          <div className="mx-auto max-w-[960px] px-5 py-14 md:px-8 md:py-20">
            <p className="eyebrow">Utsav · Legal information</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-5xl">
              {content.title}
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground">
              {content.summary}
            </p>
            <p className="mt-6 inline-flex items-center gap-2 border-l-2 border-primary pl-3 text-xs font-medium text-primary">
              Academic demo · Legal review required before commercial use
            </p>
          </div>
        </section>
        <div className="mx-auto max-w-[960px] px-5 py-10 md:px-8 md:py-14">
          {content.sections.map(([title, body]) => (
            <section
              key={title}
              data-utsav-reveal
              className="grid gap-3 border-b border-border py-6 first:pt-0 md:grid-cols-[220px_1fr] md:gap-8"
            >
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="text-sm leading-7 text-muted-foreground">{body}</p>
            </section>
          ))}
          <Button asChild className="mt-8">
            <Link to="/contact">
              Contact Utsav <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
