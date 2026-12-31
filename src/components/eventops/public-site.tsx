import { Language, useHindi } from "./language";
import { Greeting, Gallery, Journey, Budget, money } from "./india";
import { useT } from "./language";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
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
  Workflow,
  Handshake,
  FileText,
  LayoutGrid,
  CalendarCheck,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
          <Link to="/login" className="v2-login-link">
            {t("Sign in")}
          </Link>
          <CTA to="/signup">{t("Get started")}</CTA>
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
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="v2-button v2-button-quiet"
            >
              {t("Sign in")}
            </Link>
            <Link
              to="/signup"
              onClick={() => setMobileOpen(false)}
              className="v2-button v2-button-primary"
            >
              {t("Get started")} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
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
            <span /> {t("Academic software demonstration")}
          </span>
        </div>
        <div>
          <h3>{t("Product")}</h3>
          <Link to="/features">{t("Platform & features")}</Link>
          <Link to="/solutions">{t("Event solutions")}</Link>
          <Link to="/pricing">{t("Demo plans")}</Link>
        </div>
        <div>
          <h3>{t("Utsav")}</h3>
          <Link to="/about">{t("Our story")}</Link>
          <Link to="/contact">{t("Contact & enquiries")}</Link>
          <Link to="/login">{t("Sign in")}</Link>
          <Link to="/signup">{t("Create a workspace")}</Link>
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
          <p>{t("No real payments or subscriptions are collected.")}</p>
        </div>
      </div>
      <div className="v2-footer-base">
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

function FooterCTA({ title = "Bring your next event into focus." }: { title?: string }) {
  const t = useT();

  return (
    <section className="v2-cta-section">
      <div className="v2-container">
        <div className="v2-cta-band">
          <div>
            <h2>{t(title ?? "")}</h2>
            <p>{t("Create a sample workspace and explore Utsav without real payments.")}</p>
          </div>
          <CTA to="/signup">{t("Start free demo")}</CTA>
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
    text: "Store and organize sample files in your private workspace, within demo limits.",
  },
  {
    icon: ChartNoAxesCombined,
    name: "Analytics & reports",
    text: "Review event activity, budget and task progress using workspace data.",
  },
  {
    icon: LockKeyhole,
    name: "Workspace settings",
    text: "Manage workspace membership, role permissions and simulated plans.",
  },
];

function FeatureGrid({ full = false }: { full?: boolean }) {
  const t = useT();

  return (
    <div className={`v2-feature-grid ${full ? "v2-feature-grid-all" : ""}`}>
      {(full ? coreFeatures : coreFeatures.slice(0, 6)).map(({ icon: Icon, name, text }) => (
        <article className="v2-feature-card" key={name}>
          <div className="v2-icon-box">
            <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <h3>{t(name ?? "")}</h3>
          <p>{t(text ?? "")}</p>
        </article>
      ))}
    </div>
  );
}

