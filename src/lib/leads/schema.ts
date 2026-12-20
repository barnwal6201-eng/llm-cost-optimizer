import { z } from "zod";

export const REPORT_ID_REGEX = /^[A-Za-z0-9_-]{10,64}$/;

export const LeadInputSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .max(254, "Email address must be 254 characters or fewer.")
      .email("Please enter a valid email address."),
    reportId: z
      .string()
      .trim()
      .regex(REPORT_ID_REGEX, "Invalid report ID.")
      .optional(),
  })
  .strict();

export type LeadInput = z.infer<typeof LeadInputSchema>;
