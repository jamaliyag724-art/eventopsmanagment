import { enterManagedWorkspace } from "@/lib/managed-access.functions";
import { accessOptions } from "@/lib/access.functions";
import { readBudget, discardBudget } from "@/lib/budget-draft";
import { signOutCurrentSession } from "@/lib/session.functions";
import { Language, useHindi } from "./language";
import { MotionChoice, Greeting, Gallery, Journey, Budget } from "./india";
import { useT } from "./language";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  ClipboardList,
  CalendarDays,
  ChartNoAxesCombined,
  Users,
  Wallet,
  Building2,
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Mail,
  MapPin,
  ShieldCheck,
  Handshake,
  FileText,
  LayoutGrid,
  BriefcaseBusiness,
  GraduationCap,
  Radio,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react";
import { toast } from "sonner";
import { submitContactEnquiry } from "@/lib/project.functions";
import { getCurrentUser } from "@/lib/auth.functions";
import { authClient } from "@/lib/auth-client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ModuleTour, type SampleKey } from "./module-samples";
import { workflows } from "./event-workflows";
import {
  MAX_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_COUNT,
  MiB,
} from "@/lib/documents.config";
import { ProductPreview } from "./public-product-preview";

const photos = {
  conference: "/utsav-conference.webp",
  wedding: "/utsav-wedding.webp",
  festival: "/utsav-festival.webp",
  exhibition: "/utsav-exhibition.webp",
  venue: "/utsav-venue.webp",
  diwali: "/utsav-diwali-leadership.webp",
  garba: "/utsav-navratri-garba.webp",
};
const heroSlides = [
  {
    image: photos.conference,
    label: "Conferences & summits",
    alt: "Professional conference in India",
    text: "Coordinate speakers, session schedules, venue logistics and operational deadlines.",
    width: 831,
    height: 465,
  },
  {
    image: photos.wedding,
    label: "Weddings & celebrations",
    alt: "Indian wedding celebration venue",
    text: "Bring vendor commitments, budgets, venue details and team responsibilities into one place.",
    width: 831,
    height: 465,
  },
  {
    image: photos.festival,
    label: "Festivals & live experiences",
    alt: "Indian college festival and live event",
    text: "Coordinate stages, workforce, live operations and resource bookings.",
    width: 831,
    height: 466,
  },
  {
    image: photos.exhibition,
    label: "Exhibitions & trade shows",
    alt: "Business exhibition in India",
    text: "Keep exhibitor requirements, venue resources and delivery milestones connected.",
    width: 831,
    height: 466,
  },
  {
    image: photos.venue,
    label: "Venues & gatherings",
    alt: "Professionally arranged event venue",
    text: "Organize incoming events, resource availability, vendors and shared documents.",
    width: 1440,
    height: 821,
  },
] as const;

const navItems = [
  ["Platform", "/features"],
  ["Solutions", "/solutions"],
  ["Pricing", "/pricing"],
  ["About", "/about"],
  ["Contact", "/contact"],
] as const;
type PublicNavItem = (typeof navItems)[number][0];
type PublicPath =
  | "/"
  | "/features"
  | "/solutions"
  | "/pricing"
  | "/about"
  | "/contact"
  | "/login"
  | "/signup"
  | "/privacy"
  | "/terms"
  | "/cookies";

function Brand() {
  const t = useT();

  return (
    <Link to="/" className="v2-brand" aria-label={t("Utsav home")}>
      <img
        src="/utsav-horizontal-logo-navbar.svg"
        alt="उत्सव — संकल्प से उत्सव तक"
        width={530}
        height={190}
      />
    </Link>
  );
}
function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="v2-eyebrow">{children}</p>;
}
function CTA({
  to,
  children,
  secondary = false,
}: {
  to: PublicPath;
  children: ReactNode;
  secondary?: boolean;
}) {
  const { data } = authClient.useSession(),
    hi = useHindi();
  if (data?.user && to === "/signup")
    return (
      <a className="v2-button v2-button-primary" href="/login?continue=1">
        {hi ? "मेरा खाता" : "My account"} <ArrowUpRight size={17} />
      </a>
    );
  return (
    <Link to={to} className={`v2-button ${secondary ? "v2-button-quiet" : "v2-button-primary"}`}>
      {children}
      {!secondary && <ArrowUpRight size={17} aria-hidden="true" />}
    </Link>
  );
}

