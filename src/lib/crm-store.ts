"use client";
import { useSyncExternalStore } from "react";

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
  assignedTo?: string;
};

export const USERS = ["Admin", "Sales 1", "Sales 2"];

export type FollowStatus = "Pending" | "Done" | "Cancelled";
export type FollowUp = {
  id: string;
  contactId: string;
  date: string; // yyyy-mm-dd
  mode: string;
  notes: string;
  status: FollowStatus;
};

type State = { contacts: Contact[]; followUps: FollowUp[] };
const KEY = "theta-crm-v1";
const EMPTY: State = { contacts: [], followUps: [] };

let cache: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = { ...EMPTY, ...JSON.parse(raw) };
  } catch {}
}

function commit(next: State) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useCrm(): State {
  return useSyncExternalStore(
    subscribe,
    () => { load(); return cache; },
    () => EMPTY,
  );
}

const uid = () => crypto.randomUUID();

export const crm = {
  assignContacts(ids: string[], user: string) {
    load();
    const set = new Set(ids);
    commit({ ...cache, contacts: cache.contacts.map((x) => (set.has(x.id) ? { ...x, assignedTo: user } : x)) });
  },
  addContact(c: Omit<Contact, "id" | "createdAt" | "assignedTo">) {
    load();
    commit({ ...cache, contacts: [{ ...c, id: uid(), createdAt: new Date().toISOString() }, ...cache.contacts] });
  },
  updateContact(id: string, c: Omit<Contact, "id" | "createdAt" | "assignedTo">) {
    load();
    commit({ ...cache, contacts: cache.contacts.map((x) => (x.id === id ? { ...x, ...c } : x)) });
  },
  deleteContact(id: string) {
    load();
    commit({
      contacts: cache.contacts.filter((x) => x.id !== id),
      followUps: cache.followUps.filter((f) => f.contactId !== id),
    });
  },
  addFollowUp(f: Omit<FollowUp, "id">) {
    load();
    commit({ ...cache, followUps: [{ ...f, id: uid() }, ...cache.followUps] });
  },
  setFollowUpStatus(id: string, status: FollowStatus) {
    load();
    commit({ ...cache, followUps: cache.followUps.map((f) => (f.id === id ? { ...f, status } : f)) });
  },
  deleteFollowUp(id: string) {
    load();
    commit({ ...cache, followUps: cache.followUps.filter((f) => f.id !== id) });
  },
};

/** Today's date as yyyy-mm-dd in the user's local timezone. */
export function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
