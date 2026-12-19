"use client";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export type Profile = { id: string; name: string; role: "admin" | "sales" };

export type Contact = {
  id: string;
  name: string;
  organization: string;
  mobile: string;
  email: string;
  city: string;
  source: string;
  remarks: string;
  createdAt: string;
  assignedTo: string | null; // profile id
};
export type ContactInput = Omit<Contact, "id" | "createdAt" | "assignedTo">;

export type FollowStatus = "Pending" | "Done" | "Cancelled";
export type FollowUp = {
  id: string;
  contactId: string;
  date: string; // yyyy-mm-dd
  mode: string;
  notes: string;
  status: FollowStatus;
};

export type ClientInput = {
  collegeName: string; contactPerson: string; address: string; country: string; state: string;
  city: string; pinCode: string; regMobile: string; whatsapp: string; phone: string;
  email: string; otherEmail: string; gstn: string; assignedUser: string | null; remarks: string;
};

type State = {
  ready: boolean;
  error: string | null;
  me: Profile | null;
  users: Profile[];
  contacts: Contact[];
  followUps: FollowUp[];
};

const EMPTY: State = { ready: false, error: null, me: null, users: [], contacts: [], followUps: [] };
let cache: State = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  cache = next;
  listeners.forEach((l) => l());
}

async function refresh() {
  const db = createClient();
  try {
    const [{ data: auth }, profiles, contacts, followUps] = await Promise.all([
      db.auth.getUser(),
      db.from("profiles").select("id, full_name, role").order("full_name"),
      db.from("contacts").select("*").order("created_at", { ascending: false }),
      db.from("follow_ups").select("*").order("due_date"),
    ]);
    const failed = profiles.error ?? contacts.error ?? followUps.error;
    if (failed) throw failed;

    const users: Profile[] = (profiles.data ?? []).map((p) => ({ id: p.id, name: p.full_name || "Unnamed", role: p.role }));
    set({
      ready: true,
      error: null,
      users,
      me: users.find((u) => u.id === auth.user?.id) ?? null,
      contacts: (contacts.data ?? []).map((c) => ({
        id: c.id, name: c.name, organization: c.organization, mobile: c.mobile, email: c.email,
        city: c.city, source: c.source, remarks: c.remarks, createdAt: c.created_at, assignedTo: c.assigned_to,
      })),
      followUps: (followUps.data ?? []).map((f) => ({
        id: f.id, contactId: f.contact_id, date: f.due_date, mode: f.mode, notes: f.notes, status: f.status,
      })),
    });
  } catch (e) {
    set({ ...cache, ready: true, error: e instanceof Error ? e.message : "Could not load data" });
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useCrm(): State {
  useEffect(() => {
    if (!started) { started = true; refresh(); }
  }, []);
  return useSyncExternalStore(subscribe, () => cache, () => EMPTY);
}

/** Forget everything (call on sign-out so the next user never sees stale data). */
export function resetCrm() {
  started = false;
  set(EMPTY);
}

type Result = { error: { message: string } | null };
async function write(p: PromiseLike<Result>) {
  const { error } = await p;
  if (error) throw new Error(error.message);
  await refresh();
}

const db = () => createClient();

export const crm = {
  addContact: (c: ContactInput) => write(db().from("contacts").insert(c)),
  updateContact: (id: string, c: ContactInput) => write(db().from("contacts").update(c).eq("id", id)),
  deleteContact: (id: string) => write(db().from("contacts").delete().eq("id", id)),
  assignContacts: (ids: string[], userId: string) =>
    write(db().from("contacts").update({ assigned_to: userId }).in("id", ids)),
  addFollowUp: (f: Omit<FollowUp, "id">) =>
    write(db().from("follow_ups").insert({ contact_id: f.contactId, due_date: f.date, mode: f.mode, notes: f.notes, status: f.status })),
  setFollowUpStatus: (id: string, status: FollowStatus) => write(db().from("follow_ups").update({ status }).eq("id", id)),
  deleteFollowUp: (id: string) => write(db().from("follow_ups").delete().eq("id", id)),
  async addClient(c: ClientInput) {
    const { error } = await db().from("clients").insert({
      college_name: c.collegeName, contact_person: c.contactPerson, address: c.address, country: c.country,
      state: c.state, city: c.city, pin_code: c.pinCode, reg_mobile: c.regMobile, whatsapp: c.whatsapp,
      phone: c.phone, email: c.email, other_email: c.otherEmail, gstn: c.gstn,
      assigned_user: c.assignedUser, remarks: c.remarks,
    });
    if (error) throw new Error(error.message);
  },
};

/** Run a write, toast the outcome, and tell the caller whether it worked. */
export async function act(fn: () => Promise<unknown>, success?: string) {
  try {
    await fn();
    if (success) toast.success(success);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Something went wrong");
    return false;
  }
}

/** Today's date as yyyy-mm-dd in the user's local timezone. */
export function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
