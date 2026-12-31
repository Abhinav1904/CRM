"use client";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export type Profile = { id: string; name: string; role: "admin" | "sales" };

export type Lookup = { id: string; name: string };
export type City = { id: string; state_id: string | null; name: string };
export type SubCategory = { id: string; contact_type_id: string; name: string };

export const CONVERSATION_TYPES = ["Positive", "Moderate", "Negative", "Client"] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];

export type College = {
  id: string;
  contact_type_id: string | null;
  sub_category_id: string | null;
  college_type_id: string | null;
  name: string;
  mobile: string;
  phone: string;
  email: string;
  state_id: string | null;
  city_id: string | null;
  address: string;
  remarks: string;
  conversation_type: ConversationType | null;
  next_follow_up: string | null;
  client_id: string | null;
  created_by: string;
  created_at: string;
};
export type CollegeInput = Omit<College, "id" | "created_by" | "created_at" | "conversation_type" | "next_follow_up" | "client_id">;

export type Allotment = { id: string; user_id: string; state_id: string; college_type_id: string };
export type Call = {
  id: string; college_id: string; call_date: string; conversation_type: ConversationType;
  conversation: string; next_follow_up: string | null; created_by: string; created_at: string;
};

export type Client = {
  id: string; college_name: string; contact_person: string; address: string; country: string; state: string;
  city: string; pin_code: string; reg_mobile: string; whatsapp: string; phone: string; email: string;
  other_email: string; gstn: string; assigned_user: string | null; remarks: string;
  college_id: string | null; created_by: string; created_at: string;
};
export type ClientInput = {
  collegeName: string; contactPerson: string; address: string; country: string; state: string;
  city: string; pinCode: string; regMobile: string; whatsapp: string; phone: string;
  email: string; otherEmail: string; gstn: string; assignedUser: string | null; remarks: string;
  collegeId?: string | null;
};

export type Journal = { id: string; name: string; issue: string; company_name: string };

export const SUBSCRIPTION_TYPES = ["Print + Online", "Online", "Print"] as const;
export type SubscriptionType = (typeof SUBSCRIPTION_TYPES)[number];
export const PROFORMA_STATUSES = ["Draft", "Sent", "Approved", "Rejected", "Converted"] as const;

export type DocItem = { item_name: string; quantity: number; frequency: string; hsn_code: string; amount: number };
export type DocHeader = {
  client_id: string; billing_address: string; gstn: string; subscription_type: SubscriptionType;
  period_from: string; period_to: string; due_date: string | null; discount: number; gst_percent: number; grand_total: number;
};
export type Proforma = DocHeader & {
  id: string; proforma_no: string; doc_date: string; status: string; invoice_id: string | null; created_by: string; created_at: string;
};
export type Invoice = DocHeader & {
  id: string; invoice_no: string; proforma_id: string | null; invoice_date: string; created_by: string; created_at: string;
  amount_received: number; due: number; status: "Unpaid" | "Partial" | "Paid" | "Cancelled";
  cancelled_at: string | null; cancel_reason: string;
};
export const DISPATCH_STATUSES = ["Pending Dispatch", "In Transit", "Delivered", "Delivery Failed", "Returned"] as const;
export type DispatchStatus = (typeof DISPATCH_STATUSES)[number];
export type Dispatch = {
  id: string; client_id: string; invoice_id: string | null; description: string; courier: string; tracking_no: string;
  status: DispatchStatus; dispatched_on: string | null; delivered_on: string | null; remarks: string; created_by: string; created_at: string;
};
export type Payment = { id: string; invoice_id: string; receiving_date: string; utr_ref: string; amount_received: number; created_at: string };

type State = {
  ready: boolean;
  error: string | null;
  me: Profile | null;
  users: Profile[];
  clients: Client[];
  states: Lookup[];
  cities: City[];
  collegeTypes: Lookup[];
  contactTypes: Lookup[];
  subCategories: SubCategory[];
  colleges: College[];
  allotments: Allotment[];
  calls: Call[];
  journals: Journal[];
  proformas: Proforma[];
  invoices: Invoice[];
  payments: Payment[];
  dispatches: Dispatch[];
};

