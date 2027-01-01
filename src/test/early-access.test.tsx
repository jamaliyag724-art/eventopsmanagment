import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, screen, render } from "@testing-library/react";
import { storeBudget, readBudget, budgetNotes, discardBudget } from "@/lib/budget-draft";
import { providerFlags, notifyEnquiry } from "@/lib/notifications.server";
import { Budget, MotionChoice, Greeting } from "@/components/eventops/india";
// Public fixtures are anonymous. Keep Better Auth refresh timers out of jsdom teardown.
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false, error: null }) },
}));

const draft = () => ({
  at: Date.now(),
  eventType: "Wedding",
  guests: 150,
  total: 510000,
  city: "Surat",
  parts: [20, 30, 10, 10, 10, 5],
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  discardBudget();
  localStorage.removeItem("utsav-still");
});
it("keeps Indian grouping while replacing a budget and recalculates cost per guest", () => {
  render(<Budget />);
  const input = screen.getByLabelText("Total budget (₹)");
  expect(input).toHaveValue("10,00,000");
  fireEvent.change(input, { target: { value: "487500" } });
  expect(input).toHaveValue("4,87,500");
  fireEvent.change(screen.getByLabelText("Guests"), { target: { value: "125" } });
  expect(screen.getByText("₹3,900 per guest")).toBeVisible();
});
it("imports a short-lived draft and supports explicit discard", () => {
  const item = draft();
  expect(storeBudget(item)).toBe(true);
  expect(readBudget()).toEqual(item);
  expect(budgetNotes(readBudget()!)).toContain("Unallocated 15%");
  discardBudget();
  expect(readBudget()).toBeNull();
});
it("rejects expired or corrupt browser data", () => {
  storeBudget({ ...draft(), at: Date.now() - 1800001 });
  expect(readBudget()).toBeNull();
  sessionStorage.setItem("utsav-budget-v5", "broken");
  expect(readBudget()).toBeNull();
});
it("rejects excessive budgets and percentages", () => {
  expect(storeBudget({ ...draft(), parts: [100, 20, 0, 0, 0, 0] })).toBe(false);
  expect(storeBudget({ ...draft(), total: 1000000000 })).toBe(false);
  expect(storeBudget({ ...draft(), guests: 0 })).toBe(false);
});
it("respects the visitor's autoplay preference", () => {
  vi.useFakeTimers();
  render(
    <>
      <Greeting />
      <MotionChoice />
    </>,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  act(() => {
    vi.advanceTimersByTime(6000);
  });
  expect(screen.getByText("नमस्ते")).toBeVisible();
  fireEvent.click(screen.getByRole("checkbox"));
  act(() => {
    vi.advanceTimersByTime(6000);
  });
  expect(screen.getByText("வணக்கம்")).toBeVisible();
});
it("keeps unconfigured mail and Google off", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  expect(providerFlags()).toMatchObject({ mail: false, google: false });
  await notifyEnquiry("visitor@example.test");
  expect(send).not.toHaveBeenCalled();
});
function configure() {
  vi.stubEnv("RESEND_API_KEY", "private-key");
  vi.stubEnv("UTSAV_MAIL_FROM", "sender@example.test");
  vi.stubEnv("UTSAV_ENQUIRY_TO", "admin@example.test");
  vi.stubEnv("UTSAV_ENQUIRY_RECEIPTS", "false");
}
it("sends an admin alert without disclosing the visitor's address", async () => {
  configure();
  const send = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", send);
  await notifyEnquiry("visitor@example.test");
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]![1].body).not.toContain("visitor@example.test");
  expect(send.mock.calls[0]![1].body).toContain("admin@example.test");
  expect(JSON.stringify(providerFlags())).not.toContain("private-key");
});
it("keeps a saved enquiry successful if optional delivery fails", async () => {
  configure();
  vi.stubEnv("UTSAV_ENQUIRY_RECEIPTS", "true");
  const send = vi.fn().mockResolvedValue({ ok: false });
  vi.stubGlobal("fetch", send);
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  await expect(notifyEnquiry("visitor@example.test")).resolves.toBeUndefined();
  expect(send).toHaveBeenCalledTimes(2);
  expect(log).toHaveBeenCalledOnce();
});
