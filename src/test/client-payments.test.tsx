import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  defaultInstallments,
  demoPaymentSchema,
  paymentDate,
  paymentTotals,
  verifiedPaymentSchema,
} from "@/lib/client-payments";
import {
  checkoutPath,
  checkoutTarget,
  DemoCheckout,
  receiptHtml,
} from "@/components/eventops/client-payments";
import QRCode from "qrcode";
const mocks = vi.hoisted(() => ({ read: vi.fn(), confirm: vi.fn() }));
vi.mock("@/lib/client-payments.functions", () => ({
  getDemoCheckout: mocks.read,
  confirmDemoCheckout: mocks.confirm,
  getCustomerPaymentPlan: vi.fn(),
  getAgencyPaymentPlan: vi.fn(),
  createPaymentSchedule: vi.fn(),
  verifyManualPayment: vi.fn(),
}));
const target = { requestId: "request-1", installmentId: "installment-1" };
const item = {
  id: target.installmentId,
  position: 1,
  label: "Advance",
  amountPaise: 12000000,
  dueAt: new Date("2027-01-03"),
  demoPaidAt: null as Date | null,
  verifiedPaidAt: null as Date | null,
  verifiedMethod: null as string | null,
};
it("allocates exact paise and never counts simulation as verified payment", () => {
  for (const total of [1, 3, 100000003, 40000000])
    expect(defaultInstallments(total).reduce((x, y) => x + y.amountPaise, 0)).toBe(total);
  expect(paymentTotals([{ ...item, demoPaidAt: new Date() }])).toEqual({
    scheduled: 12000000,
    simulated: 12000000,
    verified: 0,
  });
});
it("requires explicit simulation, rejects amount and arbitrary status overrides, and validates dates", () => {
  expect(demoPaymentSchema.safeParse({ ...target, acknowledgeSimulation: false }).success).toBe(
    false,
  );
  expect(
    demoPaymentSchema.safeParse({ ...target, acknowledgeSimulation: true, amountPaise: 1 }).success,
  ).toBe(false);
  expect(
    demoPaymentSchema.safeParse({
      ...target,
      acknowledgeSimulation: true,
      verifiedPaidAt: new Date(),
    }).success,
  ).toBe(false);
  expect(
    verifiedPaymentSchema.safeParse({
      ...target,
      method: "UPI",
      reference: "ABCD",
      acknowledgeVerified: false,
    }).success,
  ).toBe(false);
  expect(paymentDate.safeParse("2027-02-31").success).toBe(false);
});
it("uses a same-origin checkout path, not a UPI transfer QR, and generates a scannable QR image", async () => {
  const path = checkoutPath(target.requestId, target.installmentId);
  expect(path).toBe("/client?checkoutRequest=request-1&checkoutInstallment=installment-1");
  expect(checkoutTarget(Object.fromEntries(new URLSearchParams(path.split("?")[1])))).toEqual(
    target,
  );
  expect(
    checkoutTarget({ demoRequest: "https://bad.example", demoInstallment: "i" }),
  ).toBeUndefined();
  expect(await QRCode.toDataURL("https://utsav-alpha-one.vercel.app" + path)).toMatch(
    /^data:image\/png;base64,/,
  );
});
it("watermarks demo receipts and escapes event information", () => {
  expect(() => receiptHtml("Event", item, true)).toThrow("not available");
  const html = receiptHtml("<script>alert(1)</script>", { ...item, demoPaidAt: new Date() }, true);
  expect(html).toContain("SIMULATED RECEIPT — NO MONEY TRANSFERRED");
  expect(html).toContain("Not proof of payment");
  expect(html).not.toContain("<script>alert(1)</script>");
  expect(html).toContain("&lt;script&gt;");
});
it("requires explicit acknowledgment before confirming, then displays demo receipt", async () => {
  let paid = false;
  mocks.read.mockImplementation(async () => ({
    title: "Test event",
    item: { ...item, demoPaidAt: paid ? new Date() : null },
    cancelled: false,
  }));
  mocks.confirm.mockImplementation(async () => {
    paid = true;
    return { title: "Test event", item: { ...item, demoPaidAt: new Date() } };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DemoCheckout target={target} userId="customer" />
    </QueryClientProvider>,
  );
  const button = await screen.findByRole("button", { name: "Complete checkout simulation" });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(await screen.findByText("Simulation completed")).toBeVisible();
  expect(screen.getByRole("button", { name: "Download receipt (simulation)" })).toBeVisible();
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalledOnce());
  expect(mocks.confirm).toHaveBeenCalledWith({ data: { ...target, acknowledgeSimulation: true } });
  client.clear();
});
