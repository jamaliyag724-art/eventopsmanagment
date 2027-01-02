import { allocateBudget, budgetNotes } from "@/lib/budget-draft";
import { afterEach, expect, it, vi } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
const state = vi.hoisted(() => ({
  data: null as null | { user: { email: string } },
  isPending: false,
  error: null as null | Error,
  refetch: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { useSession: () => state } }));
vi.mock("@/lib/access.functions", () => ({
  accessOptions: async () => ({ google: false, verify: false, mail: true }),
}));
vi.mock("@/lib/project.functions", () => ({ submitContactEnquiry: vi.fn() }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({
    to,
    search,
    hash,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    to: string;
    search?: Record<string, string>;
    hash?: string;
  }) => (
    <a
      {...props}
      href={to + (search ? "?" + new URLSearchParams(search) : "") + (hash ? "#" + hash : "")}
    />
  ),
}));
import {
  AuthPage,
  ContactPage,
  PublicContentPage,
  PublicFooter,
} from "@/components/eventops/public-site";
import { ProductPreview } from "@/components/eventops/public-product-preview";
import { Budget } from "@/components/eventops/india";
import { parseEvent } from "@/components/eventops/event-workflows";
import { submitContactEnquiry } from "@/lib/project.functions";

afterEach(() => {
  Object.assign(state, { data: null, isPending: false, error: null });
  history.replaceState(null, "", "/");
  localStorage.removeItem("utsav-still");
  localStorage.removeItem("utsav-language");
  vi.clearAllMocks();
});
it("keeps signup visible and preserves typing while the session loads", async () => {
  state.isPending = true;
  const { rerender } = render(<AuthPage signup />);
  const name = screen.getByLabelText("Your name");
  fireEvent.change(name, { target: { value: "Sample Planner" } });
  const submit = screen.getByRole("button", { name: "Create an account" });
  expect(submit).toBeDisabled();
  expect(screen.queryByText("Checking account…")).toBeNull();
  state.isPending = false;
  rerender(<AuthPage signup />);
  await waitFor(() => expect(submit).toBeEnabled());
  expect(name).toHaveValue("Sample Planner");
});
it("retries session failures and offers existing accounts a workspace", async () => {
  state.error = new Error("offline");
  const { rerender } = render(<AuthPage signup />);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(state.refetch).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Create an account" })).toBeDisabled();
  state.error = null;
  state.data = { user: { email: "team@example.com" } };
  rerender(<AuthPage signup />);
  expect(screen.getByRole("link", { name: "Continue to account" })).toHaveAttribute(
    "href",
    "/login?continue=1",
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Create workspace" })).toBeEnabled(),
  );
  expect(screen.queryByLabelText("Password")).toBeNull();
});
it("keeps automatic suggestions in sync and preserves manually written enquiries", () => {
  history.replaceState(null, "", "/contact?plan=Team");
  render(<ContactPage />);
  const input = screen.getByLabelText(/Your message/) as HTMLTextAreaElement;
  const category = screen.getByLabelText("Enquiry type");
  const change = (value: string) => fireEvent.change(category, { target: { value } });
  change("Studio waitlist");
  expect(input.value).toContain("Studio waitlist");
  change("Other");
  expect(input.value).toBe("");
  act(() => {
    localStorage.setItem("utsav-language", "hi");
    window.dispatchEvent(new Event("utsav-lang"));
  });
  change("Team waitlist");
  expect(input.value).toContain("Team की प्रतीक्षा सूची");
  fireEvent.change(input, { target: { value: "We plan festivals." } });
  change("Studio waitlist");
  expect(input.value).toBe("We plan festivals.");
});
it("guards duplicate enquiries and focuses the confirmation", async () => {
  let completeSubmission!: () => void;
  const submission = new Promise<Awaited<ReturnType<typeof submitContactEnquiry>>>((resolve) => {
    completeSubmission = () => resolve({ success: true });
  });
  vi.mocked(submitContactEnquiry).mockReturnValueOnce(submission);
  const { container } = render(<ContactPage />);
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: "Sample Planner" } });
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "planner@example.com" } });
  fireEvent.change(screen.getByLabelText(/Your message/), {
    target: { value: "Plan a festival." },
  });
  const form = container.querySelector("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(submitContactEnquiry).toHaveBeenCalledOnce();
  expect(form).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("status")).toBeNull();
  await act(async () => {
    completeSubmission();
    await submission;
  });
  await waitFor(() => expect(screen.getByRole("status")).toHaveFocus());
  expect(form).toHaveAttribute("aria-busy", "false");
  expect(submitContactEnquiry).toHaveBeenCalledOnce();
});
it("keeps completed work in Planning and out of Next up", () => {
  render(<ProductPreview />);
  expect(screen.queryByText("Finalize run of show")).toBeNull();
  expect(screen.getByText("Approve stage layout")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Planning" }));
  expect(screen.getByText("Finalize run of show")).toBeVisible();
});
it("uses named preview actions with focus and consistent sample data", () => {
  const { container } = render(<PublicContentPage page="features" />);
  const buttons = screen.getAllByRole("button", { name: /View preview/ });
  expect(buttons).toHaveLength(4);
  const section = container.querySelector("#workspace-screens")!;
  Object.defineProperty(section, "scrollIntoView", { value: vi.fn() });
  fireEvent.click(screen.getByRole("button", { name: /View preview.*Planning/ }));
  expect(screen.getByRole("button", { name: "Planning" })).toHaveFocus();
  const blocked = container.querySelector('[data-stage="Blocked"]')!;
  for (const part of ["Ananya", "Confirm stage layout", "Waiting for venue approval"])
    expect(blocked).toHaveTextContent(part);
  fireEvent.click(screen.getByRole("button", { name: /View preview.*Vendors/ }));
  const suppliers = screen.getByRole("table", { name: "Vendors" });
  expect(suppliers).toHaveTextContent("Tara Rao");
  expect(suppliers).toHaveTextContent("Preferred");
  expect(suppliers.textContent?.match(/@example.com/g)).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "Finance" }));
  expect(screen.getByText(/Recorded expenses/)).toHaveTextContent("₹2,52,000");
  expect(
    new Set(
      [...container.querySelectorAll("tbody tr")].map((tr) => tr.firstElementChild?.textContent),
    ).size,
  ).toBe(4);
});
it("keeps autoplay in preferences and persists the choice", () => {
  render(<PublicFooter />);
  const check = screen.getByRole("checkbox", { name: "Disable autoplay" });
  expect(check.closest(".u51-preferences")).toHaveTextContent("Preferences");
  fireEvent.click(check);
  expect(localStorage.getItem("utsav-still")).toBe("yes");
  expect(check).toBeChecked();
});
it("keeps city separate from the per-guest calculation", () => {
  render(<Budget />);
  expect(screen.getAllByRole("slider")).toHaveLength(6);
  fireEvent.change(screen.getByPlaceholderText("e.g. Ahmedabad"), { target: { value: "Rajkot" } });
  expect(screen.getByText("₹4,000 per guest")).toBeVisible();
});
it("only accepts supported event keys", () => {
  expect(parseEvent("wedding")).toBe("wedding");
  for (const value of ["unknown", false, ["venue"], null, 1])
    expect(parseEvent(value)).toBeUndefined();
});

it("carries exact rupee amounts into review even with uneven rounding", () => {
  const parts = [30, 25, 15, 10, 12, 8];
  const { rows, remaining } = allocateBudget(1000003, parts);
  expect(rows.reduce((sum, row) => sum + row.amount, remaining)).toBe(1000003);
  const notes = budgetNotes({
    total: 1000000,
    parts,
    city: "Rajkot",
    eventType: "Festival",
    guests: 250,
    at: Date.now(),
  });
  expect(notes).toContain("Venue 30% (₹3,00,000)");
  expect(notes).toContain("Travel 8% (₹80,000)");
});
