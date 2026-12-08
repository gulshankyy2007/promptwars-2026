# AfterClick — Cyber Incident Response Assistant (India)

**Event:** PromptWars × Kotlin User Group Pune (8 December 2026)  
**Vertical:** Cybersecurity / Digital Safety  
**Container Target:** Google Cloud Run (`Dockerfile` + `nginx.conf`, port `8080`)  
**Live Deployment Status:** Production container and static bundle are verified locally; live Cloud Run URL requires redeeming event GCP credits and authenticating `gcloud` (see Deployment section below).

---

## What Problem AfterClick Solves

When ordinary internet users in India realize they clicked a suspicious link, installed an `.apk` file from WhatsApp, shared an OTP, or lost money via UPI, guidance is fragmented and generic. Different incidents demand very different response sequences:

- Someone who **tapped a phishing link and closed it immediately** needs calm verification and scam-sender reporting (`Sanchar Saathi Chakshu`), not bank account lockouts or `1930` fund-freeze calls.
- Someone who **lost money via UPI within the last 1–2 hours ("Golden Hour")** needs immediate `1930` (CFCFRMS) reporting, official bank channel freezing, and written bank notification within **3 working days** under RBI guidelines.
- Someone who **still has a malicious APK or AnyDesk/TeamViewer session active** must cut network access and uninstall the app *before* changing banking passwords—or use a separate clean device—so the attacker does not steal the new password too.

AfterClick turns chaotic post-incident stress into a clear, context-specific action plan in under 60 seconds.

---

## Chosen Vertical & Design Philosophy

- **Vertical:** Cybersecurity / Digital Safety
- **Target Persona:** Everyday Indian internet and UPI/banking users with limited cybersecurity jargon who need calm, plain-language triage during a suspected or confirmed cyber scare.
- **Zero-AI-Dependency Architecture:** AfterClick deliberately avoids runtime LLMs, paid AI APIs, OS agents, browser extensions, and backend databases. Its decision engine is 100% deterministic TypeScript executing strictly inside the user's browser (`connect-src 'none'` enforced via CSP).

---

## Approach & Decision-Making Logic

AfterClick evaluates context using a two-layer deterministic pipeline (`src/engine/`):

1. **8 Structured Incident Scenarios (`src/engine/scenarios.ts`) + Optional Local Keyword Matcher (`src/engine/matcher.ts`):**
   - Covers unauthorized UPI/card/net-banking debits, suspicious `.apk` installs, remote-access / "Digital Arrest" scams, OTP/PIN/password disclosures, phishing link clicks, WhatsApp/email/social account takeovers, suspected SIM swaps, and lost/stolen phones vs zero-loss scam calls.
   - An optional local keyword/phrase matcher suggests matching scenarios transparently without calling external APIs.
2. **Conditional Follow-Up Assessment (`getVisibleQuestions`):**
   - Questions adapt dynamically to the selected scenario and prior answers (e.g., Digital Arrest coercion vs remote-access tech support; lost phone vs scam SMS only; UPI payment method when financial deduction is selected).
3. **Rule Engine & Safety-First Ordering (`src/engine/rules.ts`, `src/engine/assess.ts`):**
   - **Confirmed vs Suspected Classification:** Distinguishes `Confirmed Financial Incident`, reported account takeover, suspected device/SIM compromise, other suspected exposure, and `Attempted Scam — No Compromise Confirmed`. A lost phone or sudden signal loss alone is not presented as proof of account compromise or SIM swap.
   - **Time-Sensitive Reporting & RBI Timing:** Prompts immediate reporting of financial cyber fraud without presenting a two-hour cutoff as a guaranteed recovery window. Separately asks when the bank first communicated the unauthorised transaction, because the RBI 3-working-day / 4–7-working-day framework for qualifying third-party breaches is counted from receipt of the bank communication—not simply from the incident date. The guidance distinguishes possible customer negligence / customer-authorised payments from qualifying third-party breaches.
   - **Clean-Device Containment Rule:** When an active APK or remote-access app is reported, isolation (`Airplane Mode` + app removal) is placed at Priority #1 ahead of password resets, which explicitly instruct using a separate clean device.
   - **Ranked Official Reporting Channels (`src/engine/channels.ts`):** Ranks `1930` (I4C CFCFRMS), `cybercrime.gov.in`, bank fraud desks, `NPCI` UPI dispute escalation, `RBI CMS Ombudsman` (`cms.rbi.org.in`), `DoT Sanchar Saathi` (`Chakshu`, `CEIR`, `TAFCOP`), and `CERT-In` (`incident@cert-in.org.in` / `1800-11-4949`) by context relevance.
   - **Explainability:** Every recommendation lists *why it matters*, the *official source*, and *which user answers triggered it*.

