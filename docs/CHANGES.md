# Changes: wireframe implementation

Theme, colours, fonts and `components/ui/*` are **unchanged**. New screens reuse the existing card, table,
button, input and toast styles. The only CSS added is a `@media print` block at the end of `globals.css`
(hides the menu and header when printing). See also [DATA_MODEL.md](DATA_MODEL.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Do this first (database)

1. Supabase dashboard → SQL Editor → paste and run `supabase/migrations/002_wireframe.sql`. It can be re-run safely.
2. It copies old `contacts` → `colleges` and `follow_ups` → `call_history`, then renames the old tables to
   `_legacy_contacts` / `_legacy_follow_ups` (nothing is dropped).
3. Make sure at least one profile has `role = 'admin'` (Table editor → `profiles`), otherwise nobody can allot states.
4. Auth → URL configuration: add your site URL + `/reset-password` to the redirect list so "Forgot password" works.

## 2. Wireframe page → what was built

| Wireframe page | Route | Status |
|---|---|---|
| Login (+ Forgot password) | `/login`, `/reset-password` | Forgot password sends a Supabase reset email; the name chip in the header opens "change password" |
| Dashboard | `/dashboard` | 3 real counters (this month), each opens its list; "Today's follow-ups" table |
| Clients / Invoices / Proformas this month | `/dashboard/clients`, `/invoices`, `/proformas` | From = 1st of month, To = today, Search, Export, "No records this month", row opens the record |
| Client | `/clients` | Search (clients and leads), Save, Update, Cancel, New Client, Add City, state→city lists from DB |
| Journal Info | `/clients/journals` | List + "+ Add Journal" |
| Proforma Invoice list | `/sales/proforma` | User sees own, admin sees all with Created-by + user filter, search, New / Open / Edit |
| New / Edit Proforma | `/sales/proforma/new`, `/sales/proforma/[id]` | Auto number, GSTN autofill, HSN 4902, live totals, Print/PDF, Email, Convert, locked after conversion |
| Proforma view | `/sales/proforma/[id]/print` | Printable page (browser "Save as PDF") |
| Invoice | `/sales/invoices` | Two searchable lists, 10-row scroll, Generate invoice, Open |
| Generate New Invoice | `/sales/invoices/new`, `/sales/invoices/[id]` | Proforma number lookup, payment details, Save, Print, Email, Record payment |
| Add College | `/crm/colleges` | Save, Update (via Edit in the list), Cancel, duplicate warning, Import Excel |
| Follow Up | `/crm/follow-ups` | "My states", filters, results limited to allotted states + streams |
| Today Alert | `/crm/today` | Today's colleges as cards, click opens details + call history |
| College detail | `/crm/colleges/[id]` | Conversation type, conversation, next date, Save adds to call history |
| Allot States (admin) | `/admin/allot-states` | Select user, state + college type rows, Save, current allotment with Edit / Remove |

## 3. Files

**Added**
- `supabase/migrations/002_wireframe.sql`
- `docs/DATA_MODEL.md`, `docs/ARCHITECTURE.md`, `docs/CHANGES.md`
- `src/lib/export.ts` (Excel export and import with `exceljs`, loaded on demand)
- `src/components/panel/`: `field.tsx`, `doc-parts.tsx`, `doc-view.tsx`, `proforma-form.tsx`, `invoice-form.tsx`, `month-list.tsx`
- Pages: everything marked new in the table above (admin, dashboard drill-downs, journals, colleges, college detail, proforma and invoice forms and views, reset-password)

**Rewritten**: `src/lib/crm-store.ts` (now holds clients, lookups, colleges, allotments, calls, journals, proformas, invoices, payments), `src/lib/nav.ts`, `src/proxy.ts`, and the pages Dashboard, Clients, Proforma, Invoice, Follow Up, Today Alert.

**Small edits**: `sidebar.tsx` (hides Admin menu from non-admins, groups open by default), `shell.tsx` (print-hide markers, name chip links to change password), `login/page.tsx` (Forgot password), `globals.css` (print block only).

**Removed**: `/crm/contacts`, `/crm/assign`, `/crm/transfer`, `contact-picker.tsx`, `placeholder.tsx`. Replaced by Add College and Allot States.

## 4. Decisions I made where the wireframe was silent (please confirm)

- **College type (stream) added to Add College.** The wireframe form has no such field, but Allot States and Follow Up filter by it, so a college needs one. State and stream are required; mobile and email are optional.
- **Follow Up and Today Alert are visible to admins too.** The wireframe colours them "user only". An admin only sees colleges inside their own allotments there, so it is harmless; say if you want them hidden.
- **Overdue list on Today Alert.** Wireframe lists today only; a missed date would vanish forever, so overdue colleges are listed in a second section.
- **"Assigned to"** (dashboard table) = the user(s) allotted that college's state + stream, else the creator.
- **Proforma status**: Draft, Sent, Approved, Rejected, Converted. Converted is set automatically and locks editing.
- **Invoice status is calculated** (Unpaid / Partial / Paid) from payments, never typed in.
- **Total** = (sum of item amounts − discount) + GST %. Item "Amount" is typed per line; the wireframe has no rate column.
- **Print/PDF** opens a clean print page; use the browser's Save as PDF. **Email** opens your mail app with the client's address filled in; attach the PDF yourself (no sending service was added).
- **Clients** stay visible to every signed-in user (as before). The dashboard client count for a sales user counts only clients they created.
- **Old `contacts.assigned_to`** is not carried over (assignment is now by state + stream).
- **Duplicate check** covers all colleges, including other users', but only reveals the name.

## 5. Wireframe notes ("check with developer")

- Stray "205" beside State on the Client form: not present in the current code, nothing to remove.
- Required fields on the Client form are unchanged from the existing validation (college, contact, address, state, city, valid mobile; optional pin, GSTN, emails).
- The wireframe's "Preview as: User / Admin" switch was **not** built; the role comes from the login.

## 6. Checked / not checked

- `npx tsc --noEmit` clean, `next build` succeeds (all routes compile).
- `eslint`: no errors in the new code. One error remains in `src/hooks/use-mobile.ts` and one warning in `shell.tsx` (sign-out redirect); both existed before.
- **Not tested against a live database or in a browser.** The SQL has not been run on your Supabase project and the screens have not been clicked through. Run the migration, then walk the flow in `ARCHITECTURE.md` §3 with one admin and one sales login (also confirm a sales user cannot open another user's proforma by URL).
