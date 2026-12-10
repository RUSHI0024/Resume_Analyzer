# Architecture

Last verified against source: 2026-12-10.

## System overview

Resume Analyzer is a full-stack ATS keyword-matching application composed of a Spring Boot REST API and a React single-page application (`frontend/`). The browser uploads a PDF resume and a job description; the backend extracts resume text with Apache PDFBox, extracts keywords from the job description with Apache OpenNLP, and compares them with a substring check to return a match percentage and unmatched keywords.

Signed-in users authenticate on the client via Supabase Auth (Google OAuth or email/password), can view past scans on a dashboard, and persist scan results to PostgreSQL (hosted on Supabase) through Spring Data JPA. The legacy root `index.html` is kept for reference only and is not part of the deployed build.

## Technology stack and responsibilities

| Layer | Technology | Version | Responsibility |
|---|---|---|---|
| HTTP / API | Spring Boot Web / embedded Tomcat | 3.0.2 | Serves the REST API on `${PORT:8001}` |
| Controller | `AtsCheckerController` | — | Maps `POST /check-resume`, `POST /save-scan`, `GET /history` |
| Config | `CorsConfig` | — | Global `WebMvcConfigurer` restricting CORS via `cors.allowed-origins` |
| Orchestration & Persistence | `AtsCheckerService`, `ScanService` | — | Coordinates PDF/keyword matching and user/scan persistence |
| PDF extraction | Apache PDFBox / FontBox | 2.0.24 | Reads the uploaded PDF stream in memory and extracts text |
| NLP | Apache OpenNLP | 2.1.1 | Tokenizes and POS-tags the job description |
| Data access | Spring Data JPA / PostgreSQL JDBC | 3.0.2 / managed | Persists `users` and `scans` (with `text[]` keyword columns) |
| Utility | Lombok, Commons IO | 1.18.36 / 2.11.0 | Boilerplate generation (`@Data`, `@RequiredArgsConstructor`), stopword reading |
| Frontend | React, Vite, Tailwind CSS | 19.3.1 / 8.4.2 / 4.3.5 | SPA UI (`frontend/`), routing (`react-router-dom` 7.18.7), GSAP animations |
| Auth (client) | `@supabase/supabase-js` | 2.120.0 | Client-side Google OAuth and email/password authentication |

## High-level architecture

```mermaid
flowchart LR
    U["Browser (React SPA on Vercel)"] -->|"OAuth / Email Auth"| SA["Supabase Auth"]
    U -->|"POST /check-resume (file, desc)"| C["AtsCheckerController (Render)"]
    U -->|"POST /save-scan, GET /history"| C
    C --> S["AtsCheckerService"]
    C --> SS["ScanService"]
    S -->|"file"| P["ScanPdfService (PDFBox)"]
    S -->|"desc"| K["KeywordExtractorService (OpenNLP)"]
    SS --> R["UserRepository / ScanRepository"]
    R -->|"Spring Data JPA"| DB["PostgreSQL (Supabase)"]
```

## Frontend architecture

- `frontend/` is a Vite + React 19 single-page app styled with Tailwind CSS v4. `npm run build` emits a static bundle to `frontend/dist`; there is no server-side rendering.
- Routing is client-side (`react-router-dom` in `src/main.jsx`):
  - `/` (`Landing.jsx`): Public landing page with hero section and `ScanForm`.
  - `/login` (`Login.jsx`): Supabase Auth sign-in/sign-up (Google OAuth + email/password).
  - `/dashboard` (`Dashboard.jsx`, wrapped in `ProtectedRoute`): Tabbed view for running a **New Scan** or browsing **Scan History** (`GET /history?email=...`).
  - `/loading` (`Loading.jsx`, wrapped in `ProtectedRoute`): Fires `POST /check-resume` on mount, displays progress steps and a cold-start notice after 5s, and navigates to `/result`.
  - `/result` (`Result.jsx`, wrapped in `ProtectedRoute`): Renders the animated score ring, matched/missing keyword pills, and automatically calls `POST /save-scan` once for signed-in users (unless opened from history with `fromHistory: true`).
  - Unknown paths redirect to `/`.