function EventCarousel() {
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
          {String(active + 1).padStart(2, "0")} / {String(heroSlides.length).padStart(2, "0")}
        </div>
        <div className="motion-captions" aria-live="polite">
          {heroSlides.map((item, i) => (
            <div key={item.label} aria-hidden={active !== i}>
              <h3>{t(item.label)}</h3>
              <p>{t(item.text)}</p>
            </div>
          ))}
        </div>
        <Link className="v2-text-link" to="/solutions">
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
    "Event teams, production teams, agencies and organizers who need a common view of tasks, vendors, budgets and operations. This release is an academic demo.",
  ],
  [
    "Does the demo charge money?",
    "No. You can explore all demo modules and try simulated plans without entering payment details or being charged.",
  ],
  [
    "Can teams store event files?",
    "Yes. The demo supports workspace-scoped document uploads with size and storage limits. Use fictional files only, never confidential or personal records.",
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
          <p>{t("Understand the demo, workspace access and what you can explore.")}</p>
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
              <CTA to="/signup">{t("Start free demo")}</CTA>
              <CTA to="/features" secondary>
                {t("Explore the platform")} <ArrowRight size={16} aria-hidden="true" />
              </CTA>
            </div>
            <p className="v2-hero-note">
              <CheckCircle2 size={16} aria-hidden="true" /> {t("Free demo. No card required.")}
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
      <Gallery />
      <section className="v2-section">
        <div className="v2-container">
          <SectionHeading
            eyebrow={t("The platform")}
            title={t("From plan to production.")}
            text={t("A connected set of tools for the people behind every event.")}
          >
            <Link to="/features" className="v2-text-link">
              {t("Discover all modules")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </SectionHeading>
          <FeatureGrid />
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container">
          <SectionHeading
            eyebrow={t("Built for every gathering")}
            title={t("Your event, your workflow.")}
            text={t(
              "From a private celebration to a corporate summit, organize the operational details in a single place.",
            )}
          />
          <EventCarousel />
        </div>
      </section>
      <Journey />
      <Budget />
      <section className="v2-section v2-trust-section">
        <div className="v2-container v2-trust-grid">
          <div>
            <Eyebrow>{t("Workspace privacy")}</Eyebrow>
            <h2>{t("Give the right people the right view.")}</h2>
            <p>
              {t(
                "Separate organizations, role-based access checks and private demo documents keep operational records in their intended workspace.",
              )}
            </p>
            <Link to="/privacy" className="v2-text-link">
              {t("Read demo privacy information")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="v2-trust-points">
            <div>
              <ShieldCheck aria-hidden="true" />
              <span>
                <strong>{t("Organization isolation")}</strong>
                <small>{t("Workspace membership is verified before record access.")}</small>
              </span>
            </div>
            <div>
              <Users aria-hidden="true" />
              <span>
                <strong>{t("Role-based permissions")}</strong>
                <small>{t("Different roles manage and view different operations.")}</small>
              </span>
            </div>
            <div>
              <FileText aria-hidden="true" />
              <span>
                <strong>{t("Private sample files")}</strong>
                <small>{t("Document access is workspace-scoped with demo storage limits.")}</small>
              </span>
            </div>
          </div>
        </div>
      </section>
      <section className="v2-section">
        <div className="v2-container">
          <SectionHeading
            eyebrow={t("Try the platform")}
            title={t("Start with the free demo.")}
            text={t(
              "Explore the complete sample workspace and simulated plans. No actual charges.",
            )}
          />
          <div className="v2-home-pricing">
            <div>
              <span>{t("Free demo")}</span>
              <strong>₹0</strong>
              <p>{t("All demo modules and workspace access.")}</p>
            </div>
            <div>
              <span>{t("Team & Studio")}</span>
              <strong>{t("Simulated")}</strong>
              <p>{t("Try plan changes inside workspace settings.")}</p>
            </div>
            <CTA to="/pricing">{t("Explore demo plans")}</CTA>
          </div>
        </div>
      </section>
      <FAQ />
      <FooterCTA />
    </PublicFrame>
  );
}

function FeaturesPage() {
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
        <CTA to="/signup">{t("Try the workspace")}</CTA>
      </PageIntro>
      <section className="v2-section">
        <div className="v2-container v2-platform-showcase">
          <div>
            <Eyebrow>{t("Explore the interface")}</Eyebrow>
            <h2>{t("See the work in one clear view.")}</h2>
            <p>
              {t(
                "Switch between the sample overview, planning, finance and documents. This walkthrough uses fictional event data; create a workspace to use the actual modules.",
              )}
            </p>
            <Link to="/signup" className="v2-text-link">
              {t("Create a workspace")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <ProductPreview />
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container">
          <SectionHeading
            eyebrow={t("Platform capabilities")}
            title={t("Everything behind a well-run event.")}
            text={t(
              "Each module provides a focused place for the team to work without losing the broader context.",
            )}
          />
          <FeatureGrid full />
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
      <FooterCTA />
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
];
function SolutionsPage() {
  const t = useT();

  const [active, setActive] = useState(0);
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
        <CTA to="/signup">{t("Try the demo")}</CTA>
      </PageIntro>
      <section className="v2-section">
        <div className="v2-container">
          <SectionHeading title={t("Choose your event.")} text="" />
          <div className="v2-solution-options" role="group" aria-label={t("Event solution types")}>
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
                  alt={item.alt}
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
      <FooterCTA />
    </PublicFrame>
  );
}

function AboutPage() {
  const t = useT();

  return (
    <PublicFrame active="About">
      <section className="v2-section v2-about-hero">
        <div className="v2-container v2-story-grid">
          <div>
            <Eyebrow>{t("Hamari soch · Our story")}</Eyebrow>
            <h1>{t("For the people behind every gathering.")}</h1>
            <p className="v2-hero-lead">
              {t(
                "Utsav is an India-inspired event operations software project. It brings the planning, people and decisions behind a celebration into a shared workspace.",
              )}
            </p>
            <CTA to="/features" secondary>
              {t("Explore our approach")} <ArrowRight size={16} aria-hidden="true" />
            </CTA>
          </div>
          <img
            className="v2-story-photo"
            src={photos.diwali}
            alt={t("People gathered at an Indian cultural celebration")}
            width={1440}
            height={810}
            loading="eager"
            decoding="async"
          />
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container v2-story-grid">
          <div>
            <Eyebrow>{t("Why Utsav exists")}</Eyebrow>
            <h2>{t("Great experiences begin with organized work.")}</h2>
            <p>
              {t(
                "Events involve many moving pieces: schedules, people, expenses, resources and decisions. When information lives in separate places, teams spend more time finding it than acting on it.",
              )}
            </p>
            <p>
              {t(
                "Utsav explores a more connected approach through a database-backed, role-aware event management workspace.",
              )}
            </p>
          </div>
          <div className="v2-story-callout">
            <Workflow size={34} strokeWidth={1.5} aria-hidden="true" />
            <h3>{t("From vision to celebration.")}</h3>
            <p>
              {t(
                "A functional academic software demonstration focused on event operations, collaboration and clarity.",
              )}
            </p>
            <Link to="/features" className="v2-text-link">
              {t("Discover the platform")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      <section className="v2-section">
        <div className="v2-container">
          <SectionHeading title={t("The principles guiding the product.")} />
          <div className="v2-audience-grid">
            {[
              {
                icon: Users,
                title: "People first",
                text: "Design around the daily work of event professionals.",
              },
              {
                icon: LayoutGrid,
                title: "Clarity over clutter",
                text: "Make the right operational records easy to find.",
              },
              {
                icon: Handshake,
                title: "Better together",
                text: "Connect the partners and teams behind each event.",
              },
              {
                icon: ChartNoAxesCombined,
                title: "Always learning",
                text: "Review progress and improve future workflows.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article className="v2-feature-card" key={title}>
                <div className="v2-icon-box">
                  <Icon size={23} aria-hidden="true" />
                </div>
                <h3>{t(title ?? "")}</h3>
                <p>{t(text ?? "")}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container v2-story-grid">
          <img
            className="v2-story-photo"
            src={photos.garba}
            width={1439}
            height={810}
            alt={t("Traditional Indian garba celebration")}
            loading="lazy"
            decoding="async"
          />
          <div>
            <Eyebrow>{t("Rooted in India")}</Eyebrow>
            <h2>{t("From boardrooms to baraats.")}</h2>
            <p>
              {t(
                "Inspired by the diversity of gatherings across India, Utsav supports different teams and event formats in one operating workspace.",
              )}
            </p>
            <Link to="/solutions" className="v2-text-link">
              {t("Explore solutions")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      <FooterCTA />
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

const plans = [
  {
    name: "Free",
    price: "₹0",
    description: "Explore the platform as an individual organizer or sample team.",
    detail: "Default demo experience",
    items: ["All demo modules", "Organization workspace", "Sample records and files"],
  },
  {
    name: "Team",
    price: "₹999",
    description: "Practice the simulated plan change for a growing event team.",
    detail: "Simulated Team plan",
    items: ["All demo modules", "Same workspace access", "Simulated billing history"],
  },
  {
    name: "Studio",
    price: "₹2,499",
    description: "Explore the simulated Studio plan for a multi-event team.",
    detail: "Simulated Studio plan",
    items: ["All demo modules", "Same workspace access", "Simulated billing history"],
  },
] as const;
export function PricingPage() {
  const [year, setYear] = useState(false),
    hi = useHindi(),
    wa = import.meta.env["VITE_UTSAV_PUBLIC_WHATSAPP"]?.trim() ?? "919537248835";
  const price = (v: string) => money(Number(v.replace(/[^0-9]/g, "")) * (year ? 12 : 1));
  const t = useT();

  return (
    <PublicFrame active="Pricing">
      <PageIntro
        eyebrow={t("Demo plans")}
        title={t("Explore the platform without real charges.")}
        description={t(
          "All modules are available in the academic demo. The Team and Studio prices are illustrative billing amounts, not purchasable subscriptions.",
        )}
      >
        <CTA to="/signup">{t("Create a workspace")}</CTA>
      </PageIntro>
      <section className="v2-section v2-pricing-section">
        <div className="v2-container">
          <div className="i-period">
            {[false, true].map((y) => (
              <button key={String(y)} aria-pressed={y === year} onClick={() => setYear(y)}>
                {y ? (hi ? "वार्षिक × 12" : "Yearly × 12") : hi ? "मासिक" : "Monthly"}
              </button>
            ))}
          </div>
          <div className="v2-pricing-grid">
            {plans.map((plan, index) => (
              <article
                key={plan.name}
                className={`v2-plan ${index === 0 ? "v2-plan-featured" : ""}`}
              >
                <p className="v2-plan-detail">{t(plan.detail ?? "")}</p>
                <h2>{t(plan.name ?? "")}</h2>
                <p className="v2-plan-description">{t(plan.description ?? "")}</p>
                <div className="v2-plan-price">
                  {price(plan.price)}
                  <small>{index === 0 ? t(" · free demo") : t(" · simulated")}</small>
                </div>
                <CTA to="/signup" secondary={index !== 0}>
                  {index === 0 ? t("Start free demo") : t("Explore in demo")}
                </CTA>
                {index > 0 && /^[1-9][0-9]{7,14}$/.test(wa) && (
                  <a
                    className="i-enquire"
                    href={
                      "https://wa.me/" +
                      wa +
                      "?text=" +
                      encodeURIComponent(
                        "Hello Utsav, I am interested in " +
                          plan.name +
                          " (" +
                          (year ? "yearly" : "monthly") +
                          ", sample price " +
                          price(plan.price) +
                          "). Please share availability and final pricing.",
                      )
                    }
                  >
                    {hi ? "WhatsApp पर पूछें" : "Ask about this plan on WhatsApp"} ↗
                  </a>
                )}
                <ul>
                  {plan.items.map((item) => (
                    <li key={item}>
                      <Check size={17} aria-hidden="true" />
                      {t(item ?? "")}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="v2-notice">
            <ShieldCheck size={22} aria-hidden="true" />
            <div>
              <strong>{t("No payments or feature restrictions by plan")}</strong>
              <p>
                {t(
                  "All plans share the existing demo functionality. Simulated plan changes can be tried in workspace settings; no card details, subscriptions or real money are collected.",
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="v2-section v2-section-tint">
        <div className="v2-container">
          <SectionHeading
            title={t("Compare what the demo includes.")}
            text={t("The three plans intentionally use the same feature access in this release.")}
          />
          <div className="v2-compare">
            <table>
              <caption className="sr-only">{t("Comparison of current demo plan access")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("Feature")}</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {t(plan.name ?? "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  "Events & task planning",
                  "Vendors & workforce",
                  "Budget & expense tracking",
                  "Documents & reports",
                  "Workspace membership & roles",
                  "Simulated billing",
                ].map((feature) => (
                  <tr key={feature}>
                    <th scope="row">{t(feature ?? "")}</th>
                    {plans.map((plan) => (
                      <td key={plan.name}>
                        <Check size={18} aria-label={t("Included")} />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{t("Actual amount charged")}</th>
                  {plans.map((plan) => (
                    <td key={plan.name}>₹0</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <FAQ pricing />
      <FooterCTA />
    </PublicFrame>
  );
}

const enquiryTypes = [
  "Product walkthrough",
  "Team & workspace enquiry",
  "Partnership enquiry",
  "Technical support",
  "Other",
] as const;
export function ContactPage() {
  const t = useT();

  const [submitted, setSubmitted] = useState(false);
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
                {t("Ask about a feature, share a partnership idea or get help with the demo.")}
              </p>
            </div>
            <div className="v2-contact-more">
              <div className="v2-contact-points">
                <ContactChannels />
                <div>
                  <Mail aria-hidden="true" />
                  <span>
                    <strong>{t("Product & team enquiries")}</strong>
                    <small>
                      {t("Use the form to share your question with the project administrator.")}
                    </small>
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
                    <small>{t("India-focused event software · online demonstration")}</small>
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
              <div className="v2-form-success" role="status">
                <CheckCircle2 size={40} aria-hidden="true" />
                <h3>{t("Enquiry received.")}</h3>
                <p>
                  {t(
                    "Your message has been saved for the project administrator. No email confirmation has been sent.",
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
                    {t("Work email")} <span aria-hidden="true">*</span>
                    <Input
                      required
                      name="email"
                      type="email"
                      autoComplete="email"
                      maxLength={160}
                      placeholder="you@company.com"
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
                    <select name="category" defaultValue="Product walkthrough">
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
                    "Your enquiry is saved in the project database for the administrator. No email is sent. Avoid sharing confidential information.",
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
type AuthSessionData = ReturnType<typeof authClient.useSession>["data"];
export function AuthPage({ signup = false }: { signup?: boolean }) {
  return signup ? (
    <SignupAuthPage />
  ) : (
    <AuthPageForm signup={false} existingSession={null} sessionPending={false} />
  );
}
function SignupAuthPage() {
  const { data: existingSession, isPending } = authClient.useSession();
  return <AuthPageForm signup existingSession={existingSession} sessionPending={isPending} />;
}
function AuthPageForm({
  signup,
  existingSession,
  sessionPending,
}: {
  signup: boolean;
  existingSession: AuthSessionData;
  sessionPending: boolean;
}) {
  const t = useT();

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const submittingRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  function createOrganizationSlug(name: string) {
    const normalized =
      name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "utsav-workspace";
    return `${normalized}-${crypto.randomUUID().slice(0, 8)}`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || (signup && sessionPending)) return;
    submittingRef.current = true;
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const organizationName = String(formData.get("organization") ?? "").trim();

    setIsSubmitting(true);
    try {
      if (signup) {
        // If account creation worked but first-workspace creation failed, an
        // already signed-in user can retry workspace setup from this same form.
        if (!existingSession?.user) {
          const signUpResult = await authClient.signUp.email({ name, email, password });
          if (signUpResult.error) throw new Error(signUpResult.error.message);
        }

        const organizationResult = await authClient.organization.create({
          name: organizationName,
          slug: createOrganizationSlug(organizationName),
          keepCurrentActiveOrganization: false,
        });
        if (organizationResult.error || !organizationResult.data) {
          throw new Error(
            organizationResult.error?.message ??
              "Your account exists, but the workspace could not be created. Please retry.",
          );
        }

        const activeResult = await authClient.organization.setActive({
          organizationId: organizationResult.data.id,
        });
        if (activeResult.error) throw new Error(activeResult.error.message);
        queryClient.clear();
      } else {
        const signInResult = await authClient.signIn.email({ email, password });
        if (signInResult.error) throw new Error(signInResult.error.message);
        queryClient.clear();

        const account = await getCurrentUser();
        if (!account) {
          await authClient.signOut();
          throw new Error("Account unavailable.");
        }
        if (account.platformRole === "PLATFORM_ADMIN" && !account.activeOrganizationId) {
          await navigate({ to: "/admin" });
          return;
        }
        const firstOrganization =
          account.organizations.find((o) => o.id === account.activeOrganizationId) ??
          account.organizations[0];
        if (!firstOrganization) {
          // Keep the valid session: the signup page can then create the first
          // workspace without asking the user to register the same email again.
          await navigate({ to: "/signup" });
          return;
        }

        if (account.activeOrganizationId !== firstOrganization.id) {
          const activeResult = await authClient.organization.setActive({
            organizationId: firstOrganization.id,
          });
          if (activeResult.error) throw new Error(activeResult.error.message);
        }
      }

      toast.success(signup ? t("Your Utsav workspace is ready.") : t("Signed in successfully."));
      await navigate({ to: "/app" });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Authentication failed. Please try again."),
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }
  return (
    <main
      ref={mainRef}
      lang={useHindi() ? "hi" : "en"}
      className="utsav-public utsav-v2 utsav-v2-auth"
      data-public-page={signup ? "signup" : "login"}
    >
      <header className="v2-container v2-auth-heading">
        <Brand />
        <Language />
        <Link to="/" className="v2-text-link">
          {t("Back to website")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>
      <div className="v2-auth-layout">
        <section className="v2-auth-panel">
          <div>
            <Eyebrow>{signup ? t("Create your workspace") : t("Welcome back")}</Eyebrow>
            <h1>{signup ? t("Start with a clearer view.") : t("Sign in to Utsav.")}</h1>
            <p>
              {signup
                ? t("Create your own workspace for your event team.")
                : t("Continue to your event operations workspace.")}
            </p>
            <form onSubmit={handleSubmit}>
              {signup && existingSession?.user && (
                <div className="rounded-md border p-3 text-xs">
                  {t("Signed in as")} {existingSession.user.email}
                  {t(". Create another workspace or")}{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={async () => {
                      await authClient.signOut();
                    }}
                  >
                    {t("use a different account")}
                  </button>
                  .
                </div>
              )}
              {signup && !existingSession?.user && (
                <label className="block text-xs font-medium">
                  {t("Your name")}
                  <Input
                    required
                    name="name"
                    autoComplete="name"
                    placeholder={t("Full name")}
                    className="mt-2 h-11 rounded-sm"
                  />
                </label>
              )}
              {signup && (
                <label className="block text-xs font-medium">
                  {t("Organization")}
                  <Input
                    required
                    name="organization"
                    placeholder={t("Company or team")}
                    className="mt-2 h-11 rounded-sm"
                  />
                </label>
              )}
              {(!signup || !existingSession?.user) && (
                <>
                  <label className="block text-xs font-medium">
                    {t("Work email")}
                    <Input
                      required
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      className="mt-2 h-11 rounded-sm"
                    />
                  </label>
                  <div>
                    <label htmlFor="utsav-password">{t("Password")}</label>
                    <div className="relative mt-2">
                      <Input
                        required
                        type={showPassword ? "text" : "password"}
                        name="password"
                        minLength={12}
                        autoComplete={signup ? "new-password" : "current-password"}
                        placeholder={
                          signup ? t("At least 12 characters") : t("Enter your password")
                        }
                        className="h-11 rounded-sm pr-20"
                        id="utsav-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-pressed={showPassword}
                        className="absolute right-3 top-1/2 -translate-y-1/2 min-h-9 px-2 text-xs font-semibold text-muted-foreground"
                      >
                        {showPassword ? t("Hide") : t("Show")}
                      </button>
                    </div>
                  </div>
                </>
              )}
              <Button
                type="submit"
                disabled={isSubmitting || (signup && sessionPending)}
                aria-busy={isSubmitting || (signup && sessionPending)}
                className="v2-button v2-button-primary"
              >
                {isSubmitting
                  ? t("Please wait…")
                  : signup && sessionPending
                    ? t("Checking account…")
                    : signup
                      ? t("Create workspace")
                      : t("Sign in")}{" "}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {signup ? t("Already have a workspace?") : t("New to Utsav?")}{" "}
              <Link to={signup ? "/login" : "/signup"} className="font-semibold text-primary">
                {signup ? t("Sign in") : t("Create an account")}
              </Link>
            </p>
            <p className="mt-7 text-center text-xs leading-relaxed text-muted-foreground">
              {signup
                ? t("Use fictional event records and a unique password of at least 12 characters.")
                : t("Secure account access for your organization.")}
            </p>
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
              <CheckCircle2 size={20} aria-hidden="true" />{" "}
              {t("Explore all demo modules without payments")}
            </li>
          </ul>
        </aside>
      </div>
      <footer className="v2-auth-bottom">
        © {new Date().getFullYear()} {t("Utsav ·")} <Link to="/privacy">{t("Privacy")}</Link> ·{" "}
        <Link to="/terms">{t("Demo terms")}</Link>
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