---

## How the Application Works

1. **Triage Selection:** Users either select one of 8 plain-language scenario cards, jump straight into the emergency financial fraud flow, or type a brief description into the local keyword helper.
2. **Adaptive Context Questions:** Users answer 2–7 targeted questions (`Elapsed time`, `Money deducted?`, `Credentials shared?`, `APK/Remote app active?`, `SIM signal lost?`, etc.).
3. **Prioritized Action Plan & Export:**
   - Displays urgency tier (`CRITICAL`, `HIGH`, `MODERATE`, `LOW`), time-window alerts, and **"What NOT To Do"** guardrails.
   - Interactive checklists for **Response Actions** (tiered `Immediate 0–15m`, `Urgent Today`, `Follow-Up 3 Working Days`, `Recovery & Hardening`) and **Evidence Preservation**.
   - Local export to `.txt`, `.md`, clipboard, or Print/PDF.

---

## Privacy & Security Boundaries

- **Never Requests Secrets:** No form collects passwords, OTPs, UPI/ATM PINs, CVVs, full card/account numbers, or identity documents.
- **Active Client-Side Privacy Guardrail (`src/engine/privacy.ts`):** Scans optional text fields locally for card numbers (Luhn/grouped), OTP/PIN/CVV/password patterns, Aadhaar patterns, and PAN numbers—while avoiding false positives on 12-digit UPI UTR numbers—and blocks/redacts them before export.
- **Zero Server Storage:** All state remains strictly in browser memory with a one-click **Clear Session** reset and `Content-Security-Policy: connect-src 'none'`.
- **Honest Capability Limits:** AfterClick explicitly states it cannot scan devices, verify live malicious websites, freeze bank accounts, reverse transactions, guarantee recovery, or file complaints on a user's behalf.

---

## Assumptions Made

- **Jurisdiction:** Guidance, statutory timelines, and channels target Indian residents, INR payment systems (UPI/RBI/NPCI), and Indian telecom/cybercrime portals.
- **Clean Fallback Device:** When a primary phone has an active malicious APK or remote-access tool, recommendations assume the user can isolate that phone and call `1930` or their bank from another phone or clean device.
- **Static Official Portals:** Helplines and official URLs reflect verified Government of India / RBI / NPCI / CERT-In channels at submission time; users are advised to cross-verify bank-specific numbers via the back of their card or official banking app rather than web search ads.

---

## Local Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run build
```

Production container build & Google Cloud Run deployment:

```bash
# Local Docker verification (optional)
docker build -t afterclick .
docker run -p 8080:8080 afterclick

# Deploy directly from source to Cloud Run (requires authenticated gcloud CLI + billing-linked project)
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud run deploy afterclick --source . --region asia-south1 --allow-unauthenticated
```

---

## Repository Structure

```
promptwars-2026/
├── Dockerfile               # Multi-stage Node 22 build -> nginx:alpine ($PORT=8080)
├── nginx.conf               # SPA routing + strict CSP (connect-src 'none')
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── README.md
└── src/
    ├── engine/              # Pure deterministic triage, rules, privacy & channel logic
    ├── components/          # Accessible mobile-first React UI
    └── __tests__/           # Scenario, privacy guardrail, matcher, and UI flow tests
```