- `main.jsx` deliberately omits `React.StrictMode` so the dev-only double-mount does not fire the `/check-resume` `POST` twice.
- `src/api.js` owns backend HTTP calls (`analyzeResume`, `saveScan`, `fetchHistory`, `parseScore`), deriving `API_BASE` by stripping `/check-resume` from `import.meta.env.VITE_API_URL`.
- `src/lib/supabaseClient.js` initializes the Supabase client from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; `src/lib/useSession.js` subscribes to `supabase.auth.onAuthStateChange`; `src/components/ProtectedRoute.jsx` redirects unauthenticated visitors to `/login`.
- Animations use GSAP (`src/lib/gsap.js`, `src/components/Backdrop.jsx`, `Landing.jsx`, `Loading.jsx`, `Result.jsx`).
- `frontend/vercel.json` rewrites non-asset paths to `/index.html` so deep links and refreshes on `/dashboard`, `/loading`, or `/result` work in production.

## Backend architecture

```mermaid
classDiagram
    class AtsCheckerController {
      +generateAtsDetails(MultipartFile file, String desc) ATSDetail
      +saveScan(SaveScanRequest request) Scan
      +history(String email) List~Scan~
    }
    class AtsCheckerService {
      +generateAtsDetails(MultipartFile file, String desc) ATSDetail
    }
    class ScanPdfService {
      +scanPdfFromFile(MultipartFile file) String
    }
    class KeywordExtractorService {
      +extractKeywords(String inputText) Set~String~
    }
    class ScanService {
      +saveScan(SaveScanRequest request) Scan
      +history(String email) List~Scan~
    }
    class UserRepository {
      +findByEmail(String email) Optional~User~
    }
    class ScanRepository {
      +findByUserOrderByCreatedAtDesc(User user) List~Scan~
    }
    AtsCheckerController --> AtsCheckerService
    AtsCheckerController --> ScanService
    AtsCheckerService --> ScanPdfService
    AtsCheckerService --> KeywordExtractorService
    ScanService --> UserRepository
    ScanService --> ScanRepository
```

### Request lifecycle

#### Resume analysis (`POST /check-resume`)
1. `AtsCheckerController.generateAtsDetails(file, desc)` receives the `multipart/form-data` request.
2. `AtsCheckerService.generateAtsDetails` calls `ScanPdfService.scanPdfFromFile(file)` to extract and lowercase text with `PDDocument.load` and `PDFTextStripper`.
3. `KeywordExtractorService.extractKeywords(desc)` tokenizes and POS-tags the job description, keeps noun/adjective tokens, removes stopwords, and returns a `LinkedHashSet<String>`.
4. `AtsCheckerService` lowercases each keyword and checks `pdfContent.contains(keyword)` to partition matched and unmatched sets.
5. Match percentage is computed as `matched / total * 100`, formatted to two decimals, and suffixed with `"% of keywords matched"` in `ATSDetail`.

#### Scan persistence (`POST /save-scan`) and history (`GET /history`)
1. `ScanService.saveScan(request)` validates that `email` is non-blank (throwing `ResponseStatusException(HttpStatus.BAD_REQUEST)` otherwise), looks up `User` by email via `UserRepository.findByEmail`, or creates and saves a new `User` row.
2. It maps `fileName`, `matchPercentage`, `totalKeywords`, `matchedKeywords`, and `unmatchedKeywords` into a new `Scan` entity and persists it via `ScanRepository.save`.
3. `ScanService.history(email)` validates `email` is non-blank, looks up the `User`, and returns `ScanRepository.findByUserOrderByCreatedAtDesc(user)` (or an empty list if the email is not found).

### Keyword extraction details

- Models and stopwords are loaded once at startup by `@PostConstruct init()` from the classpath (`/en-token.bin`, `/en-pos-maxent.bin`, `/stopwords.txt`). Missing resources throw `IllegalStateException`.
- Tokens tagged `N*` (nouns) or `J*` (adjectives) are kept.
- Tokens containing `/` are split and added without lowercasing or stopword filtering.
- Other tokens have bracketed tags and non-alphanumeric characters stripped, are lowercased, and are filtered against `stopwords.txt`.

