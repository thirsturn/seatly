# 🍽️ Seatly (TableStay) — Airbnb-Style Restaurant & Cafe Table Booking PWA

> **Discover, reserve, and manage dining tables seamlessly.**  
> A mobile-first Progressive Web App (PWA) built as a two-sided marketplace with an integrated System Admin Dashboard.

---

## 📌 Table of Contents
- [1. Executive Summary & Concept](#1-executive-summary--concept)
- [2. The Three User Roles](#2-the-three-user-roles)
  - [A. Guests (Diners)](#a-guests-diners--mobile-pwa)
  - [B. Hosts (Restaurant & Cafe Owners)](#b-hosts-restaurant--cafe-owners--host-portal)
  - [C. System Administrators](#c-system-administrators--super-admin-dashboard)
- [3. System Architecture](#3-system-architecture)
- [4. Technology Stack](#4-technology-stack)
- [5. Data Model & Database Schema](#5-data-model--database-schema)
- [6. Core Workflows](#6-core-workflows)
  - [Venue & Table Setup Flow](#venue--table-setup-flow-host)
  - [Reservation & QR Pass Flow](#reservation--qr-pass-flow-guest)
  - [Floor Check-In Flow](#floor-check-in-flow-host)
  - [Admin Approval & Moderation Flow](#admin-approval--moderation-flow-admin)
- [7. PWA & Offline Strategy](#7-pwa--offline-strategy)
- [8. Project Directory Layout](#8-project-directory-layout)
- [9. Phased Implementation Roadmap](#9-phased-implementation-roadmap)
- [10. Quick Start & Local Setup](#10-quick-start--local-setup)

---

## 1. Executive Summary & Concept

**Seatly** operates on the "Airbnb model" for dining reservations:
- **Cafes and Restaurants (Hosts)** list their venues, establish dining shifts, and define distinct seating areas (e.g., *Outdoor Patio, Garden, Window Booths, Rooftop, Main Dining*).
- **Diners (Guests)** discover venues by vibe, location, cuisine, or occasion, pick their preferred table zone, and book specific time slots with instant confirmation.
- **Platform Administrators** review newly registered venues, oversee marketplace health, resolve disputes, and monitor global metrics.
- **Progressive Web App (PWA)**: Works universally across Android, iOS, and desktop browsers without App Store friction, with full offline access to active booking passes.

---

## 2. The Three User Roles

### A. Guests (Diners) — Mobile PWA
* **Explore Feed**: Filter by city, cuisine, party size, date, time, and atmosphere tags (*Work-Friendly, Romantic, Pet-Friendly, Rooftop*).
* **Interactive Table Picker**: Select specific seating types (e.g., 2-person booth, 4-person outdoor terrace).
* **Live Slot Availability**: Real-time 15/30-minute interval slots dynamically calculated based on table occupancy and shift durations.
* **Instant Digital Pass**: Digital ticket containing a scannable QR code, directions, and calendar export (`.ics` / Google Calendar).
* **Offline Access**: View existing reservation passes and venue contact details even with zero network connectivity.

### B. Hosts (Restaurant & Cafe Owners) — Host Portal
* **Venue Onboarding Wizard**:
  * Step 1: Profile details, cuisine, location, high-resolution photo gallery.
  * Step 2: Dining schedule (operating hours, lunch/dinner shifts, slot duration, buffer times).
  * Step 3: Cancellation policy and reservation deposit rules (optional).
* **Floor & Table Builder**:
  * Create custom seating zones (*Indoor, Rooftop, Patio, Bar*).
  * Configure individual tables with labels (*"Booth 4", "Table 12"*), guest capacities (min/max), and features (wheelchair accessible, window view).
* **Live Operations & Floor Manager**:
  * Real-time grid of today’s bookings filtered by status: `CONFIRMED`, `SEATED`, `COMPLETED`, `NO_SHOW`, `CANCELLED`.
  * One-tap QR code check-in via mobile camera or manual check-in button.
  * Walk-in guest quick-entry.

### C. System Administrators — Super Admin Dashboard
* **Platform KPIs & Overview**:
  * Total registered venues, total diners, active reservations, platform GMV/booking fees, and seat utilization rate.
  * Real-time charts for booking velocity, peak reservation hours, and top-performing cuisines.
* **Venue Approval & Moderation Queue**:
  * Inspect newly submitted cafe/restaurant applications before they go live on the public feed.
  * Actions: `Approve`, `Request Revisions`, `Reject`, `Feature Badge`, `Suspend`.
* **User & Host Management**:
  * Full user registry with role switching (`GUEST`, `HOST`, `ADMIN`), booking history inspection, and account suspension.
* **Global Platform Controls**:
  * Manage global taxonomies (Cuisines, Vibe tags, Cities/Neighborhoods).
  * Platform-wide audit logs.

---

## 3. System Architecture

```mermaid
graph TD
    subgraph Client Layer (PWA)
        Diner[Diner Mobile PWA]
        Host[Host / Manager Portal]
        Admin[System Admin Dashboard]
    end

    subgraph Service Worker Layer
        SW[Service Worker & Cache Storage]
        Manifest[Web App Manifest]
    end

    subgraph Application Server (Next.js App Router)
        Auth[Auth & Role-Based Middleware]
        API[Server Actions & REST API]
        SSE[Real-time SSE / Notification Engine]
        BookingEngine[Slot Allocation & Conflict Lock]
    end

    subgraph Persistence Layer
        DB[(PostgreSQL / SQLite via Prisma ORM)]
    end

    Diner --> SW
    SW --> API
    Host --> API
    Admin --> API
    API --> Auth
    API --> BookingEngine
    BookingEngine --> DB
    API --> SSE
    SSE -.-> Host
```

---

## 4. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Framework** | **Next.js 15+ (App Router, React 19, TypeScript)** | Full-stack architecture, SSR for SEO-rich public listings, fast Server Actions. |
| **Styling & Components** | **Tailwind CSS + shadcn/ui + Radix UI** | Modern Airbnb aesthetic, mobile bottom navigation, accessible dialogs and sheets. |
| **Icons** | **Lucide React** | Clean, lightweight icon suite. |
| **PWA & Service Worker** | **Web App Manifest + Custom Workbox Service Worker** | Installability ("Add to Home Screen"), offline pass storage, push notifications. |
| **Database & ORM** | **SQLite (Dev) / PostgreSQL (Prod) + Prisma ORM** | Relational schema with foreign keys and transactional locking to prevent double bookings. |
| **QR Code Engine** | **qrcode.react / HTML5 QR Scanner** | Instant reservation token generation and in-browser camera scanning for hosts. |
| **Charts & Analytics** | **Recharts** | Platform KPI metrics and reservation volume trends for the Admin Dashboard. |

---

## 5. Data Model & Database Schema

```mermaid
erDiagram
    USER ||--o{ RESTAURANT : owns
    USER ||--o{ RESERVATION : places
    RESTAURANT ||--o{ TABLE_ZONE : defines
    TABLE_ZONE ||--o{ TABLE_ITEM : contains
    RESTAURANT ||--o{ RESERVATION : receives
    TABLE_ITEM ||--o{ RESERVATION : assigned_to

    USER {
        string id PK
        string email UK
        string name
        string role "GUEST | HOST | ADMIN"
        string phone
        string avatar_url
        string status "ACTIVE | SUSPENDED"
        datetime created_at
    }

    RESTAURANT {
        string id PK
        string owner_id FK
        string name
        string slug UK
        string description
        string cuisine
        string city
        string address
        json photos
        json opening_hours
        int slot_duration_minutes
        string status "PENDING_APPROVAL | APPROVED | REJECTED | SUSPENDED"
        boolean is_featured
        datetime created_at
    }

    TABLE_ZONE {
        string id PK
        string restaurant_id FK
        string name "Indoor, Patio, Rooftop"
        string description
    }

    TABLE_ITEM {
        string id PK
        string zone_id FK
        string restaurant_id FK
        string label "Table 12, Booth B"
        int min_guests
        int max_guests
        boolean is_active
    }

    RESERVATION {
        string id PK
        string restaurant_id FK
        string table_id FK
        string guest_id FK
        datetime start_time
        datetime end_time
        int guest_count
        string status "CONFIRMED | SEATED | COMPLETED | CANCELLED | NO_SHOW"
        string guest_name
        string guest_phone
        string special_requests
        string qr_code_token UK
        datetime created_at
    }
```

---

## 6. Core Workflows

### Venue & Table Setup Flow (Host)
1. Host registers and navigates to `/host/new-venue`.
2. Fills in basic details (Name, Cuisine, City, Photos, Shifts, Slot Duration).
3. Configures Dining Zones (e.g. *Patio*, *Main Room*) and adds tables with capacity limits.
4. Venue submission triggers a `PENDING_APPROVAL` status and notifies the Admin queue.

### Reservation & QR Pass Flow (Guest)
1. Guest navigates the Explore feed, filters by date, time, and party size.
2. Selects a restaurant and views zone options (e.g. "Rooftop Booth for 4").
3. System verifies slot availability against active bookings (`start_time` to `start_time + slot_duration`).
4. Upon confirmation, generates a cryptographically secure `qr_code_token` stored in local storage & offline PWA cache.

### Floor Check-In Flow (Host)
1. Host opens the **Live Floor Board** on mobile/tablet.
2. When guest arrives, host scans the guest's QR pass or clicks "Check In".
3. Reservation status updates to `SEATED`; table color changes in real time.
4. Upon dining completion, host clicks "Clear Table" -> status updates to `COMPLETED` and the table becomes instantly available for walk-ins or next bookings.

### Admin Approval & Moderation Flow (Admin)
1. System Admin accesses `/admin/venues`.
2. Reviews restaurant details, uploaded photos, and table configurations.
3. Clicks **Approve & Feature** -> Restaurant status updates to `APPROVED` and instantly appears on the public diner discovery feed.

---

## 7. PWA & Offline Strategy

* **Manifest Configuration** (`public/manifest.json`):
  * `display: standalone` for an authentic native app appearance without browser chrome.
  * Theme color `#0f172a` (slate dark) with custom app icon badges.
* **Service Worker**:
  * Caches static app shell (HTML, CSS, JS, Lucide icons).
  * **Network-First with Offline Fallback**: Searches and listings fetch live data when online and gracefully show cached results when offline.
  * **Cache-First for Confirmed Passes**: The `/bookings` screen and generated QR passes remain 100% accessible with zero internet connectivity.
* **Install Prompts**: Custom "Install Seatly" in-app banner for iOS Safari and Android Chrome.

---

## 8. Project Directory Layout

```text
seatly-pwa/
├── public/
│   ├── manifest.json             # PWA Web App Manifest
│   ├── sw.js                     # Custom Service Worker
│   └── icons/                    # App icons (192x192, 512x512, maskable)
├── prisma/
│   ├── schema.prisma             # Database schema (SQLite / PostgreSQL)
│   └── seed.ts                   # Seed data (Admin, Sample Hosts, Cafes, Bookings)
├── src/
│   ├── app/
│   │   ├── (diner)/              # Guest routes
│   │   │   ├── page.tsx          # Explore & search feed
│   │   │   ├── venue/[slug]/     # Venue detail & table booking
│   │   │   └── bookings/         # My Bookings & offline QR passes
│   │   ├── host/                 # Host / Owner portal
│   │   │   ├── dashboard/        # Live floor & reservation board
│   │   │   ├── tables/           # Floor & table manager
│   │   │   └── onboarding/       # Multi-step venue builder
│   │   ├── admin/                # Super Admin dashboard
│   │   │   ├── page.tsx          # Analytics & KPI overview
│   │   │   ├── venues/           # Venue approval & moderation
│   │   │   └── users/            # User & role management
│   │   ├── api/                  # REST & Server Action endpoints
│   │   └── layout.tsx            # Root layout with responsive bottom navigation
│   ├── components/
│   │   ├── ui/                   # Reusable UI primitives (Dialog, Button, Card)
│   │   ├── diner/                # Diner components (VenueCard, SlotPicker, QRModal)
│   │   ├── host/                 # Host components (FloorGrid, LiveReservationCard)
│   │   └── admin/                # Admin components (MetricCards, VenueApprovalTable)
│   └── lib/
│       ├── prisma.ts             # Prisma client instance
│       └── utils.ts              # Time slot algorithms & formatting
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## 9. Phased Implementation Roadmap

* [ ] **Phase 1: Foundation & Database Setup**
  * Scaffold Next.js 15 app with TypeScript, Tailwind CSS, and Lucide icons.
  * Setup Prisma ORM with the complete data model (Users, Restaurants, Zones, Tables, Reservations).
  * Seed realistic demo data (Admin user, 2 Host accounts, 3 pre-configured cafes/restaurants with table layouts, sample bookings).
* [ ] **Phase 2: Guest PWA Experience**
  * Implement mobile-first shell with bottom navigation.
  * Build Explore discovery feed with vibe & cuisine filters.
  * Build Venue detail page, dynamic slot selector, and table picker.
  * Build digital QR booking pass with offline storage.
* [ ] **Phase 3: Host / Restaurant Owner Portal**
  * Multi-step venue onboarding wizard.
  * Seating zone & table layout manager.
  * Live floor management board with QR scanner and one-click status transitions.
* [ ] **Phase 4: Super Admin Dashboard**
  * Platform overview with KPI metric cards & reservation trends.
  * Venue moderation queue (Approve / Reject / Feature).
  * User & host management table.
* [ ] **Phase 5: PWA Audit & Verification**
  * Configure service worker caching & manifest validation.
  * Verify double-booking prevention under concurrent requests.
  * Perform mobile responsive audit in Chrome/Edge DevTools.

---

## 10. Quick Start & Local Setup

### Prerequisites
* Node.js 18+ installed
* npm or pnpm

### Installation Steps
```bash
# 1. Clone or navigate to the workspace
cd scratch/seatly-pwa

# 2. Install dependencies
npm install

# 3. Setup database and run migrations
npx prisma db push

# 4. Seed sample restaurants, tables, and accounts
npx prisma db seed

# 5. Start development server
npm run dev
```
Open `http://localhost:3000` in your browser. Use the top role-switcher in demo mode to navigate between **Diner**, **Host**, and **System Admin** views.
