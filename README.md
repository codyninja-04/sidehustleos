# SideHustleOS

An operating system for Singapore freelancers and side hustlers running two to five small client projects a month alongside a day job.

Most side hustlers lose money in the gaps: hours never logged, invoices sent late, overdue payments nobody wants to chase, and rates set by guesswork. SideHustleOS closes those gaps. Projects, time tracking, PayNow invoices, proposals and income forecasting live in one place, and Claude handles the writing you would otherwise put off.

---

## What it does

**Project board.** Five columns from Scoping through Completed. Cards drag between them and show the deadline countdown, revenue to date and any outstanding invoice. Hourly projects show hours tracked instead of a fixed price, since that is the number that matters on those.

**A timer that follows you around.** Start it anywhere, and it sits in the top bar with a live count until you stop it. The database enforces one running timer at a time with a partial unique index, so a timer started on a phone shows up on a laptop opened an hour later. Forgot to hit start? Log the session after the fact.

**Invoices with a real PayNow QR.** The SGQR payload is built from scratch: EMVCo tag/length/value triples with a CRC-16/CCITT checksum, verified against the standard check vector. The amount is locked to what is still owed, so there is nothing for the client to key in wrong. The code is embedded in the PDF and on the public invoice page.

**One click chasers.** Claude drafts the follow up at the right temperature for chase one, two or three. You glance at it and send. The counter only moves when something actually goes out, so a draft you looked at and closed does not escalate the tone next time.

**Proposals in a couple of minutes.** Describe the job, get back a proposal that states what is included, what is not, milestones rather than a single end date, and an expiry. The client reads it on a public link and accepts there.

**Rate advice.** "What should I charge for this?" answered against the freelancer's own past rates, not a generic market range. Available on the free plan, because underpricing is the expensive mistake this app exists to stop.

**Income and IRAS.** Twelve months of paid income, revenue by client, and a cash basis year end summary that exports to CSV.

---

## Stack

| | |
|---|---|
| Framework | Next.js 14, App Router |
| Language | TypeScript, strict |
| Database | Supabase Postgres with row level security |
| Auth | Supabase Auth, Google OAuth plus magic link |
| AI | Claude (`claude-sonnet-4-6`) for proposals, chasers and rate advice |
| PDF | `@react-pdf/renderer` |
| QR | `qrcode`, with a hand written SGQR payload builder |
| Email | Resend |
| Charts | Recharts |
| Styling | Tailwind CSS |
| Deploy | Vercel |

---

## Getting it running

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

Then run `supabase/migrations/001_initial_schema.sql` against your Supabase project, and set the callback URL to `<your-app>/auth/callback` in Supabase Auth. Google OAuth needs the provider enabled in the Supabase dashboard; without it the magic link route still works on its own.

### Environment

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
RESEND_API_KEY=
RESEND_FROM_EMAIL="SideHustleOS <onboarding@resend.dev>"
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Without `RESEND_API_KEY` the app still works: invoices and proposals get marked as sent and you share the link yourself, and the response says plainly that no email went out.

### Checks

```bash
npm run typecheck
npm run build
npm run lint
```

---

## How it is put together

```
app/
  (auth)/          login, signup
  (app)/           the signed in app, wrapped in the timer provider
  (public)/        invoice/[token] and proposal/[token], no login needed
  api/             route handlers
components/
  projects/  invoices/  time/  proposals/  clients/  income/  settings/  ui/
lib/
  claude/          proposal writer, invoice chaser, rate advisor
  supabase/        browser, server and service role clients
  pdf/             react-pdf invoice template and renderer
  paynow.ts        SGQR payload builder and CRC
  invoice-calc.ts  the only place invoice arithmetic happens
supabase/migrations/
```

A few decisions worth knowing about:

**Derived totals are recomputed, never nudged.** Every rollup on a project or client is recalculated from its source rows by a trigger. A deleted time entry or a cancelled invoice can never leave a project showing revenue that is not there.

**Invoice numbers come from the database.** A single `UPDATE ... RETURNING` bumps the counter, so two invoices created at the same moment cannot claim the same number.

**Client details are snapshotted onto the invoice.** Editing a client later never rewrites an invoice that already went out.

**Sent invoices are locked.** Line items and dates can only change while an invoice is still a draft. Once the client is holding a copy, quietly editing the amounts underneath them is not something this app will do. Drafts can be deleted, and deleting one releases exactly the time entries it consumed. Anything sent gets cancelled instead, so the numbering stays continuous for tax purposes.

**Invoice totals are recomputed server side.** The browser never gets to decide what an invoice is worth.

**Overdue is derived, not stored.** It is a fact about the calendar, so it is computed on read rather than written back by a nightly job.

**Public pages are token scoped.** The token in the URL is the only credential. Those reads go through the service role client and are scoped to that token exactly.

---

## Free and Pro

**Free** covers 3 active projects, 5 invoices a month, the full time tracker, and rate advice.

**Pro ($12/month)** adds unlimited projects and invoices, branded PDF invoices, PayNow QR codes, Claude written proposals, the invoice chaser, and the IRAS export. Limits are enforced in the route handlers; the UI only mirrors them so the wall is never a surprise. Billing is not wired up in this build.

---

## Deliberately not built

No payroll, no accounting or GST filing, no payment processing or escrow, no client login, no team features. It is a tool for one person doing their own small client work.