### Matching details

- Matching is a raw substring test (`String.contains`) on lowercased PDF text and lowercased keywords, not a word-boundary or phrase match.
- `totalKeywords` retains extracted casing; `unMatchedKeywords` is lowercased.
- Matched keywords are computed locally in `AtsCheckerService` and are not returned in `ATSDetail` (the frontend derives them by subtracting `unMatchedKeywords` from `totalKeywords`, and sends all three lists to `/save-scan`).

## Database architecture

PostgreSQL (hosted on Supabase) accessed via Spring Data JPA (`spring.jpa.hibernate.ddl-auto=update`, `PostgreSQLDialect`). There is no Flyway/Liquibase migration tool. `AtsCheckerApplication` pins the JVM default timezone to `UTC` at startup because PgJDBC sends it in the startup packet and PostgreSQL rejects legacy zone IDs such as `Asia/Calcutta`.

### Entities and relationships

```mermaid
erDiagram
    users ||--o{ scans : "has"
    users {
      uuid id PK
      varchar email UK
      timestamptz created_at
    }
    scans {
      uuid id PK
      uuid user_id FK
      varchar file_name
      double precision match_percentage
      text[] total_keywords
      text[] matched_keywords
      text[] unmatched_keywords
      timestamptz created_at
    }
```

- `User` (`users` table—`user` is reserved in PostgreSQL): `UUID id`, unique non-null `email`, `Instant createdAt` (`@CreationTimestamp`).
- `Scan` (`scans` table): `UUID id`, `@ManyToOne(fetch = FetchType.LAZY, optional = false)` `User user` (`@JsonIgnore` so `User` is not serialized in responses), `String fileName`, `Double matchPercentage`, `List<String>` fields stored as PostgreSQL `text[]` columns (`totalKeywords`, `matchedKeywords`, `unmatchedKeywords`), and `Instant createdAt`.
- DTOs: `ATSDetail` (`totalKeywords`, `unMatchedKeywords`, `matchPercentage`) and `SaveScanRequest` (`email`, `fileName`, `matchPercentage`, `totalKeywords`, `matchedKeywords`, `unmatchedKeywords`).

## API communication flow

```mermaid
sequenceDiagram
    autonumber
    participant FE as React SPA (Vercel)
    participant C as AtsCheckerController
    participant AS as AtsCheckerService
    participant SS as ScanService
    participant DB as PostgreSQL (Supabase)
    FE->>C: POST /check-resume (file, desc)
    C->>AS: generateAtsDetails(file, desc)
    AS-->>C: ATSDetail
    C-->>FE: JSON (totalKeywords, unMatchedKeywords, matchPercentage)
    FE->>C: POST /save-scan (SaveScanRequest)
    C->>SS: saveScan(request)
    SS->>DB: Upsert User + Insert Scan
    DB-->>SS: Scan
    SS-->>C: Scan
    C-->>FE: JSON (Scan without user)
```

### Endpoint contracts

| Endpoint | Method | Content / Params | Response | Auth / Error behavior |
|---|---|---|---|---|
| `/check-resume` | `POST` | `multipart/form-data`: `file` (PDF), `desc` (text) | `ATSDetail` JSON | Public; `IOException` surfaces as Spring 500 |
| `/save-scan` | `POST` | `application/json`: `SaveScanRequest` | `Scan` JSON (flat, no `user`) | Public (client-supplied email); 400 if `email` blank |
| `/history` | `GET` | Query param: `email` | `List<Scan>` JSON (newest first, or `[]`) | Public (client-supplied email); 400 if `email` blank |

## Authentication and authorization flow

Authentication is **client-side only** via Supabase Auth (`Login.jsx`, `useSession.js`, `ProtectedRoute.jsx`) supporting Google OAuth and email/password.

