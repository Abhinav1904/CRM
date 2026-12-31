# Architecture and workflow

## 1. System architecture

```mermaid
flowchart LR
    U[Browser<br/>admin or sales user] -->|HTTPS| CF[Cloudflare Workers<br/>OpenNext]
    subgraph APP[Next.js 16 app]
        CF --> PX[proxy.ts<br/>session check + /admin guard]
        PX --> PAGES[App Router pages<br/>src/app/&#40;panel&#41;/*]
        PAGES --> STORE[crm-store.ts<br/>cached data + write helpers]
        PAGES --> LIB[money.ts · dates.ts · export.ts]
    end
    PX -->|getUser| AUTH[(Supabase Auth)]
    STORE -->|supabase-js, user JWT| API[Supabase REST / RPC]
    API --> RLS{Row-Level Security<br/>is_admin&#40;&#41;, created_by,<br/>state_allotments}
    RLS --> DB[(Postgres<br/>tables, triggers, view,<br/>convert_proforma&#40;&#41;)]
    LIB -.->|exceljs| XLS[Excel import / export]
    PAGES -.->|print page| PDF[Browser Save as PDF]
    PAGES -.->|mailto:| MAIL[User's email app]
```

## 2. Navigation map

```mermaid
flowchart TD
    L[Login<br/>+ Forgot password] --> D[Dashboard<br/>3 counters + today's follow-ups]
    D -->|click count| DC[Clients this month]
    D --> DI[Invoices this month]
    D --> DP[Proformas this month]
    D --> C[Client]
    D --> S[Sale]
    D --> R[CRM]
    D --> A[Admin only]
    C --> C1[Client form]
    C --> C3[Journal Info]
    S --> S1[Proforma Invoice list] --> S1a[New / Edit / Print / Email / Convert]
    S --> S2[Invoice lists] --> S2a[Generate / Open / Record payment]
    R --> R1[Add College + Import Excel]
    R --> R2[Follow Up - My states]
    R --> R3[Today Alert]
    R2 --> R4[College detail + call history]
    R3 --> R4
    A --> A1[Allot States]
```

## 3. Working flow: lead to payment

```mermaid
flowchart TD
    A[Add College<br/>new lead saved] --> B[Admin: Allot States<br/>to a user]
    B --> C[User: Follow Up<br/>call, remark, next date]
    C --> Q{Interested?}
    Q -- Not yet --> N[Set next date] --> T[Shows in Today Alert<br/>and Dashboard] --> C
    Q -- Yes --> CL[Create Client]
    CL --> P[Create Proforma Invoice<br/>Save · Print · Email]
    P --> AP{Approved?}
    AP -- No --> RV[Revise and resend] --> P
    AP -- Yes --> I[Convert to Invoice<br/>proforma locked]
    I --> PM[Record payment<br/>UTR, date, amount]
    PM --> DB[Invoice Paid · Due · Status<br/>and Dashboard counts update]
```

## 4. Save-a-call sequence

```mermaid
sequenceDiagram
    actor U as Sales user
    participant P as College detail page
    participant S as crm-store
    participant DB as Supabase (RLS)
    U->>P: type, conversation, next date, Save
    P->>S: crm.addCall&#40;...&#41;
    S->>DB: insert call_history
    DB->>DB: RLS: college visible to user?
    DB->>DB: trigger apply_call updates colleges
    DB-->>S: ok
    S->>DB: refresh&#40;&#41;
    S-->>P: new state, toast "Call saved"
    P-->>U: history row added, Today Alert updated
```

## 5. Roles

| Area | Admin | Sales user |
|---|---|---|
| Dashboard, Client, Journal Info, Add College | yes | yes |
| Proforma / Invoice | all records | own records |
| Follow Up, Today Alert | own scope | own allotted states + own colleges |
| Allot States | **yes** | no (hidden, route blocked, RLS blocks writes) |

Role comes from `profiles.role` at login. The same rule is enforced in three places:
the menu hides the item, `proxy.ts` redirects `/admin/*`, and RLS rejects the query.
