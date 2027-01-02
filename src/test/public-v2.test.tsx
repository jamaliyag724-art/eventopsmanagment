import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AnchorHTMLAttributes } from "react";

// Public fixtures are anonymous. Keep Better Auth refresh timers out of jsdom teardown.
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false, error: null }) },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ to, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
      <a {...props} href={to} />
    ),
  };
});
vi.mock("@/lib/project.functions", () => ({ submitContactEnquiry: vi.fn() }));

import { ProductPreview } from "@/components/eventops/public-product-preview";
import { ContactPage, PricingPage, PublicContentPage } from "@/components/eventops/public-site";
import { LegalPage } from "@/components/eventops/legal-page";
import { submitContactEnquiry } from "@/lib/project.functions";

describe("Public V2 experience", () => {
  beforeEach(() => vi.clearAllMocks());
  it("keeps the sample walkthrough interactive and clearly non-live", () => {
    render(<ProductPreview />);
    expect(screen.getByText("Sample data")).toBeInTheDocument();
    const nav = screen.getByRole("group", { name: "Product preview views" });
    expect(within(nav).getByRole("button", { name: "Overview" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(nav).getByRole("button", { name: "Finance" }));
    expect(screen.getByText("Expense overview")).toBeInTheDocument();
    expect(screen.getByText("₹90K")).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole("button", { name: "Documents" }));
    expect(screen.getByText("Budget.xlsx")).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole("button", { name: "Planning" }));
    expect(screen.getByText("Run of show & tasks")).toBeInTheDocument();
  });
  it("updates the suggested solution when selecting an event type", () => {
    render(<PublicContentPage page="solutions" />);
    const group = screen.getByRole("group", { name: "Event solution types" });
    const wedding = within(group).getByRole("button", { name: /Weddings & celebrations/ });
    fireEvent.click(wedding);
    expect(wedding).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Weddings & celebrations" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("article")).getByText("Photography & videography"),
    ).toBeInTheDocument();
  });
  it("offers a per-event estimate and quotation rather than subscription plans", () => {
    render(<PricingPage />);
    expect(screen.getByRole("heading", { name: "Every event is different." })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request a quotation with this budget" }),
    ).toBeVisible();
    expect(
      screen.queryByText(/Available today|Join the Team|Join the Studio|Yearly|early access/i),
    ).toBeNull();
    expect(screen.getByRole("link", { name: "Request a quotation" })).toHaveAttribute(
      "href",
      "/client?signup=1",
    );
  });
  it("sends a categorized enquiry through the existing validated API", async () => {
    vi.mocked(submitContactEnquiry).mockResolvedValue({ success: true });
    render(<ContactPage />);
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: "Sample User" } });
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: "sample@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Enquiry type"), {
      target: { value: "Existing event support" },
    });
    fireEvent.change(screen.getByLabelText(/Your message/), {
      target: { value: "Please show the event workflow." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    await waitFor(() =>
      expect(submitContactEnquiry).toHaveBeenCalledWith({
        data: {
          name: "Sample User",
          email: "sample@example.com",
          company: "",
          phone: "",
          message: "[Existing event support] Please show the event workflow.",
          website: "",
        },
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Enquiry received.");
  });
  it("shows a useful error without pretending a failed enquiry was saved", async () => {
    vi.mocked(submitContactEnquiry).mockRejectedValue(new Error("network"));
    render(<ContactPage />);
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: "Sample User" } });
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: "sample@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Your message/), {
      target: { value: "Please show the event workflow." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not submit enquiry");
    expect(screen.queryByText("Enquiry received.")).not.toBeInTheDocument();
  });
  it("retains legal content and exposes working section navigation", () => {
    render(<LegalPage kind="privacy" />);
    const nav = screen.getByRole("navigation", { name: "On this page" });
    expect(within(nav).getByRole("link", { name: "Account and workspace data" })).toHaveAttribute(
      "href",
      "#section-1",
    );
    expect(document.getElementById("section-1")).toHaveTextContent("PostgreSQL");
  });
});

it("walks visitors through four steps and resets the sample on completion", () => {
  render(<ProductPreview />);
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  click("Take a guided tour");
  expect(screen.getByText("1 / 4 · Overview")).toBeInTheDocument();
  click("Next");
  click("Next");
  expect(screen.getByText("Expense overview")).toBeInTheDocument();
  click("Back");
  expect(screen.getByText("2 / 4 · Planning")).toBeInTheDocument();
  click("Next");
  click("Next");
  click("Finish tour");
  expect(screen.getByRole("button", { name: "Overview" })).toHaveAttribute("aria-pressed", "true");
});
it("does not publish unconfigured contact channels", () => {
  vi.stubEnv("VITE_UTSAV_PUBLIC_PHONE", "");
  vi.stubEnv("VITE_UTSAV_PUBLIC_WHATSAPP", "");
  try {
    const { container } = render(<ContactPage />);
    expect(container.querySelector('a[href^="tel:"],a[href^="https://wa.me/"]')).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});

it("explains the managed journey without showing staff screens to public visitors", () => {
  render(<PublicContentPage page="features" />);
  expect(screen.getByText("Share your event brief")).toBeVisible();
  expect(screen.getByText("Review your quotation")).toBeVisible();
  expect(screen.queryByRole("group", { name: "Workspace screens" })).toBeNull();
});
it("legacy plan links open a general event enquiry without a subscription", () => {
  history.replaceState(null, "", "/contact?plan=Team");
  try {
    render(<ContactPage />);
    expect(screen.getByLabelText("Enquiry type")).toHaveValue("Event enquiry");
    expect(screen.getByLabelText(/Your message/)).toHaveValue("");
  } finally {
    history.replaceState(null, "", "/");
  }
});
