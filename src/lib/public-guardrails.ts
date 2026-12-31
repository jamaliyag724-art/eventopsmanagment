import { z } from "zod";

export const CONTACT_EMAIL_HOURLY_CAP = 3;
export const CONTACT_GLOBAL_HOURLY_CAP = 40;
export const TRAFFIC_PATH_DAILY_CAP = 5000;

export const contactEnquirySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z
      .string()
      .trim()
      .email()
      .max(160)
      .transform((value) => value.toLowerCase()),
    company: z.string().trim().max(160),
    phone: z.string().trim().max(40),
    message: z.string().trim().min(5).max(2000),
    website: z.string().max(160).optional().default(""),
  })
  .strict();