const EMPTY: State = {
  ready: false, error: null, me: null, users: [], clients: [], states: [], cities: [], collegeTypes: [],
  contactTypes: [], subCategories: [], colleges: [], allotments: [], calls: [], journals: [],
  proformas: [], invoices: [], payments: [], dispatches: [],
};
let cache: State = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  cache = next;
  listeners.forEach((l) => l());
}

const num = <T extends Record<string, unknown>>(r: T, keys: string[]) => {
  const o: Record<string, unknown> = { ...r };
  keys.forEach((k) => { if (k in o) o[k] = Number(o[k]); });
  return o as T;
};
const MONEY = ["discount", "gst_percent", "grand_total", "amount_received", "due"];

async function refresh() {
  const db = createClient();
  try {
    const q = (t: string, order?: string, asc = true) => {
      const s = db.from(t).select("*");
      return order ? s.order(order, { ascending: asc }) : s;
    };
    const [auth, profiles, clients, states, cities, collegeTypes, contactTypes, subCategories, colleges,
      allotments, calls, journals, proformas, invoices, payments, dispatches] = await Promise.all([
      db.auth.getUser(),
      db.from("profiles").select("id, full_name, role").order("full_name"),
      q("clients", "created_at", false),
      q("states", "name"),
      q("cities", "name"),
      q("college_types", "name"),
      q("contact_types", "name"),
      q("sub_categories", "name"),
      q("colleges", "created_at", false),
      q("state_allotments", "created_at"),
      q("call_history", "created_at", false),
      q("journals", "name"),
      q("proforma_invoices", "created_at", false),
      q("invoice_summary", "created_at", false),
      q("payments", "created_at", false),
      q("dispatches", "created_at", false),
    ]);
    const failed = [profiles, clients, states, cities, collegeTypes, contactTypes, subCategories, colleges,
      allotments, calls, journals, proformas, invoices, payments, dispatches].find((r) => r.error)?.error;
    if (failed) throw failed;

    const users: Profile[] = (profiles.data ?? []).map((p) => ({ id: p.id, name: p.full_name || "Unnamed", role: p.role }));
    set({
      ready: true,
      error: null,
      users,
      me: users.find((u) => u.id === auth.data.user?.id) ?? null,
      clients: (clients.data ?? []) as Client[],
      states: (states.data ?? []) as Lookup[],
      cities: (cities.data ?? []) as City[],
      collegeTypes: (collegeTypes.data ?? []) as Lookup[],
      contactTypes: (contactTypes.data ?? []) as Lookup[],
      subCategories: (subCategories.data ?? []) as SubCategory[],
      colleges: (colleges.data ?? []) as College[],
      allotments: (allotments.data ?? []) as Allotment[],
      calls: (calls.data ?? []) as Call[],
      journals: (journals.data ?? []) as Journal[],
      proformas: (proformas.data ?? []).map((r) => num(r, MONEY)) as Proforma[],
      invoices: (invoices.data ?? []).map((r) => num(r, MONEY)) as Invoice[],
      payments: (payments.data ?? []).map((r) => num(r, ["amount_received"])) as Payment[],
      dispatches: (dispatches.data ?? []) as Dispatch[],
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
function check(r: { error: { message: string } | null }) {
  if (r.error) throw new Error(r.error.message);
}

const db = () => createClient();
const nz = (s: string | null | undefined) => (s ? s : null);

const clientRow = (c: ClientInput) => ({
  college_name: c.collegeName, contact_person: c.contactPerson, address: c.address, country: c.country,
  state: c.state, city: c.city, pin_code: c.pinCode, reg_mobile: c.regMobile, whatsapp: c.whatsapp,
  phone: c.phone, email: c.email, other_email: c.otherEmail, gstn: c.gstn,
  assigned_user: c.assignedUser, remarks: c.remarks,
});

const itemRows = (parent: Record<string, string>, items: DocItem[]) =>
  items.filter((i) => i.item_name.trim()).map((i) => ({ ...parent, ...i }));

export const crm = {
  refresh,

  // ── lookups ──
  async addCity(stateId: string, name: string) {
    const { data, error } = await db().from("cities").insert({ state_id: stateId, name: name.trim() }).select("id").single();
    if (error) throw new Error(error.code === "23505" ? "That city already exists" : error.message);
    await refresh();
    return data.id as string;
  },

  // ── colleges (CRM) ──
  async addCollege(c: CollegeInput) {
    const { data, error } = await db().from("colleges").insert(c).select("id").single();
    if (error) throw new Error(error.message);
    await refresh();
    return data.id as string;
  },
  updateCollege: (id: string, c: Partial<CollegeInput>) => write(db().from("colleges").update(c).eq("id", id)),
  async importColleges(rows: CollegeInput[]) {
    // Insert in chunks so one large sheet does not hit request limits.
    for (let i = 0; i < rows.length; i += 200) check(await db().from("colleges").insert(rows.slice(i, i + 200)));
    await refresh();
  },
  async findDuplicates(mobile: string, email: string) {
    const { data, error } = await db().rpc("college_duplicates", { p_mobile: mobile, p_email: email });
    if (error) throw new Error(error.message);
    return (data ?? []) as { id: string; name: string }[];
  },
  async duplicateKeys(mobiles: string[], emails: string[]) {
    const { data, error } = await db().rpc("college_dup_keys", { p_mobiles: mobiles, p_emails: emails });
    if (error) throw new Error(error.message);
    return (data ?? []) as { mobile: string; email: string }[];
  },
  addCall: (c: { collegeId: string; type: ConversationType; conversation: string; nextFollowUp: string }) =>
    write(db().from("call_history").insert({
      college_id: c.collegeId, conversation_type: c.type, conversation: c.conversation, next_follow_up: nz(c.nextFollowUp),
    })),

  // ── admin: allot states ──
  async saveAllotments(userId: string, rows: { state_id: string; college_type_id: string }[]) {
    check(await db().from("state_allotments").delete().eq("user_id", userId));
    if (rows.length) check(await db().from("state_allotments").insert(rows.map((r) => ({ ...r, user_id: userId }))));
    await refresh();
  },
  removeAllotment: (id: string) => write(db().from("state_allotments").delete().eq("id", id)),

  // ── clients ──
  async addClient(c: ClientInput) {
    const { data, error } = await db().from("clients").insert({ ...clientRow(c), college_id: nz(c.collegeId) }).select("id").single();
    if (error) throw new Error(error.message);
    if (c.collegeId) await db().from("colleges").update({ client_id: data.id, conversation_type: "Client" }).eq("id", c.collegeId);
    await refresh();
    return data.id as string;
  },
  updateClient: (id: string, c: ClientInput) => write(db().from("clients").update(clientRow(c)).eq("id", id)),

  // ── journals ──
  addJournal: (j: Omit<Journal, "id">) => write(db().from("journals").insert(j)),

  // ── proforma ──
  async saveProforma(id: string | null, h: DocHeader & { doc_date: string; status: string }, items: DocItem[]) {
    const header = { ...h, due_date: nz(h.due_date) };
    let pid = id;
    if (pid) {
      check(await db().from("proforma_invoices").update(header).eq("id", pid));
      check(await db().from("proforma_items").delete().eq("proforma_id", pid));
    } else {
      const { data, error } = await db().from("proforma_invoices").insert({ ...header, proforma_no: "" }).select("id").single();
      if (error) throw new Error(error.message);
      pid = data.id as string;
    }
    const rows = itemRows({ proforma_id: pid }, items);
    if (rows.length) check(await db().from("proforma_items").insert(rows));
    await refresh();
    return pid;
  },
  setProformaStatus: (id: string, status: string) => write(db().from("proforma_invoices").update({ status }).eq("id", id)),
  async convertProforma(id: string) {
    const { data, error } = await db().rpc("convert_proforma", { p_id: id });
    if (error) throw new Error(error.message);
    await refresh();
    return data as string;
  },
  async loadItems(kind: "proforma" | "invoice", id: string): Promise<DocItem[]> {
    const t = kind === "proforma" ? "proforma_items" : "invoice_items";
    const col = kind === "proforma" ? "proforma_id" : "invoice_id";
    const { data, error } = await db().from(t).select("item_name, quantity, frequency, hsn_code, amount").eq(col, id);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({ ...r, quantity: Number(r.quantity), amount: Number(r.amount) }));
  },

  // ── invoices & payments ──
  async saveInvoice(
    id: string | null,
    h: DocHeader & { invoice_date: string; proforma_id: string | null },
    items: DocItem[],
    payment?: { receiving_date: string; utr_ref: string; amount_received: number },
  ) {
    const header = { ...h, due_date: nz(h.due_date) };
    let iid = id;
    if (iid) {
      check(await db().from("invoices").update(header).eq("id", iid));
      check(await db().from("invoice_items").delete().eq("invoice_id", iid));
    } else {
      const { data, error } = await db().from("invoices").insert({ ...header, invoice_no: "" }).select("id").single();
      if (error) throw new Error(error.code === "23505" ? "That proforma already has an invoice" : error.message);
      iid = data.id as string;
      if (h.proforma_id) check(await db().from("proforma_invoices").update({ invoice_id: iid, status: "Converted" }).eq("id", h.proforma_id));
    }
    const rows = itemRows({ invoice_id: iid }, items);
    if (rows.length) check(await db().from("invoice_items").insert(rows));
    if (payment && payment.amount_received > 0) check(await db().from("payments").insert({ ...payment, invoice_id: iid }));
    await refresh();
    return iid;
  },
  // ── dispatches ──
  addDispatch: (d: { client_id: string; invoice_id: string | null; description: string; courier: string; tracking_no: string; remarks: string }) =>
    write(db().from("dispatches").insert(d)),
  /** Moving to In Transit stamps the dispatch date; Delivered stamps the delivery date. */
  setDispatchStatus: (id: string, status: DispatchStatus) => {
    const today = localToday();
    const patch: Record<string, unknown> = { status };
    if (status === "In Transit") patch.dispatched_on = today;
    if (status === "Delivered") patch.delivered_on = today;
    return write(db().from("dispatches").update(patch).eq("id", id));
  },

  /** The database enforces the rules: reason required, no payments, and a cancelled invoice is frozen for good. */
  cancelInvoice: (id: string, reason: string) =>
    write(db().from("invoices").update({ cancelled_at: new Date().toISOString(), cancel_reason: reason.trim() }).eq("id", id)),
  addPayment: (p: { invoice_id: string; receiving_date: string; utr_ref: string; amount_received: number }) =>
    write(db().from("payments").insert(p)),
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

/** Like act(), but hands back the function's result (or undefined on failure). */
export async function actWith<T>(fn: () => Promise<T>, success?: string): Promise<T | undefined> {
  try {
    const r = await fn();
    if (success) toast.success(success);
    return r;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Something went wrong");
    return undefined;
  }
}

/** Today's date as yyyy-mm-dd in the user's local timezone. */
export function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** First day of the current month as yyyy-mm-dd. */
export function monthStart() {
  return localToday().slice(0, 8) + "01";
}

/** Names of the users who are allotted this college's state + stream (empty if none). */
export function ownersOf(c: College, allotments: Allotment[], users: Profile[]) {
  const ids = new Set(allotments.filter((a) => a.state_id === c.state_id && a.college_type_id === c.college_type_id).map((a) => a.user_id));
  const names = users.filter((u) => ids.has(u.id)).map((u) => u.name);
  return names.length ? names.join(", ") : (users.find((u) => u.id === c.created_by)?.name ?? "—");
}

export const isAdmin = (me: Profile | null) => me?.role === "admin";

/** Total = (sum of item amounts − discount) plus GST, rounded to paise. */
export function calcTotal(items: Pick<DocItem, "amount">[], discount: number, gstPercent: number) {
  const sum = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const taxable = Math.max(sum - (Number(discount) || 0), 0);
  return Math.round(taxable * (1 + (Number(gstPercent) || 0) / 100) * 100) / 100;
}

export const money = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
