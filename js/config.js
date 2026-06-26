// Supabase project credentials (see README.md). The publishable/anon key is
// safe to ship publicly; access is governed by the RLS policies in schema.sql.
export const SUPABASE_URL = "https://ffsqgdcjksfvbsnodqnz.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_9enC6iyFN8InLHEy2RXo7g_ewWDYDHl";

// Shared passcode for the People / Outreach page.
export const PEOPLE_PIN = "MTR";

// Names offered in the "who are you" prompt (free-type also allowed).
export const TEAM = ["Yu"];

// Dropdown option lists (single source of truth for the UI).
export const LEAD_STATUS = ["New", "Sourcing", "Submitted", "Placed", "Lost"];
export const WHO_PAYS = ["Insurer", "Employer", "Tenant", "Unknown"];
export const LEAD_SOURCE = ["Insurance", "Corporate/relo", "Referral", "Other"];
export const LEAD_TYPE = ["Insurance housing", "Corporate", "Travel nurse", "Other"];
export const PRIORITY = ["Hot", "Warm", "Cold"];
export const BUDGET_PERIOD = ["per month", "total"];

export const CONTACT_TYPE = [
  "Inventory source", "Referral partner", "Vendor",
  "Industry/high-level", "Other",
];
export const RELATIONSHIP_TIER = ["Outreach", "Keep warm"];
export const OUTREACH_STATUS = [
  "To contact", "Reached out", "In talks", "Active partner", "Dead",
];