export function PublicNav({ active }: { active?: PublicNavItem }) {
  const t = useT();

  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobileOpen]);
  return (
    <header className="v2-header">
      <a className="utsav-skip-link" href="#public-main">
        {t("Skip to content")}
      </a>
      <div className="v2-container v2-header-inner">
        <Brand />
        <nav className="v2-desktop-nav" aria-label={t("Main navigation")}>
          {navItems.map(([label, to]) => (
            <Link key={label} to={to} aria-current={active === label ? "page" : undefined}>
              {t(label ?? "")}
            </Link>
          ))}
        </nav>
        <Language />
        <div className="v2-header-actions">
          <AccountLinks />
        </div>
        <button
          ref={menuButton}
          type="button"
          className="v2-menu-button"
          aria-expanded={mobileOpen}
          aria-controls={mobileOpen ? "utsav-mobile-nav" : undefined}
          aria-label={mobileOpen ? t("Close navigation") : t("Open navigation")}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X /> : <Menu />}
        </button>
      </div>
      {mobileOpen && (
        <nav className="v2-mobile-nav" id="utsav-mobile-nav" aria-label={t("Mobile navigation")}>
          {navItems.map(([label, to]) => (
            <Link
              key={label}
              to={to}
              onClick={() => setMobileOpen(false)}
              aria-current={active === label ? "page" : undefined}
            >
              {t(label ?? "")}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
          <div>
            <AccountLinks />
          </div>{" "}
        </nav>
      )}
    </header>
  );
}

function ContactChannels() {
  const t = useT();

  const phone = import.meta.env["VITE_UTSAV_PUBLIC_PHONE"]?.trim() ?? "+919537248835";
  const email = import.meta.env["VITE_UTSAV_PUBLIC_EMAIL"]?.trim() || "";
  const city = import.meta.env["VITE_UTSAV_PUBLIC_LOCATION"]?.trim() ?? "Ahmedabad, Gujarat, India";
  const wa = import.meta.env["VITE_UTSAV_PUBLIC_WHATSAPP"]?.trim() ?? "919537248835";
  return (
    <>
      {/^[^ @?#&]+@[^ @?#&]+[.][a-zA-Z]+$/.test(email) && (
        <a className="u3-channel" href={"mailto:" + email}>
          {email}
        </a>
      )}
      {/^[+][1-9][0-9]{7,14}$/.test(phone) && (
        <a className="u3-channel" href={"tel:" + phone}>
          {phone}
        </a>
      )}
      {/^[1-9][0-9]{7,14}$/.test(wa) && (
        <a
          className="u3-channel"
          href={"https://wa.me/" + wa}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("WhatsApp ↗")}
        </a>
      )}
      {city && (
        <a
          className="u3-channel"
          href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(city)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {city} ↗
        </a>
      )}
    </>
  );
}
export function PublicFooter() {
  const t = useT();

  return (
    <footer className="v2-footer">
      <div className="v2-container v2-footer-grid">
        <div className="v2-footer-brand">
          <Brand />
          <p>
            {t(
              "One workspace for planning, coordinating and delivering events. Rooted in India, built for the people behind every gathering.",
            )}
          </p>
          <span className="v2-footer-demo">
            <span /> {t("Free early access")}
          </span>
        </div>
        <div>
          <h3>{t("Product")}</h3>
          <Link to="/features">{t("Platform & features")}</Link>
          <Link to="/solutions">{t("Event solutions")}</Link>
          <Link to="/pricing">{t("Pricing")}</Link>
          <a href="/client">{useHindi() ? "ग्राहक पोर्टल" : "Customer portal"}</a>
        </div>
        <div>
          <h3>{t("Utsav")}</h3>
          <Link to="/about">{t("Our story")}</Link>
          <Link to="/contact">{t("Contact & enquiries")}</Link>
          <AccountLinks footer />{" "}
        </div>
        <div>
          <h3>{t("Let's connect")}</h3>
          <ContactChannels />
          <p>
            <MapPin size={16} aria-hidden="true" /> {t("Built for event teams across India")}
          </p>
          <Link to="/contact">
            {t("Product and partnership enquiries")} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="v2-footer-base">
        <div className="v2-container u51-preferences">
          <strong>{useHindi() ? "प्राथमिकताएँ" : "Preferences"}</strong>
          <MotionChoice />
        </div>
        <div className="v2-container">
          <span>
            © {new Date().getFullYear()} {t("Utsav")} ·{" "}
            {useHindi() ? "भारत में निर्मित" : "Made in India"}
          </span>
          <button
            type="button"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
          >
            {useHindi() ? "ऊपर जाएँ" : "Back to top"} ↑
          </button>
          <div>
            <Link to="/privacy">{t("Privacy")}</Link>
            <Link to="/terms">{t("Terms")}</Link>
            <Link to="/cookies">{t("Cookies")}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicFrame({ active, children }: { active?: PublicNavItem; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      !frame.current ||
      !("IntersectionObserver" in window) ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("u3-enter");
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "0px 0px -4% 0px" },
    );
    frame.current
      .querySelectorAll(
        ".v2-section-head,.v2-event-photo,.v2-story-photo,.v2-workflow article,.v2-feature-card,.v2-plan,.v2-cta-band,.v2-solution-options button",
      )
      .forEach((el) => {
        if (el.getBoundingClientRect().top > window.innerHeight) observer.observe(el);
      });
    return () => observer.disconnect();
  }, []);
  return (
    <div
      lang={useHindi() ? "hi" : "en"}
      data-season={import.meta.env["VITE_UTSAV_THEME"]}
      ref={frame}
      className="utsav-public utsav-v2"
    >
      <PublicNav {...(active ? { active } : {})} />
      <main id="public-main" tabIndex={-1}>
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  text,
  children,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  const t = useT();

  return (
    <div className="v2-section-head">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2>{t(title ?? "")}</h2>
      </div>
      {(text || children) && (
        <div className="v2-section-aside">
          {text && <p>{t(text ?? "")}</p>}
          {children}
        </div>
      )}
    </div>
  );
}

