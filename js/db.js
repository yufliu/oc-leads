import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

export async function listLeads({ includeArchived = false } = {}) {
  let q = supabase.from("leads").select("*").order("created_at", { ascending: false });
  if (!includeArchived) q = q.eq("archived", false);
  return unwrap(await q);
}

export async function addLead(fields, enteredBy) {
  const row = { ...fields, entered_by: enteredBy };
  return unwrap(await supabase.from("leads").insert(row).select().single());
}

export async function updateLead(id, patch) {
  const row = { ...patch, updated_at: new Date().toISOString() };
  return unwrap(await supabase.from("leads").update(row).eq("id", id).select().single());
}

export async function listContacts() {
  return unwrap(
    await supabase.from("contacts").select("*").eq("archived", false)
      .order("next_follow_up", { ascending: true, nullsFirst: false })
  );
}

export async function addContact(fields, addedBy) {
  const row = { ...fields, added_by: addedBy };
  return unwrap(await supabase.from("contacts").insert(row).select().single());
}

export async function updateContact(id, patch) {
  const row = { ...patch, updated_at: new Date().toISOString() };
  return unwrap(await supabase.from("contacts").update(row).eq("id", id).select().single());
}
