# Data model

Storage is **Supabase Postgres**. Every table has Row-Level Security (RLS) so the database itself
enforces who sees what; the UI only mirrors it. SQL lives in `supabase/schema.sql` (base) and
`supabase/migrations/002_wireframe.sql` (this work).

## Entity-relationship diagram

```mermaid
erDiagram
    PROFILES ||--o{ STATE_ALLOTMENTS : "is allotted"
    STATES ||--o{ STATE_ALLOTMENTS : "in"
    COLLEGE_TYPES ||--o{ STATE_ALLOTMENTS : "of stream"
    STATES ||--o{ CITIES : has
    CONTACT_TYPES ||--o{ SUB_CATEGORIES : has
    CONTACT_TYPES ||--o{ COLLEGES : classifies
    SUB_CATEGORIES ||--o{ COLLEGES : classifies
    COLLEGE_TYPES ||--o{ COLLEGES : "stream of"
    STATES ||--o{ COLLEGES : located
    CITIES ||--o{ COLLEGES : located
    PROFILES ||--o{ COLLEGES : creates
    COLLEGES ||--o{ CALL_HISTORY : "has calls"
    PROFILES ||--o{ CALL_HISTORY : logs
    COLLEGES |o--o| CLIENTS : "becomes"
    PROFILES ||--o{ CLIENTS : "assigned / created"
    CLIENTS ||--o{ PROFORMA_INVOICES : receives
    PROFILES ||--o{ PROFORMA_INVOICES : creates
    PROFORMA_INVOICES ||--|{ PROFORMA_ITEMS : contains
    PROFORMA_INVOICES |o--o| INVOICES : "converts to"
    CLIENTS ||--o{ INVOICES : billed
    PROFILES ||--o{ INVOICES : creates
    INVOICES ||--|{ INVOICE_ITEMS : contains
    INVOICES ||--o{ PAYMENTS : "paid by"

    PROFILES { uuid id PK "= auth.users.id" text full_name text role "admin or sales" }
    STATES { uuid id PK text name UK }
    CITIES { uuid id PK uuid state_id FK text name }
    COLLEGE_TYPES { uuid id PK text name UK "stream: Nursing, Pharmacy..." }
    CONTACT_TYPES { uuid id PK text name UK }
    SUB_CATEGORIES { uuid id PK uuid contact_type_id FK text name }
    STATE_ALLOTMENTS { uuid id PK uuid user_id FK uuid state_id FK uuid college_type_id FK }
    COLLEGES {
        uuid id PK
        text name
        text mobile
        text email
        uuid state_id FK
        uuid city_id FK
        uuid college_type_id FK
        text conversation_type "latest: Positive/Moderate/Negative/Client"
        date next_follow_up "drives Today Alert"
        uuid client_id FK "set when converted"
        uuid created_by FK
    }
    CALL_HISTORY {
        uuid id PK
        uuid college_id FK
        date call_date
        text conversation_type
        text conversation
        date next_follow_up
        uuid created_by FK
    }
    CLIENTS {
        uuid id PK
        text college_name
        text contact_person
        text state
        text city
        text gstn
        text email
        uuid college_id FK
        uuid assigned_user FK
        uuid created_by FK
    }
    JOURNALS { uuid id PK text name text issue text company_name }
    PROFORMA_INVOICES {
        uuid id PK
        text proforma_no UK "PI-0001 auto"
        uuid client_id FK
        text subscription_type "Print + Online / Online / Print"
        text status "Draft Sent Approved Rejected Converted"
        numeric grand_total
        uuid invoice_id FK
        uuid created_by FK
    }
    PROFORMA_ITEMS { uuid id PK uuid proforma_id FK text item_name numeric quantity text frequency text hsn_code "4902" numeric amount }
    INVOICES {
        uuid id PK
        text invoice_no UK "INV-0001 auto"
        uuid proforma_id FK
        uuid client_id FK
        numeric grand_total
        uuid created_by FK
    }
    INVOICE_ITEMS { uuid id PK uuid invoice_id FK text item_name numeric quantity text frequency text hsn_code numeric amount }
    PAYMENTS { uuid id PK uuid invoice_id FK date receiving_date text utr_ref numeric amount_received uuid created_by FK }
```

`invoice_summary` is a **view** over `invoices` + `payments` that adds `amount_received`, `due` and
`status` (Unpaid / Partial / Paid). These three values are never stored, so they cannot drift.

## Tables

| Table | Purpose | Wireframe page |
|---|---|---|
| `profiles` | One row per login; `role` = `admin` or `sales` | Login, role gating |
| `states`, `cities` | State and city pick-lists ("Add City" inserts into `cities`) | Client, Add College |
| `college_types` | Stream (Nursing, Pharmacy, Engineering…) | Allot States, Follow Up |
| `contact_types`, `sub_categories` | Contact classification | Add College |
| `colleges` | Every lead. Holds the latest conversation type and next follow-up date | Add College, Follow Up, Today Alert |
| `state_allotments` | Admin gives a user a (state + stream). Defines "My states" | Allot States, Follow Up |
| `call_history` | One row per call. A trigger copies type + next date to `colleges` | College detail |
| `clients` | Converted customers (existing table, plus `college_id`) | Client |
| `journals` | Journal name, issue, company | Journal Info |
| `proforma_invoices` / `proforma_items` | Quote header and line items (HSN 4902 default) | Proforma Invoice |
| `invoices` / `invoice_items` | Created from a proforma (function `convert_proforma`) | Invoice |
| `payments` | Receiving date, UTR / ref no, amount. Many per invoice | Invoice |

## Numbering

`proforma_no` and `invoice_no` come from Postgres sequences in a `before insert` trigger
(`PI-0001`, `INV-0001`). Two users saving at once can never receive the same number.
Gaps can appear if a save fails; that is normal for sequences.

## Access rules (RLS)

| Data | Admin | Sales user |
|---|---|---|
| Lookups (states, cities, types) | read + edit | read (anyone may add a city) |
| `state_allotments` | read + edit all | read own rows only |
| `colleges`, `call_history` | all | colleges they created **or** in an allotted state + stream; calls follow the college |
| `clients` | all | all read/write (as before); delete is admin only |
| `proforma_invoices`, `invoices` | all | only rows where `created_by` is them |
| items, `payments` | follow the parent document | follow the parent document |
| `journals` | all | all |

## Key flows in data terms

1. **Add College** → row in `colleges` (`created_by` = me). Duplicate check searches `mobile` / `email`.
2. **Allot States** → rows in `state_allotments`. The user now sees matching colleges.
3. **Follow up** → insert `call_history`; trigger updates `colleges.conversation_type` and `next_follow_up`.
4. **Interested** → insert `clients` (with `college_id`), set `colleges.client_id`.
5. **Proforma** → `proforma_invoices` + `proforma_items`. Total = (sum of item amounts − discount) × (1 + GST%).
6. **Convert** → `convert_proforma(id)`: creates `invoices` + `invoice_items`, sets proforma status `Converted` and locks editing.
7. **Record payment** → insert `payments`; `invoice_summary` recalculates Paid / Due / Status.

## Migration from the old CRM

`contacts` → `colleges` (organization becomes the college name; the person's name goes to remarks),
`follow_ups` → `call_history` (conversation type defaults to Moderate; only Pending items keep a next date).
The old tables are renamed `_legacy_contacts` and `_legacy_follow_ups`. `contacts.assigned_to` is **not**
carried over because assignment is now by state + stream.
