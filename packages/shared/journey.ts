import { z } from "zod";

// Only fixed portal choices can enter the call-start prompt. Text fields,
// declarations, identity data, and amounts never belong in this object.
export const years = ["2026-27", "2025-26", "2024-25", "2023-24"] as const;
export const modes = ["Online", "Offline"] as const;
export const statuses = ["Individual", "HUF", "Others"] as const;
export const forms = ["ITR-1", "ITR-2", "ITR-3", "ITR-4"] as const;
export const reasons = [
  "Income above the basic exemption limit",
  "Conditions under the seventh proviso to section 139(1)",
  "Others",
] as const;
export const conditions = [
  "Current account deposits",
  "Foreign travel expenditure",
  "Electricity expenditure",
  "Other prescribed condition",
] as const;
export const jobs = [
  "Others",
  "Central Government",
  "State Government",
  "Public Sector Undertaking",
  "Pensioner",
] as const;
export const sectionNames = [
  "Personal Information",
  "Gross Total Income",
  "Total Deductions",
  "Tax Paid",
  "Total Tax Liability",
] as const;
export const pages = [
  "Dashboard",
  "Filing preferences",
  "Income Tax Return",
  "Select Status",
  "Choose ITR Form",
  "ITR-1 (Sahaj)",
  "Reason for filing",
  "Return Summary",
  ...sectionNames,
  "Review return",
  "Practice complete",
] as const;
export const menus: Record<string, string[]> = {
  "e-File": [
    "Income Tax Returns",
    "Income Tax Forms",
    "e-Pay Tax",
    "Submit Tax Evasion Petition",
  ],
  "Authorised Partners": [
    "My Chartered Accountant",
    "My ERI",
    "Authorise another person",
  ],
  Services: [
    "Refund Reissue",
    "Rectification",
    "My Bank Account",
    "Generate EVC",
    "Know Your AO",
    "Tax Credit Mismatch",
    "View Notices and Orders",
  ],
  "Pending Actions": [
    "Worklist",
    "e-Proceedings",
    "Response to Outstanding Demand",
    "Compliance Portal",
    "Reporting Portal",
  ],
  Grievances: ["Submit Grievance", "View Grievance Status"],
  Help: [
    "How to file ITR-1",
    "Voice assistance",
    "Frequently Asked Questions",
    "Contact Us",
  ],
};
export const submenus: Record<string, string[]> = {
  "Income Tax Returns": [
    "File Income Tax Return",
    "View Filed Returns",
    "e-Verify Return",
    "View Form 26AS / Form 168",
    "Download Pre-Filled Data",
    "View Annual Information Statement (AIS)",
  ],
  "Income Tax Forms": ["File Income Tax Forms", "View Filed Forms"],
};
const serviceNames = [
  ...Object.values(menus).flat(),
  ...Object.values(submenus).flat(),
  "AIS",
  "Language",
  "My Profile",
  "Contact Details",
  "Bank Account",
  "Link Aadhaar to PAN",
  "Secure Your Account",
  "Income & Tax Estimator",
  "Tax Calendar",
  "Annual Information Statement",
  "View Form 26AS",
  "Know Your AO",
];
export const Journey = z
  .object({
    screen: z.enum([...pages, ...serviceNames]),
    selections: z
      .object({
        assessment_year: z.enum(years).optional(),
        filing_mode: z.enum(modes).optional(),
        taxpayer_status: z.enum(statuses).optional(),
        itr_form: z.enum(forms).optional(),
        filing_reason: z.enum(reasons).optional(),
        condition: z.enum(conditions).optional(),
        employment: z.enum(jobs).optional(),
      })
      .strict(),
    preselected: z
      .array(z.enum(["assessment_year", "taxpayer_status", "employment"]))
      .max(3),
    confirmed_sections: z.array(z.enum(sectionNames)).max(5),
    draft: z
      .object({ assessment_year: z.enum(years), last_step: z.enum(pages) })
      .strict()
      .optional(),
    completed: z.boolean(),
    awaiting_draft_discard: z.boolean().optional(),
  })
  .strict();
export type Journey = z.infer<typeof Journey>;