- On the frontend, `ProtectedRoute` restricts `/dashboard`, `/loading`, and `/result` to visitors with an active Supabase session.
- On the backend, **no authentication or JWT verification exists**. All endpoints are public, and `/save-scan` and `/history` trust the `email` supplied by the client. CORS is restricted via `CorsConfig` (`cors.allowed-origins`) to the deployed Vercel origin and localhost dev origins, while server-side JWT verification remains pending for production hardening.

## External integrations

| Integration | Type | Notes |
|---|---|---|
| OpenNLP models & stopwords | Classpath resources | `en-token.bin`, `en-pos-maxent.bin`, `stopwords.txt` bundled in the JAR |
| Apache PDFBox | Library | In-memory PDF parsing, no network |
| Supabase Auth | Frontend SDK | Google OAuth and email/password via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` |
| Supabase PostgreSQL | Backend JDBC | Connected via `DB_URL`, `DB_USER`, `DB_PASSWORD` (IPv4 session pooler required on IPv4-only hosts) |

## Deployment topology

```mermaid
flowchart LR
    U["Browser"] -->|"GET /"| V["Vercel: React SPA (frontend/dist)"]
    U -->|"Auth"| SA["Supabase Auth"]
    V -->|"HTTPS API calls"| R["Render: Docker container (Spring Boot)"]
    R -->|"PgJDBC"| DB["Supabase PostgreSQL"]
```

- **Frontend**: Vercel, project `resume_analyzer`, root directory `frontend/`, Vite preset (`npm run build` → `dist/`), with `frontend/vercel.json` rewriting routes to `/index.html`.
- **Backend**: Render web service using the multi-stage `Dockerfile` (Maven 3.9 + Temurin 17 JRE), binding `$PORT`. Free Render instances suspend after inactivity, causing a cold start on the next request.

## Configuration

- `src/main/resources/application.properties`:
  - `server.port=${PORT:8001}`
  - `spring.datasource.url=${DB_URL}`
  - `spring.datasource.username=${DB_USER:postgres}`
  - `spring.datasource.password=${DB_PASSWORD}`
  - `spring.jpa.hibernate.ddl-auto=update`
  - `spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect`
  - `spring.datasource.hikari.maximum-pool-size=${DB_POOL_SIZE:3}`, `spring.datasource.hikari.minimum-idle=1` (the Supabase session pooler allows 15 clients in total, so each instance must stay small for a deploy overlap to fit)
  - `cors.allowed-origins=${CORS_ORIGINS:http://localhost:5173,http://127.0.0.1:5173,https://resumeanalyzer-srk-8991.vercel.app}`
- `frontend/.env`: `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Vite inlines `VITE_*` variables at build time).

## Important architectural decisions (as currently implemented)

| Decision | Implementation | Consequence |
|---|---|---|
| POS-based keyword extraction | Keep nouns (`N*`) and adjectives (`J*`), drop other tags | Captures domain terms but misses verbs and multi-word phrases |
| Substring matching | `pdfContent.contains(keyword)` | Simple, but causes false positives (e.g., `java` in `javascript`) and `NaN` on 0 keywords |
| Classpath model loading | `getResourceAsStream("/en-token.bin")` etc. | Runs from any working directory and inside the packaged JAR |
| Client-side-only auth | Supabase Auth in React SPA; unauthenticated Spring endpoints | Fast iteration, but `/save-scan` and `/history` trust client-supplied email |
| JPA `text[]` columns + UTC pin | `Scan` maps keyword lists to `text[]`; `AtsCheckerApplication` pins UTC | Matches Supabase schema and avoids PgJDBC timezone rejection |
| No automated tests | No `src/test` directory | Behavior is verified manually via builds and smoke tests |

## Verification status

See `docs/tracking.md` for detailed verification logs. Both the core `/check-resume` analysis flow and the `/save-scan` + `/history` persistence flow against PostgreSQL (local Docker and live Supabase via the IPv4 session pooler) have been verified via builds and API smoke tests; full authenticated browser sign-in end-to-end and Docker container execution remain unverified.
