# 🍽️ Seatly (TableStay) — Airbnb-Style Restaurant & Cafe Table Booking PWA

> **Discover, reserve, and manage dining tables seamlessly.**  
> A mobile-first Progressive Web App (PWA) built as a two-sided marketplace connecting Diners with Restaurant & Cafe Hosts, managed through a central System Admin Dashboard.

---

## 📌 Table of Contents
- [1. Executive Summary & Concept](#1-executive-summary--concept)
- [2. The Three User Roles](#2-the-three-user-roles)
- [3. System Architecture Diagram](#3-system-architecture-diagram)
- [4. Database Schema (ERD) & Entity Details](#4-database-schema-erd--entity-details)
- [5. Core Architectural Safeguards & Logic](#5-core-architectural-safeguards--logic)
  - [A. Double-Booking Prevention (Transactional Lock)](#a-double-booking-prevention-transactional-lock)
  - [B. PWA Dual-Tier Caching & Offline Pass](#b-pwa-dual-tier-caching--offline-pass)
  - [C. Venue Moderation & Approval Pipeline](#c-venue-moderation--approval-pipeline)
- [6. Technology Stack](#6-technology-stack)
- [7. Core Workflows](#7-core-workflows)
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

## 3. System Architecture Diagram

```mermaid
flowchart TB
    %% Client Tier
    subgraph ClientLayer["🖥️ Client Tier (PWA & Web)"]
        Diner["👤 Diner App (Mobile PWA)<br/>• Vibe & Cuisine Discovery<br/>• Dynamic Slot Picker<br/>• Scannable QR Pass (Offline)"]
        Host["🏪 Host Portal (Tablet / Web)<br/>• Venue Onboarding & Shifts<br/>• Floor Plan & Table Builder<br/>• Live Reservation Timeline"]
        Admin["🛡️ System Admin (Desktop)<br/>• KPI Analytics & Platform GMV<br/>• Venue Approval Queue<br/>• User & Host Moderation"]
    end

    %% PWA Service Worker Layer
    subgraph PWALayer["⚡ Progressive Web App Engine"]
        SW["Service Worker (Workbox)<br/>• Precached Shell (HTML/CSS/JS)<br/>• Offline Pass Wallet (Cache-First)<br/>• Network-First Listings"]
        Manifest["Web App Manifest<br/>• Standalone App Window<br/>• Custom App Badges & Icons"]
    end

    %% Application Server Tier
    subgraph AppServer["⚙️ Application Server (Next.js 15 App Router)"]
        AuthMid["Auth & RBAC Middleware<br/>(GUEST | HOST | ADMIN)"]
        SlotEngine["Slot Allocation & Conflict Lock<br/>(Double-Booking Guard)"]
        QREngine["Dynamic QR Code Generator & Validator"]
        RealtimeNotif["Real-time SSE / WebSockets<br/>(Instant Host Check-in Alerts)"]
    end

    %% Database Tier
    subgraph Persistence["🗄️ Persistence Layer (Prisma ORM)"]
        DB[("PostgreSQL / SQLite Database<br/>• Users & Roles<br/>• Restaurants & Shifts<br/>• Seating Zones & Tables<br/>• Reservations & QR Tokens")]
    end

    %% Connections
    Diner <--> SW
    SW <--> AppServer
    Host <--> AppServer
    Admin <--> AppServer
    
    AppServer --> AuthMid
    AuthMid --> SlotEngine
    SlotEngine --> QREngine
    AppServer <--> Persistence
    SlotEngine -.-> RealtimeNotif
    RealtimeNotif -.-> Host
```

---

## 4. Database Schema (ERD) & Entity Details

```mermaid
erDiagram
    users ||--o{ restaurants : "owns (HOST)"
    users ||--o{ reservations : "places (GUEST)"
    restaurants ||--o{ table_zones : "organizes"
    restaurants ||--o{ table_items : "contains"
    table_zones ||--o{ table_items : "groups"
    restaurants ||--o{ reservations : "receives"
    table_items ||--o{ reservations : "allocated_to"

    users {
        string id PK "cuid"
        string email UK "unique email"
        string name "Full name"
        string role "GUEST | HOST | ADMIN"
        string phone "Contact number"
        string avatar_url "Profile image"
        string status "ACTIVE | SUSPENDED"
        datetime created_at
    }

    restaurants {
        string id PK "cuid"
        string owner_id FK "users.id"
        string name "Restaurant / Cafe Name"
        string slug UK "URL slug"
        string description "Bio, vibe description"
        string cuisine "Italian, Specialty Coffee, etc."
        string city "City / Neighborhood"
        string address "Physical address"
        json photos "Array of photo URLs"
        json opening_hours "Daily shifts (e.g. 11:00-22:00)"
        int slot_duration_minutes "Default 90 mins"
        string status "PENDING_APPROVAL | APPROVED | REJECTED | SUSPENDED"
        boolean is_featured "Featured badge flag"
        datetime created_at
    }

    table_zones {
        string id PK "cuid"
        string restaurant_id FK "restaurants.id"
        string name "Indoor, Patio, Rooftop, Bar"
        string description "Seating area details"
    }

    table_items {
        string id PK "cuid"
        string restaurant_id FK "restaurants.id"
        string zone_id FK "table_zones.id"
        string label "Table 4, Booth B, Bar 1"
        int min_guests "Min capacity (e.g. 2)"
        int max_guests "Max capacity (e.g. 4)"
        boolean is_active "Operational toggle"
    }

    reservations {
        string id PK "cuid"
        string restaurant_id FK "restaurants.id"
        string table_id FK "table_items.id"
        string guest_id FK "users.id (nullable for walk-ins)"
        datetime start_time "Indexed reservation start"
        datetime end_time "start_time + slot_duration"
        int guest_count "Party size"
        string status "CONFIRMED | SEATED | COMPLETED | CANCELLED | NO_SHOW"
        string guest_name "Guest contact name"
        string guest_phone "Guest phone"
        string special_requests "Booth requested, birthday, etc."
        string qr_code_token UK "Dynamic verification token"
        datetime created_at
    }
```

### Table Relationships & Indexes
| Entity | Primary Key | Foreign Keys | Key Indexes |
|---|---|---|---|
| `users` | `id` | - | `email` (Unique) |
| `restaurants` | `id` | `owner_id` -> `users.id` | `slug` (Unique), `city`, `status` |
| `table_zones` | `id` | `restaurant_id` -> `restaurants.id` | `restaurant_id` |
| `table_items` | `id` | `zone_id` -> `table_zones.id`, `restaurant_id` -> `restaurants.id` | `restaurant_id`, `zone_id` |
| `reservations` | `id` | `restaurant_id`, `table_id`, `guest_id` | `table_id, start_time, end_time`, `qr_code_token` (Unique) |

---

## 5. Core Architectural Safeguards & Logic

### A. Double-Booking Prevention (Transactional Lock)
When a diner initiates a reservation for a given table from `[requested_start]` to `[requested_end]`, an atomic check is executed within a database transaction:
```sql
SELECT id FROM reservations
WHERE table_id = :table_id
  AND status IN ('CONFIRMED', 'SEATED')
  AND (start_time < :requested_end AND end_time > :requested_start)
LIMIT 1;
```
If any overlapping record exists, the transaction fails gracefully, and the system prompts the diner with the next available time slot.

### B. PWA Dual-Tier Caching & Offline Pass
* **Network-First**: Discover feed & live availability searches. When connected, always fetches live data; if offline, falls back to the last viewed listings.
* **Cache-First / Stale-While-Revalidate**:
  - App shell assets (CSS, JS bundles, icons, font files).
  - Confirmed reservation passes and QR tokens. This guarantees that diners walking into basements or underground cafes with zero cellular signal can still present their booking QR pass for host check-in.

### C. Venue Moderation & Approval Pipeline
1. Newly registered restaurants default to `status = PENDING_APPROVAL`.
2. Venues in `PENDING_APPROVAL` are hidden from the public explore feed.
3. System Admin inspects the listing details, photos, and table layout in the Admin Dashboard.
4. Once verified, the Admin approves the venue -> status changes to `APPROVED`, publishing it instantly to diners.

---

## 6. Technology Stack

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

## 7. Core Workflows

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