function PageIntro({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const t = useT();

  return (
    <section className="v2-page-intro">
      <div className="v2-container v2-page-intro-inner">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1>{t(title ?? "")}</h1>
          <p>{description}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function FooterCTA({ title = "Build your event plan." }: { title?: string }) {
  const t = useT();

  return (
    <section className="v2-cta-section">
      <div className="v2-container">
        <div className="v2-cta-band">
          <div>
            <h2>{t(title ?? "")}</h2>
            <p>{t("Start with sample data. No card required.")}</p>
          </div>
          <CTA to="/signup">{t("Plan your event")}</CTA>
        </div>
      </div>
    </section>
  );
}

const coreFeatures = [
  {
    icon: CalendarDays,
    name: "Events",
    text: "Create event records, set dates, venues and budgets, and track event status.",
  },
  {
    icon: ClipboardList,
    name: "Planning & tasks",
    text: "Assign owners and deadlines, follow task progress and resolve blockers.",
  },
  {
    icon: Wallet,
    name: "Finance",
    text: "Record expenses and compare recorded costs against your event budget.",
  },
  {
    icon: BriefcaseBusiness,
    name: "Vendors",
    text: "Keep vendor information and event-linked partnerships together.",
  },
  { icon: Users, name: "Workforce", text: "Coordinate team members, assignments and shifts." },
  {
    icon: Building2,
    name: "Venues & resources",
    text: "Organize venue details, resource bookings and availability.",
  },
  {
    icon: Handshake,
    name: "Sponsors",
    text: "Maintain sponsor records and sponsorship relationships.",
  },
  {
    icon: Radio,
    name: "Live operations",
    text: "Track incidents and operational status as events unfold.",
  },
  { icon: GraduationCap, name: "Workshops", text: "Create workshops and manage registrations." },
  {
    icon: FileText,
    name: "Documents",
    text: "Keep sample documents with the event they belong to.",
  },
  {
    icon: ChartNoAxesCombined,
    name: "Analytics & reports",
    text: "Review event activity, budget and task progress using workspace data.",
  },
  {
    icon: LockKeyhole,
    name: "Workspace settings",
    text: "Manage members and their workspace roles.",
  },
];

function FeatureGrid({ open }: { open: (key: SampleKey) => void }) {
  const t = useT();

  return (
    <div className="v2-feature-grid v2-feature-grid-all">
      {coreFeatures.map(({ icon: Icon, name, text }) => {
        const key = (
          {
            Events: "events",
            "Planning & tasks": "planning",
            Finance: "finance",
            Vendors: "vendors",
          } as Record<string, SampleKey>
        )[name];
        return (
          <article className="v2-feature-card" key={name}>
            <div className="v2-icon-box">
              <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <h3>{t(name ?? "")}</h3>
            <p>{t(text ?? "")}</p>
            {key && (
              <button type="button" className="v2-text-link u51-open" onClick={() => open(key)}>
                {t("View preview")} · {t(name)} <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}

function EventCarousel() {
  const hi = useHindi();
  const t = useT();

  const [active, setActive] = useState(0);

  const change = (direction: number) =>
    setActive((i) => (i + direction + heroSlides.length) % heroSlides.length);
  return (
    <div
      className="v2-event-showcase"
      role="region"
      aria-label={t("Utsav event formats showcase")}
      aria-roledescription="carousel"
    >
      <div className="v2-event-photo">
        {heroSlides.map((item, i) => (
          <img
            key={item.image}
            className="motion-format"
            aria-hidden={active !== i}
            src={item.image}
            alt={t(item.alt)}
            width={item.width}
            height={item.height}
            loading="lazy"
            decoding="async"
          />
        ))}
        <div className="v2-carousel-nav">
          <button type="button" aria-label={t("Previous event format")} onClick={() => change(-1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" aria-label={t("Next event format")} onClick={() => change(1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="v2-event-copy">
        <div className="v2-event-count" aria-live="polite">
          {hi ? "काम की सूची" : "Event checklist"} · {String(active + 1).padStart(2, "0")} /{" "}
          {String(heroSlides.length).padStart(2, "0")}
        </div>
        <div className="motion-captions" aria-live="polite">
          {heroSlides.map((item, i) => (
            <div key={item.label} aria-hidden={active !== i}>
              <h3>{t(item.label)}</h3>
              <ul className="u51-list">
                {workflows[i]![hi ? "hi" : "en"].map((task) => (
                  <li key={task}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {task}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <Link
          className="v2-text-link"
          to="/solutions"
          search={{ event: workflows[active]!.slug }}
          hash="event-choice"
        >
          {t("Explore event solutions")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <div className="v2-carousel-pages" aria-label={t("Choose event format")}>
          {heroSlides.map((item, index) => (
            <button
              key={item.label}
              type="button"
              aria-label={`Show ${item.label}`}
              aria-current={active === index ? "true" : undefined}
              onClick={() => setActive(index)}
            >
              <span />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const faqs = [
  [
    "Who is Utsav for?",
    "Organizers, agencies and event crews who need one plan for tasks, suppliers and spending.",
  ],
  [
    "Does early access cost anything?",
    "Early access costs ₹0. A waitlist request never authorizes a payment.",
  ],
  [
    "Can teams store event files?",
    "Yes. Check file and storage limits in Documents. Use sample files without personal or confidential information.",
  ],
  [
    "How do I access the workspace?",
    "Create an account and a workspace, or sign in with your existing account. The application uses workspace membership and role checks to determine access.",
  ],
  [
    "Can a team member see another organization's data?",
    "The platform is designed for separate organization workspaces. Access is checked on the server; only authorized workspace members should access their records.",
  ],
  [
    "Can I use Utsav for an actual paid event?",
    "This release is intended for evaluation with sample data. It does not offer a commercial subscription, uptime guarantee or finalized support process.",
  ],
] as const;
function FAQ({ pricing = false }: { pricing?: boolean }) {
  const t = useT();

  return (
    <section className="v2-section v2-faq-section">
      <div className="v2-container v2-faq-layout">
        <div>
          <Eyebrow>{t("Frequently asked questions")}</Eyebrow>
          <h2>{t("Before you get started.")}</h2>
          <p>{t("Learn how workspace access and storage work.")}</p>
          <Link to="/contact" className="v2-text-link">
            {t("Ask a question")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="v2-faq-list">
          {(pricing ? [faqs[1], faqs[2], faqs[5]] : faqs).map(([question, answer]) => (
            <details key={question}>
              <summary>
                {t(question ?? "")}
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <p>{t(answer ?? "")}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PublicHome() {
  const t = useT();

  return (
    <PublicFrame>
      <section className="v2-hero">
        <div className="v2-container v2-hero-grid">
          <div className="v2-hero-copy">
            <Greeting />
            <Eyebrow>{t("Event management software · संकल्प से उत्सव तक")}</Eyebrow>
            <h1>
              {t("Every event.")}
              <br />
              {t("Every detail.")}
              <br />
              <em>{t("One workspace.")}</em>
            </h1>
            <p className="v2-hero-lead">
              {t(
                "Assign tasks, confirm vendors and track spending in rupees. On event day, see what’s ready and who’s handling the rest.",
              )}
            </p>
            <div className="v2-actions">
              <CTA to="/signup">{t("Plan your event")}</CTA>
              <CTA to="/features" secondary>
                {t("Explore the platform")} <ArrowRight size={16} aria-hidden="true" />
              </CTA>
            </div>
            <p className="mt-3 text-sm"><a href="/client" className="underline underline-offset-4">{useHindi() ? "अपना इवेंट आयोजित करना चाहते हैं? ग्राहक पोर्टल" : "Planning your own event? Request an event"}</a></p>
            <p className="v2-hero-note">
              <CheckCircle2 size={16} aria-hidden="true" /> {t("Early access · No card required.")}
            </p>
          </div>
          <div className="v2-hero-product">
            <ProductPreview compact />
          </div>
        </div>
      </section>
      <section className="v2-benefit-strip">
        <div className="v2-container">
          {[
            {
              icon: LayoutGrid,
              title: "One connected workspace",
              info: "Events, tasks and records together",
            },
            {
              icon: ShieldCheck,
              title: "Organization-based access",
              info: "Role-restricted workspace data",
            },
            { icon: Wallet, title: "Budget visibility", info: "Plan and track costs in INR" },
          ].map(({ icon: Icon, title, info }) => (
            <div key={title}>
              <Icon aria-hidden="true" size={25} strokeWidth={1.7} />
              <span>
                <strong>{t(title ?? "")}</strong>
                <small>{t(info ?? "")}</small>
              </span>
            </div>
          ))}
        </div>
      </section>
      <Budget />
      <Gallery />
      <section className="v2-section u51-checklists">
        <div className="v2-container">
          <EventCarousel />
        </div>
      </section>
      <section className="v5-trust">
        <div className="v2-container">
          <ShieldCheck size={36} />
          <div>
            <h2>{t("Choose who can work on your event.")}</h2>
            <p>
              {t(
                "Members see their workspace. Roles control what they can change. Use sample records during early access.",
              )}
            </p>
          </div>
          <Link to="/privacy">{t("How access works")} →</Link>
        </div>
      </section>
      <FAQ />
      <FooterCTA title="Plan your first event in rupees." />
    </PublicFrame>
  );
}

function FeaturesPage() {
  const [view, choose] = useState<SampleKey>("events");
  function open(key: SampleKey) {
    choose(key);
    document.getElementById("preview-" + key)?.focus({ preventScroll: true });
    document
      .getElementById("workspace-screens")
      ?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
          ? "instant"
          : "smooth",
      });
  }
  const t = useT();

  return (
    <PublicFrame active="Platform">
      <PageIntro
        eyebrow={t("Utsav platform")}
        title={t("From the first booking to showtime.")}
        description={t(
          "Plan, organize, deliver and review events using connected operational records.",
        )}
      >
        <CTA to="/signup">{t("Plan your event")}</CTA>
      </PageIntro>
      <ModuleTour view={view} choose={choose} />{" "}
      <section className="v2-section v2-section-tint">
        <div className="v2-container">
          <SectionHeading
            eyebrow={t("Platform capabilities")}
            title={t("Everything behind a well-run event.")}
            text={t(
              "Each module provides a focused place for the team to work without losing the broader context.",
            )}
          />
          <FeatureGrid open={open} />
        </div>
      </section>
      <section className="v2-section">
        <div className="v2-container v2-story-grid">
          <img
            className="v2-story-photo"
            src={photos.venue}
            width={1440}
            height={821}
            loading="lazy"
            decoding="async"
            alt={t("Event venue being prepared for guests")}
          />
          <div>
            <Eyebrow>{t("Made for operational teams")}</Eyebrow>
            <h2>{t("Less searching. More coordination.")}</h2>
            <p>
              {t(
                "Keep schedules, expenses and event files in a single shared place rather than passing separate spreadsheets and messages between team members.",
              )}
            </p>
            <CTA to="/solutions" secondary>
              {t("See event workflows")} <ArrowRight size={16} aria-hidden="true" />
            </CTA>
          </div>
        </div>
      </section>
      <FooterCTA title="Set up your first task board." />
    </PublicFrame>
  );
}

const solutionCards = [
  {
    image: photos.conference,
    alt: "Conference audience and staging",
    title: "Corporate events & conferences",
    text: "Connect event briefs, session planning, venue logistics and production deadlines.",
    parts: ["Events & planning", "Vendors", "Finance"],
    width: 831,
    height: 465,
  },
  {
    image: photos.wedding,
    alt: "Indian wedding preparations",
    title: "Weddings & celebrations",
    text: "Keep vendor records, event budget, venue details and team assignments together.",
    parts: ["Vendors", "Expenses", "Documents"],
    width: 831,
    height: 465,
  },
  {
    image: photos.garba,
    alt: "Indian cultural gathering",
    title: "Festivals & live experiences",
    text: "Follow resource bookings, workforce shifts and on-site incident status.",
    parts: ["Live operations", "Workforce", "Venues"],
    width: 1439,
    height: 810,
  },
  {
    image: photos.exhibition,
    alt: "Exhibition and trade show",
    title: "Exhibitions & trade shows",
    text: "Organize exhibitors, sponsors, event timelines and shared resources.",
    parts: ["Sponsors", "Planning", "Resources"],
    width: 831,
    height: 466,
  },
  {
    image: photos.venue,
    alt: "Professionally arranged event venue",
    title: "Venues & gatherings",
    text: "Reserve the venue, assign equipment and confirm the setup schedule.",
    parts: ["Venues", "Resources", "Documents"],
    width: 1440,
    height: 821,
  },
];
export function SolutionsPage({
  selected,
  pick,
}: { selected?: number; pick?: (value: number) => void } = {}) {
  const t = useT(),
    hi = useHindi();
  const [local, update] = useState(0);
  const active = selected ?? local;
  const setActive = pick ?? update;
  const card = solutionCards[active] ?? solutionCards[0]!;
  return (
    <PublicFrame active="Solutions">
      <PageIntro
        eyebrow={t("Event solutions")}
        title={t("What are you planning?")}
        description={t(
          "Choose an event below to see which tools your team can use, from venue booking to expense tracking.",
        )}
      >
        <CTA to="/signup">{t("Plan your event")}</CTA>
      </PageIntro>
      <section className="v2-section">
        <div className="v2-container">
          <SectionHeading title={t("Choose your event.")} text="" />
          <div
            id="event-choice"
            className="v2-solution-options"
            role="group"
            aria-label={t("Event solution types")}
          >
            {solutionCards.map((item, index) => (
              <button
                key={item.title}
                type="button"
                aria-pressed={active === index}
                onClick={() => setActive(index)}
                className={active === index ? "is-active" : ""}
              >
                <img
                  src={item.image}
                  alt=""
                  width={item.width}
                  height={item.height}
                  loading="lazy"
                  decoding="async"
                />
                <span>
                  {t(item.title ?? "")}
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
          <article key={card.title} className="v2-solution-detail" aria-live="polite">
            <div>
              <Eyebrow>{t("Suggested workflow")}</Eyebrow>
              <h3>{t(card.title ?? "")}</h3>
              <p>{t(card.text ?? "")}</p>
              <ol className="u51-steps">
                {workflows[active]![hi ? "hi" : "en"].map((step, i) => (
                  <li key={step}>
                    <span>{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h4>{t("Explore these modules")}</h4>
              <ul>
                {card.parts.map((part) => (
                  <li key={part}>
                    <CheckCircle2 size={17} aria-hidden="true" />
                    {t(part ?? "")}
                  </li>
                ))}
              </ul>
              <Link to="/features" className="v2-text-link">
                {t("View platform features")} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container">
          <SectionHeading title={t("Designed for the teams behind the event.")} />
          <div className="v2-audience-grid">
            {[
              {
                icon: Radio,
                title: "Production teams",
                text: "Align schedules, crews and show-day operations.",
              },
              {
                icon: Building2,
                title: "In-house event teams",
                text: "Connect stakeholder requests, event budgets and deadlines.",
              },
              {
                icon: BriefcaseBusiness,
                title: "Experiential agencies",
                text: "Track creative partners, client events and delivery details.",
              },
              {
                icon: Handshake,
                title: "Venues & partners",
                text: "Coordinate event records, spaces, bookings and resources.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article className="v2-feature-card" key={title}>
                <div className="v2-icon-box">
                  <Icon size={22} aria-hidden="true" />
                </div>
                <h3>{t(title ?? "")}</h3>
                <p>{t(text ?? "")}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Journey />
      <FooterCTA title="Bring your event team together." />
    </PublicFrame>
  );
}

function AboutPage() {
  const hi = useHindi();
  const photo = import.meta.env["VITE_UTSAV_FOUNDER_PHOTO"]?.trim(),
    profile = import.meta.env["VITE_UTSAV_FOUNDER_LINKEDIN"]?.trim();
  return (
    <PublicFrame active="About">
      <section className="v2-container v5-story">
        <div>
          <Eyebrow>{hi ? "अहमदाबाद · भारत" : "Ahmedabad · India"}</Eyebrow>
          <h1>{hi ? "हर आयोजन के पीछे एक टीम है।" : "Behind every celebration is a team."}</h1>
          <p>
            {hi
              ? "गरबा की रात हो या व्यापार सम्मेलन, खर्च की शीट और वेंडर के संदेश अलग-अलग हों तो आख़िरी बदलाव छूट सकते हैं।"
              : "A garba night and a business summit have one thing in common. When the venue quote lives in a spreadsheet and the sound check moves in a group chat, someone misses the change."}
          </p>
          <p>
            {hi
              ? "उत्सव में काम, ज़िम्मेदारी और रुपये का हिसाब एक साथ रहता है। नमूना आयोजन से शुरुआत करें और हमें बताएँ कि आपकी टीम को किस चीज़ की ज़रूरत है।"
              : "I built Utsav to keep the task, the person responsible and the cost in rupees together. Try a sample event and tell me where your team still has to reach for a spreadsheet."}
          </p>
          <div className="v5-maker">
            {/^\/[a-z0-9_./-]+$/i.test(photo || "") && !photo.startsWith("//") ? (
              <img src={photo} alt="Gaurang Jamaliya" />
            ) : (
              <b>GJ</b>
            )}
            <div>
              <strong>Gaurang Jamaliya</strong>
              <small>{hi ? "उत्सव के निर्माता" : "Creator of Utsav"}</small>
            </div>
            {profile?.startsWith("https://www.linkedin.com/in/") && (
              <a href={profile}>LinkedIn ↗</a>
            )}
          </div>
          <Link className="v2-text-link" to="/contact">
            {hi ? "अपना अनुभव बताएँ" : "Share your workflow"} →
          </Link>
        </div>
        <img
          src="/india-concert.jpg"
          alt={hi ? "संगीत समारोह" : "An open-air concert"}
          width={900}
          height={960}
        />
      </section>
      <FooterCTA title="Try Utsav with a sample event." />
    </PublicFrame>
  );
}
export function PublicContentPage({ page }: { page: "features" | "solutions" | "about" }) {
  return page === "features" ? (
    <FeaturesPage />
  ) : page === "solutions" ? (
    <SolutionsPage />
  ) : (
    <AboutPage />
  );
}

export function PricingPage() {
  const hi = useHindi(),
    t = useT();
  return (
    <PublicFrame active="Pricing">
      <PageIntro
        eyebrow={t("Pricing")}
        title={hi ? "शुरुआत मुफ़्त है।" : "Start free during early access."}
        description={
          hi
            ? "अभी कोई कार्ड या भुगतान ज़रूरी नहीं है। भविष्य की कीमतें अभी तय नहीं हैं।"
            : "No card, automatic renewal or charges. Future subscription prices are still being decided."
        }
      />
      <section className="v2-container v5-pricing">
        <article>
          <Eyebrow>{hi ? "आज उपलब्ध" : "Available today"}</Eyebrow>
          <h2>
            ₹0 <small>{hi ? "शुरुआती एक्सेस" : "early access"}</small>
          </h2>
          <p>
            {hi
              ? "नमूना आयोजनों के लिए टीम के साथ बजट, वेंडर और काम संभालें।"
              : "Try the workspace with sample events, a shared task board, vendors and INR expense tracking."}
          </p>
          <ul className="u51-limits">
            <li>
              {WORKSPACE_DOCUMENT_BYTES / MiB} {hi ? "MB प्रति वर्कस्पेस" : "MB per workspace"}
            </li>
            <li>
              {WORKSPACE_DOCUMENT_COUNT} {hi ? "फ़ाइलें तक" : "files maximum"}
            </li>
            <li>
              {MAX_DOCUMENT_BYTES / MiB} {hi ? "MB प्रति फ़ाइल" : "MB per file"}
            </li>
          </ul>
          <p>{hi ? "निजी फ़ाइलें अपलोड न करें।" : "Keep confidential files out of early access."}</p>
          <CTA to="/signup">{t("Plan your event")}</CTA>
        </article>
        <div>
          <Eyebrow>{hi ? "भविष्य की योजनाएँ" : "Planned subscriptions"}</Eyebrow>
          {(["Team", "Studio"] as const).map((plan, i) => (
            <article key={plan}>
              <h3>{plan}</h3>
              <p>
                {hi
                  ? i
                    ? "कई ग्राहकों और आयोजनों की रिपोर्ट साथ देखना।"
                    : "बार-बार होने वाले आयोजनों के लिए साझा टेम्पलेट।"
                  : i
                    ? "For agencies comparing costs across client events."
                    : "For teams reusing task templates across repeat events."}
              </p>
              <a className="v2-text-link" href={"/contact?plan=" + plan}>
                {hi ? plan + " की प्रतीक्षा सूची में जुड़ें" : "Join the " + plan + " waitlist"} →
              </a>
            </article>
          ))}
          <small>
            {hi
              ? "प्रतीक्षा सूची से कोई सदस्यता शुरू नहीं होगी।"
              : "Joining a waitlist does not start a subscription."}
          </small>
        </div>
      </section>
      <FAQ pricing />
    </PublicFrame>
  );
}
const enquiryTypes = [
  "Product walkthrough",
  "Team & workspace enquiry",
  "Partnership enquiry",
  "Team waitlist",
  "Studio waitlist",
  "Technical support",
  "Other",
] as const;
export function ContactPage() {
  const t = useT();

  const hi = useHindi();
  const [category, selectCategory] = useState("Product walkthrough");
  const [custom, editMessage] = useState<string>();
  useEffect(() => {
    const selected = new URLSearchParams(location.search).get("plan");
    if (selected === "Team" || selected === "Studio") selectCategory(selected + " waitlist");
  }, []);
  const plan =
    category === "Team waitlist" ? "Team" : category === "Studio waitlist" ? "Studio" : "";
  const suggestion = plan
    ? hi
      ? `कृपया मुझे Utsav ${plan} की प्रतीक्षा सूची में जोड़ें और योजना उपलब्ध होने पर ईमेल करें।`
      : `Please add me to the Utsav ${plan} waitlist and email me when the plan is available.`
    : "";
  const [submitted, setSubmitted] = useState(false);
  // Focus the confirmation when React attaches it, not in a later passive effect.
  const focusConfirmation = useCallback((node: HTMLDivElement | null) => {
    node?.focus();
  }, []);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const sendingRef = useRef(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current || submitted) return;
    sendingRef.current = true;
    const f = new FormData(event.currentTarget);
    setSending(true);
    setError("");
    try {
      const category = String(f.get("category") ?? "");
      const message = String(f.get("message") ?? "").trim();
      if (message.length < 5) {
        setError(t("Please enter at least five characters in your message."));
        return;
      }
      await submitContactEnquiry({
        data: {
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          company: String(f.get("company") ?? ""),
          phone: String(f.get("phone") ?? ""),
          message: enquiryTypes.some((item) => item === category)
            ? `[${category}] ${message}`
            : message,
          website: String(f.get("website") ?? ""),
        },
      });
      setSubmitted(true);
      toast.success(t("Enquiry submitted."));
    } catch {
      setError(t("Could not submit enquiry. Check your details or try again later."));
      toast.error(t("Could not submit enquiry. Check the details or try again later."));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }
  return (
    <PublicFrame active="Contact">
      <section className="v2-section v2-contact-section">
        <div className="v2-container v2-contact-grid">
          <div className="v2-contact-copy">
            <div className="v2-contact-intro">
              <Eyebrow>{t("Contact Utsav")}</Eyebrow>
              <h1>{t("How can we help?")}</h1>
              <p className="v2-hero-lead">
                {t("Ask about a feature, request a walkthrough or get help with your workspace.")}
              </p>
            </div>
            <div className="v2-contact-more">
              <div className="v2-contact-points">
                <ContactChannels />
                <div>
                  <Mail aria-hidden="true" />
                  <span>
                    <strong>{t("Product & team enquiries")}</strong>
                    <small>{t("Your message goes to the Utsav team.")}</small>
                  </span>
                </div>
                <div>
                  <Handshake aria-hidden="true" />
                  <span>
                    <strong>{t("Partnerships")}</strong>
                    <small>{t("For venue, production and ecosystem-related enquiries.")}</small>
                  </span>
                </div>
                <div>
                  <MapPin aria-hidden="true" />
                  <span>
                    <strong>{t("India")}</strong>
                    <small>{t("Online support for teams across India")}</small>
                  </span>
                </div>
              </div>
              <img
                className="v2-contact-image"
                src={photos.exhibition}
                alt={t("Professionals connecting at a business exhibition")}
                width={831}
                height={466}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
          <form className="v2-form-card" onSubmit={handleSubmit} aria-busy={sending}>
            <h2>{t("Send an enquiry")}</h2>
            <p>{t("Share a few details about your requirements.")}</p>
            {submitted ? (
              <div className="v2-form-success" role="status" tabIndex={-1} ref={focusConfirmation}>
                <CheckCircle2 size={40} aria-hidden="true" />
                <h3>{t("Enquiry received.")}</h3>
                <p>
                  {t(
                    "Your enquiry has been saved. For a time-sensitive question, use the contact options on this page.",
                  )}
                </p>
                <CTA to="/" secondary>
                  {t("Return to homepage")}
                </CTA>
              </div>
            ) : (
              <>
                <div className="v2-form-grid">
                  <label>
                    {t("Full name")} <span aria-hidden="true">*</span>
                    <Input
                      required
                      name="name"
                      autoComplete="name"
                      minLength={2}
                      maxLength={120}
                      placeholder={t("Your name")}
                    />
                  </label>
                  <label>
                    {t("Email")} <span aria-hidden="true">*</span>
                    <Input
                      required
                      name="email"
                      type="email"
                      autoComplete="email"
                      maxLength={160}
                      placeholder="you@example.com"
                    />
                  </label>
                  <label>
                    {t("Company / team")}
                    <Input
                      name="company"
                      autoComplete="organization"
                      maxLength={160}
                      placeholder={t("Organization name")}
                    />
                  </label>
                  <label>
                    {t("Phone (optional)")}
                    <Input
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={40}
                      placeholder="+91"
                    />
                  </label>
                  <label className="v2-field-wide">
                    {t("Enquiry type")}
                    <select
                      name="category"
                      value={category}
                      onChange={(e) => selectCategory(e.target.value)}
                    >
                      {enquiryTypes.map((type) => (
                        <option key={type} value={type}>
                          {t(type ?? "")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="v2-field-wide">
                    {t("Your message")} <span aria-hidden="true">*</span>
                    <Textarea
                      required
                      name="message"
                      value={custom ?? suggestion}
                      onChange={(e) =>
                        editMessage(e.target.value === suggestion ? undefined : e.target.value)
                      }
                      minLength={5}
                      maxLength={1940}
                      rows={5}
                      placeholder={t("Tell us what you organize or what you'd like to know…")}
                    />
                  </label>
                </div>
                <div hidden aria-hidden="true">
                  <label>
                    {t("Leave this field empty")}
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
                {error && (
                  <p className="v2-form-error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  className="v2-button v2-button-primary v2-form-submit"
                  type="submit"
                  disabled={sending}
                >
                  {sending ? t("Sending…") : t("Send enquiry")}{" "}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </button>
                <p className="v2-form-privacy">
                  {t(
                    "We store your enquiry for follow-up. You may receive an email about it. Never send passwords or private files.",
                  )}{" "}
                  <Link to="/privacy">{t("Privacy information")}</Link>.
                </p>
              </>
            )}
          </form>
        </div>
      </section>
      <FooterCTA title={t("Prefer to explore the platform yourself?")} />
    </PublicFrame>
  );
}
async function enterWorkspace() {
  const account = await getCurrentUser();
  if (!account) throw new Error("Unavailable");
  if (account.managedMode) {
    if (account.platformRole === "PLATFORM_ADMIN") { location.replace("/admin"); return; }
    if (!account.organizations.length) { location.replace("/client"); return; }
    await enterManagedWorkspace();
    location.replace("/app");
    return;
  }
  if (account.platformRole === "PLATFORM_ADMIN" && !account.activeOrganizationId) {
    location.replace("/admin");
    return;
  }
  const first =
    account.organizations.find((o) => o.id === account.activeOrganizationId) ??
    account.organizations[0];
  if (!first) {
    location.replace("/signup");
    return;
  }
  if (first.id !== account.activeOrganizationId) {
    const res = await authClient.organization.setActive({ organizationId: first.id });
    if (res.error) throw new Error("Unavailable");
  }
  location.replace("/app");
}
function SignOut() {
  const hi = useHindi();
  return (
    <button
      type="button"
      className="v2-login-link"
      onClick={async () => {
        try {
          await signOutCurrentSession();
          discardBudget();
          location.assign("/");
        } catch {
          toast.error(hi ? "फिर से प्रयास करें" : "Sign out failed. Please retry.");
        }
      }}
    >
      {hi ? "साइन आउट" : "Sign out"}
    </button>
  );
}
function AccountLinks({ footer = false }: { footer?: boolean }) {
  const t = useT(),
    hi = useHindi(),
    { data } = authClient.useSession();
  return data?.user ? (
    <>
      {!data.session?.activeOrganizationId && <a className={footer ? "" : "v2-login-link"} href="/client">{hi ? "मेरे इवेंट" : "My event requests"}</a>}
      <a className={footer ? "" : "v2-button v2-button-primary"} href="/login?continue=1">
        {hi ? "मेरा खाता" : "My account"}
      </a>
      <SignOut />
    </>
  ) : (
    <>
      <Link className={footer ? "" : "v2-login-link"} to="/login">
        {t("Sign in")}
      </Link>
      <Link className={footer ? "" : "v2-button v2-button-primary"} to="/signup">
        {footer ? t("Request an event") : t("Plan your event")}
      </Link>
    </>
  );
}
export function AuthPage({ signup = false }: { signup?: boolean }) {
  const hi = useHindi(),
    t = useT(),
    l = (en: string, h: string) => (hi ? h : en);
  const { data: session, isPending, error: sessionError, refetch } = authClient.useSession();
  const [flags, setFlags] = useState<Awaited<ReturnType<typeof accessOptions>>>();
  const [params, setParams] = useState<URLSearchParams>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [show, toggle] = useState(false),
    [draft, setDraft] = useState(false);
  const guard = useRef(false),
    once = useRef(false);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setParams(query);
    setDraft(Boolean(readBudget()));

    accessOptions()
      .then(setFlags)
      .catch(() => setFlags({ google: false, mail: false, verify: false, managedMode: false }));
  }, []);
  const mode = signup ? "signup" : params?.get("mode"),
    reset = mode === "reset",
    forgot = mode === "forgot",
    verification = mode === "verify";
  const recovery = forgot || verification || reset;
  const signed = !!session?.user && !recovery;
  const base = () => location.origin + "/login";
  const failed = l(
    "Could not complete this step. Please retry or contact us.",
    "इस बार काम पूरा नहीं हुआ। फिर कोशिश करें या संपर्क करें।",
  );
  async function run(work: () => Promise<void>) {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch {
      setError(failed);
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (signed && !signup && params?.get("continue") === "1" && !once.current) {
      once.current = true;
      void run(enterWorkspace);
    }
  }, [signed, params, signup]);
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (locked) return;
    const form = new FormData(ev.currentTarget),
      field = (k: string) => String(form.get(k) ?? "");
    const email = field("email").trim().toLowerCase(),
      password = field("password");
    await run(async () => {
      if (forgot || verification) {
        const res = forgot
          ? await authClient.requestPasswordReset({ email, redirectTo: base() + "?mode=reset" })
          : await authClient.sendVerificationEmail({ email, callbackURL: base() + "?verified=1" });
        if (res.error) throw Error();
        setMessage(
          forgot
            ? l(
                "If your account is eligible, check your inbox and spam folder for a link valid for 15 minutes.",
                "यदि खाता उपलब्ध है तो इनबॉक्स और स्पैम में लिंक देखें। लिंक 15 मिनट तक मान्य है।",
              )
            : l(
                "If verification is needed, check your inbox and spam folder.",
                "यदि पुष्टि आवश्यक है तो इनबॉक्स और स्पैम देखें।",
              ),
        );
        return;
      }
      if (reset) {
        if (password !== field("confirm")) {
          setError(l("Passwords do not match.", "पासवर्ड मेल नहीं खाते।"));
          return;
        }
        const result = await authClient.resetPassword({
          token: params?.get("token") ?? "",
          newPassword: password,
        });
        if (result.error) {
          setError(
            l("Invalid or expired link. Request another link.", "लिंक अमान्य है। नया लिंक माँगें।"),
          );
          return;
        }
        location.replace("/login?changed=1");
        return;
      }
      if (signed) {
        if (!signup) return enterWorkspace();
        const name = field("organization").trim();
        if (name.length < 2) {
          setError(l("Enter your workspace name.", "वर्कस्पेस का नाम लिखें।"));
          return;
        }
        const result = await authClient.organization.create({
          name,
          slug: "utsav-" + crypto.randomUUID(),
          keepCurrentActiveOrganization: false,
        });
        if (result.error || !result.data) throw Error();
        const active = await authClient.organization.setActive({ organizationId: result.data.id });
        if (active.error) {
          location.assign("/login?continue=1");
          return;
        }
        location.replace("/app");
        return;
      }
      if (signup) {
        const result = await authClient.signUp.email({
          email,
          password,
          name: field("name").trim(),
          callbackURL: base() + "?verified=1",
        });
        if (result.error) {
          setError(
            l(
              "Could not create this account. Check your details or try signing in.",
              "खाता नहीं बन सका। जानकारी जाँचें या साइन इन करें।",
            ),
          );
          return;
        }
        if (!result.data?.token) {
          setMessage(
            l(
              "Check your inbox to verify your email, then sign in here to create your workspace.",
              "ईमेल की पुष्टि करें और वर्कस्पेस बनाने के लिए यहाँ साइन इन करें।",
            ),
          );
          return;
        }
        location.assign("/signup");
        return;
      }
      const result = await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(
          result.error.code === "EMAIL_NOT_VERIFIED"
            ? l("Verify your email before signing in. Check your inbox.", "पहले ईमेल की पुष्टि करें।")
            : l(
                "Sign-in failed. Check your email and password or try again later.",
                "ईमेल और पासवर्ड जाँचें या बाद में कोशिश करें।",
              ),
        );
        return;
      }
      await enterWorkspace();
    });
  }
  const heading = forgot
    ? l("Forgot password?", "पासवर्ड भूल गए?")
    : verification
      ? l("Verify your email", "ईमेल की पुष्टि करें")
      : reset
        ? l("Choose a new password", "नया पासवर्ड चुनें")
        : signup
          ? signed
            ? t("Create your workspace")
            : t("Create an account")
          : signed
            ? l("Welcome back", "फिर से स्वागत है")
            : t("Sign in to Utsav.");
  const pending = !params || (recovery && !flags);
  const locked = busy || pending || (!recovery && (isPending || !!sessionError));
  return (
    <main
      lang={hi ? "hi" : "en"}
      className="utsav-public utsav-v2 utsav-v2-auth"
      data-public-page={signup ? "signup" : "login"}
    >
      <header className="v2-container v2-auth-heading">
        <Brand />
        <Language />
        <Link to="/" className="v2-text-link">
          {t("Back to website")} <ArrowRight size={16} />
        </Link>
      </header>
      <div className="v2-auth-layout">
        <section className="v2-auth-panel">
          <div className="v5-auth">
            <Eyebrow>{signup ? l("Free early access", "शुरुआती एक्सेस मुफ़्त") : "Utsav"}</Eyebrow>
            <h1>{heading}</h1>
            {draft && !recovery && (
              <p>
                {l(
                  "Your budget is ready to review in this tab after setup.",
                  "सेटअप पूरा होने पर इसी टैब में बजट देखें।",
                )}
              </p>
            )}
            {params?.has("error") && !reset && <p role="alert">{failed}</p>}
            {params?.has("changed") && (
              <p role="status">
                {l("Password updated. Sign in again.", "पासवर्ड बदल गया। फिर साइन इन करें।")}
              </p>
            )}
            {params?.has("verified") && !params.has("error") && (
              <p>{l("Sign in to continue after verification.", "पुष्टि के बाद साइन इन करें।")}</p>
            )}
            {!recovery && sessionError && (
              <p role="alert">
                {l("Unable to check your session.", "सत्र की जाँच नहीं हो सकी।")}{" "}
                <button type="button" className="v2-text-link" onClick={() => void refetch()}>
                  {l("Retry", "दोबारा कोशिश करें")}
                </button>
              </p>
            )}
            {pending && !signup ? (
              <p role="status">{t("Checking account…")}</p>
            ) : message ? (
              <p role="status">{message}</p>
            ) : reset && !params?.get("token") ? (
              <p role="alert">{l("This link is invalid or expired.", "यह लिंक अमान्य है।")}</p>
            ) : recovery && !flags?.mail ? (
              <p>
                {l(
                  "Email recovery is unavailable. Contact support without sharing any password or code.",
                  "ईमेल सेवा उपलब्ध नहीं है। मदद के लिए संपर्क करें। पासवर्ड या कोड न भेजें।",
                )}{" "}
                <a href="/contact">{t("Contact Utsav")}</a>
              </p>
            ) : (
              <>
                {signed && (
                  <p>
                    {t("Signed in as")} {session?.user.email} · <SignOut />
                    {signup && (
                      <>
                        {" "}
                        · <a href="/login?continue=1">{l("Continue to account", "अपने खाते में जाएँ")}</a>
                      </>
                    )}
                  </p>
                )}
                {!signed && !recovery && flags?.google && (
                  <button
                    type="button"
                    disabled={locked}
                    className="v2-button v2-button-quiet"
                    onClick={() =>
                      run(async () => {
                        const result = await authClient.signIn.social({
                          provider: "google",
                          callbackURL: base() + "?continue=1",
                          errorCallbackURL: base() + "?error=google",
                        });
                        if (result.error) throw Error();
                      })
                    }
                  >
                    {l("Continue with Google", "Google से जारी रखें")}
                  </button>
                )}
                <form onSubmit={submit}>
                  {signup && (
                    <label>
                      {signed ? l("Workspace name", "वर्कस्पेस का नाम") : t("Your name")}
                      <Input
                        key={signed ? "org" : "name"}
                        required
                        minLength={2}
                        maxLength={90}
                        name={signed ? "organization" : "name"}
                        autoComplete={signed ? "organization" : "name"}
                      />
                    </label>
                  )}
                  {!signed && !reset && (
                    <label>
                      {l("Email", "ईमेल")}
                      <Input
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        maxLength={254}
                      />
                    </label>
                  )}
                  {!signed && !forgot && !verification && (
                    <>
                      <div>
                        <label htmlFor="v5-password">{t("Password")}</label>
                        <div className="relative">
                          <Input
                            id="v5-password"
                            className="pr-20"
                            type={show ? "text" : "password"}
                            name="password"
                            autoComplete={signup || reset ? "new-password" : "current-password"}
                            required
                            minLength={signup || reset ? 12 : 1}
                            maxLength={128}
                          />
                          <button
                            type="button"
                            aria-pressed={show}
                            className="absolute right-3 top-1/2 -translate-y-1/2"
                            onClick={() => toggle(!show)}
                          >
                            {show ? t("Hide") : t("Show")}
                          </button>
                        </div>
                      </div>
                      {reset && (
                        <label>
                          {l("Confirm password", "पासवर्ड फिर से लिखें")}
                          <Input
                            required
                            name="confirm"
                            type="password"
                            autoComplete="new-password"
                            maxLength={128}
                          />
                        </label>
                      )}
                      {signup || reset ? (
                        <small>{t("At least 12 characters")}</small>
                      ) : (
                        <a href="/login?mode=forgot">{l("Forgot password?", "पासवर्ड भूल गए?")}</a>
                      )}
                    </>
                  )}
                  <button
                    type="submit"
                    disabled={locked}
                    aria-busy={busy || (!recovery && isPending)}
                    className="v2-button v2-button-primary"
                  >
                    {busy
                      ? t("Please wait…")
                      : forgot || verification
                        ? l("Send link", "लिंक भेजें")
                        : reset
                          ? l("Update password", "पासवर्ड बदलें")
                          : signup
                            ? signed
                              ? t("Create workspace")
                              : t("Create an account")
                            : signed
                              ? l("Continue to account", "अपने खाते में जाएँ")
                              : t("Sign in")}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </>
            )}
            {error && (
              <p role="alert" className="v2-form-error">
                {error}
              </p>
            )}
            {reset && <a href="/login?mode=forgot">{l("Request another link", "नया लिंक माँगें")}</a>}
            {flags?.verify && !signed && !recovery && (
              <a href="/login?mode=verify">{l("Resend verification email", "पुष्टि ईमेल फिर से भेजें")}</a>
            )}
            <p>
              {signup || recovery ? (
                <a href="/login">{t("Sign in")}</a>
              ) : (
                <a href="/signup">{signed ? t("Create a workspace") : t("Create an account")}</a>
              )}
            </p>
            {signup && (
              <small>
                {l(
                  "For evaluation with sample data. Keep private client files out of early access.",
                  "नमूना डेटा से आज़माएँ। निजी दस्तावेज़ अपलोड न करें।",
                )}
              </small>
            )}
          </div>
        </section>
        <aside className="v2-auth-visual">
          <img
            src={photos.venue}
            width={1440}
            height={821}
            alt={t("A thoughtfully prepared event venue")}
            loading="lazy"
            decoding="async"
          />
          <div>
            <Eyebrow>{t("From vision to celebration")}</Eyebrow>
            <h2>{t("Keep the details connected.")}</h2>
            <p className="mt-3">{t("One workspace for the teams behind every gathering.")}</p>
          </div>
          <ul>
            <li>
              <CheckCircle2 size={20} aria-hidden="true" />{" "}
              {t("Plan events, tasks and responsibilities")}
            </li>
            <li>
              <CheckCircle2 size={20} aria-hidden="true" />{" "}
              {t("Track vendors, expenses and operational records")}
            </li>
            <li>
              <CheckCircle2 size={20} aria-hidden="true" /> {t("Review your plan before event day")}
            </li>
          </ul>
        </aside>
      </div>
      <footer className="v2-auth-bottom">
        © {new Date().getFullYear()} {t("Utsav ·")} <Link to="/privacy">{t("Privacy")}</Link> ·{" "}
        <Link to="/terms">{t("Terms")}</Link>
      </footer>
    </main>
  );
}

export function PublicFaqLink() {
  const t = useT();

  return (
    <Link
      to="/contact"
      className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
    >
      <CircleHelp className="h-4 w-4" /> {t("Questions? Talk to us")}
    </Link>
  );
}
