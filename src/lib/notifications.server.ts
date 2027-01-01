export function providerFlags() {
  const env = process.env;
  return {
    mail: Boolean(env["RESEND_API_KEY"]?.trim() && env["UTSAV_MAIL_FROM"]?.trim()),
    google: Boolean(env["GOOGLE_CLIENT_ID"]?.trim() && env["GOOGLE_CLIENT_SECRET"]?.trim()),
    verify: env["UTSAV_REQUIRE_VERIFICATION"] === "true",
  };
}
export async function deliver(to: string, subject: string, text: string) {
  if (!providerFlags().mail) throw new Error("Mail delivery unavailable");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env["RESEND_API_KEY"],
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env["UTSAV_MAIL_FROM"], to: [to], subject, text }),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error("Mail delivery failed");
}
export async function notifyEnquiry(email: string) {
  if (!providerFlags().mail) return;
  const inbox = process.env["UTSAV_ENQUIRY_TO"]?.trim();
  const jobs = [];
  if (inbox)
    jobs.push(
      deliver(
        inbox,
        "Utsav • New enquiry",
        "Open the Enquiries section in your Utsav administration panel to review a new message.",
      ),
    );
  if (process.env["UTSAV_ENQUIRY_RECEIPTS"] === "true")
    jobs.push(
      deliver(
        email,
        "Utsav • Enquiry received",
        "We received a message through the Utsav contact form. If you did not send it, you can ignore this email.",
      ),
    );
  const outcomes = await Promise.allSettled(jobs);
  if (outcomes.some((r) => r.status === "rejected"))
    console.warn("Enquiry saved. Notification delivery failed.");
}
