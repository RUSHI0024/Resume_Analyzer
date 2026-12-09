# Architecture

Last verified against source: 2026-12-08.

## System overview

Resume Analyzer is a stateless Spring Boot REST service plus a standalone static HTML page. The browser uploads a PDF resume and a job description; the backend extracts resume text with PDFBox, extracts keywords from the description with OpenNLP, and compares them with a substring check. The response contains the keyword match percentage and the unmatched keyword list.

There is no database, authentication layer, or server-side external integration.

## Technology stack and responsibilities

| Layer | Technology | Version | Responsibility |
|---|---|---|---|
| HTTP | Spring Boot Web / embedded Tomcat | 3.0.2 | Serves the REST API on port 8001 |
| Controller | `AtsCheckerController` | — | Maps `POST /check-resume`, applies CORS |
| Orchestration | `AtsCheckerService` | — | Calls PDF and keyword services, performs matching, builds response |
| PDF extraction | Apache PDFBox / FontBox | 2.0.24 | Reads the uploaded PDF stream and extracts text |
| NLP | Apache OpenNLP | 2.1.1 | Tokenizes and POS-tags the job description |
| Utility | Lombok, Commons IO | managed / 2.11.0 | Boilerplate generation, stopword file reading |
| Frontend | Plain HTML/CSS/JS | none | Upload form, calls the API, renders result |

## High-level architecture

```mermaid
flowchart LR
    FE["index.html (browser)"] -->|"POST /check-resume (file, desc)"| C["AtsCheckerController"]
    C --> S["AtsCheckerService"]
    S -->|"file"| P["ScanPdfService"]
    S -->|"desc"| K["KeywordExtractorService"]
    P -->|"PDFBox 2.0.24"| RT["Resume text (lowercase)"]
    K -->|"OpenNLP 2.1.1 + stopwords.txt"| KS["Job keywords (Set)"]
    RT --> S
    KS --> S
    S -->|"ATSDetail"| C
    C -->|"JSON"| FE
```

## Frontend architecture

- `frontend/` is a Vite + React 19 single-page app styled with Tailwind CSS v4. `npm run build` emits a static bundle to `frontend/dist`; there is no server-side rendering.
- Routing is client-side (`react-router-dom`): `/` is the upload form, `/loading` shows progress while the request runs, `/result` renders the analysis. Unknown paths redirect to `/`.
- `src/api.js` owns the backend call: it posts `FormData` with `file` and `desc` to `import.meta.env.VITE_API_URL`, rejects non-2xx responses, and normalises `matchPercentage` (accepts either a number or the legacy `"83.33% of keywords matched"` string).
- The API URL comes from `frontend/.env` (`VITE_API_URL`), which Vite inlines at build time. It is tracked in Git; changing it requires a rebuild, not just a restart.
- Animations use GSAP (`src/components/Backdrop.jsx`, `src/lib/gsap.js`). `main.jsx` deliberately omits `StrictMode` so the dev double-mount cannot fire the analyze POST twice.
- `frontend/vercel.json` rewrites non-asset paths to `/index.html`, which is what keeps `/result` working when opened directly.
- The legacy root `index.html` is a plain-HTML page kept for reference; it is not part of the deployed build.

## Backend architecture

```mermaid
classDiagram
    class AtsCheckerController {
      +generateAtsDetails(MultipartFile file, String desc) ATSDetail
    }
    class AtsCheckerService {
      +generateAtsDetails(MultipartFile file, String desc) ATSDetail
    }
    class ScanPdfService {
      +scanPdfFromFile(MultipartFile file) String
    }
    class KeywordExtractorService {
      +extractKeywords(String inputText) Set
    }
    class ATSDetail {
      +Set totalKeywords
      +Set unMatchedKeywords
      +String matchPercentage
    }
    AtsCheckerController --> AtsCheckerService
    AtsCheckerService --> ScanPdfService
    AtsCheckerService --> KeywordExtractorService
    AtsCheckerService --> ATSDetail
```

### Request lifecycle

1. `AtsCheckerController.generateAtsDetails(file, desc)` receives the multipart request. `@CrossOrigin` allows all origins (`"*"`).
2. `AtsCheckerService.generateAtsDetails` calls `ScanPdfService.scanPdfFromFile(file)`.
3. `ScanPdfService` loads the PDF with `PDDocument.load(file.getInputStream())`, extracts text with `PDFTextStripper`, lowercases it, and closes the document.
4. `KeywordExtractorService.extractKeywords(desc)` tokenizes and POS-tags the description, keeps noun/adjective tokens, removes stopwords, and returns a `LinkedHashSet<String>`.
5. `AtsCheckerService` iterates the keywords, lowercases each, and checks `pdfContent.contains(keyword)`.
6. Matched and unmatched sets are built. The percentage is `matched / total * 100`, formatted to two decimals and suffixed with `"% of keywords matched"`.
7. The controller returns `ATSDetail`, serialized by Jackson.

### Keyword extraction details

- Models and stopwords are loaded once at startup by an instance `@PostConstruct` method (`init`) from the classpath using `getClass().getResourceAsStream("/en-token.bin")`, `getClass().getResourceAsStream("/en-pos-maxent.bin")` and `getClass().getResourceAsStream("/stopwords.txt")`. A missing resource throws `IllegalStateException`. Streams are closed with try-with-resources.
- `stopwords.txt` is read with `IOUtils.readLines`.
- Tokens tagged `N*` (nouns) or `J*` (adjectives) are kept.
- Tokens containing `/` are split and added without lowercasing or stopword filtering.
- Other tokens have non-alphanumeric characters replaced, are lowercased, and are skipped if present in the stopword list.
- Output order follows insertion order (`LinkedHashSet`).

### Matching details

- The resume text is lowercased in `ScanPdfService`.
- Each keyword is lowercased before comparison.
- Matching is a raw substring test (`String.contains`), not a token or phrase match.
- `totalKeywords` retains the extracted casing; `unMatchedKeywords` is lowercased.
- The list of matched keywords is computed locally but is not part of the response.

## Database architecture

None. The project has no datasource configuration, JPA/Hibernate dependency, schema, migration tool, or repository interfaces. All data is held in memory for the duration of a request.

## Important entities and relationships

`ATSDetail` is the only data model. It is a non-persisted response DTO with three fields:

```mermaid
classDiagram
    class ATSDetail {
      +Set~String~ totalKeywords
      +Set~String~ unMatchedKeywords
      +String matchPercentage
    }
```

## API communication flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (index.html)
    participant C as AtsCheckerController
    participant S as AtsCheckerService
    participant P as ScanPdfService
    participant K as KeywordExtractorService
    B->>C: POST /check-resume (file, desc)
    C->>S: generateAtsDetails(file, desc)
    S->>P: scanPdfFromFile(file)
    P-->>S: lowercased PDF text
    S->>K: extractKeywords(desc)
    K-->>S: keyword set
    S->>S: contains() match + percentage
    S-->>C: ATSDetail
    C-->>B: JSON response
```

### Endpoint contract

| Property | Value |
|---|---|
| Method | `POST` |
| Path | `/check-resume` |
| Content type | `multipart/form-data` |
| Request fields | `file` (PDF), `desc` (job description text) |
| Success response | `{"totalKeywords": [...], "unMatchedKeywords": [...], "matchPercentage": "..."}` |
| CORS | `*` (all origins) |
| Authentication | None |
| Error response | Spring Boot default error response; no custom schema |

## Authentication and authorization flow

None implemented. The endpoint is public and unauthenticated. CORS is a browser access-control mechanism, not authentication. There are no users, roles, tokens, sessions, or protected routes.

## External integrations

| Integration | Type | Notes |
|---|---|---|
| OpenNLP models | Classpath resources | `en-token.bin`, `en-pos-maxent.bin`; read from the JAR classpath |
| Stopword list | Classpath resource | `stopwords.txt` |
| PDFBox | Library | Local, no network |
| iStockPhoto background | Browser only | Hardcoded URL in `index.html`; not used by the backend |

The backend makes no outbound network calls.

## Deployment topology

```mermaid
flowchart LR
    U["Browser"] -->|"GET /"| V["Vercel: React SPA (frontend/dist)"]
    V -->|"POST /check-resume (file, desc)"| R["Render: Docker container"]
    R -->|"ATSDetail JSON"| V
```

- Frontend: Vercel, Hobby plan, project `resume_analyzer`. Root directory `frontend/`, framework preset Vite, build `npm run build`, output `dist`. The SPA is served at the root URL with a rewrite to `index.html` for client-side routes.
- Backend: Render web service, Docker runtime, free instance. The image is built from `Dockerfile` (multi-stage Maven) inside Render; the app binds `$PORT`.
- The two hosts are different origins, which is why CORS `*` is required for the browser call.
- Free Render instances suspend after inactivity; the first request afterwards waits for a cold start.

## Configuration

- `src/main/resources/application.properties`: `server.port=${PORT:8001}` — binds Render's `PORT` variable, falls back to 8001 locally.
- Resource names and the CORS origin are hardcoded in Java source.
- No Spring profiles, environment variable files, or `.env` examples exist.

## Important architectural decisions (as currently implemented)

| Decision | Implementation | Consequence |
|---|---|---|
| POS-based keyword extraction | Keep nouns/adjectives, drop other tags | Captures domain terms but loses verbs and multi-word phrases |
| Substring matching | `pdfContent.contains(keyword)` | Simple, but causes false positives and misses format variants |
| Static frontend served separately | `index.html` plus permissive CORS (`*`) | Works from any origin, including a cloud frontend |
| Classpath model loading | `getResourceAsStream("/en-token.bin")` etc. | Runs from any working directory and from inside the packaged JAR |
| Stateless, no persistence | In-memory per request | Simple, but no history or user accounts |
| No automated tests | No `src/test` | Behavior is verified manually only |

## Verification status

Verified by running on 2026-12-08: Maven build, application startup on port 8001, PDF extraction, keyword extraction, matching, JSON response, and CORS (`Access-Control-Allow-Origin: *` for a third-party origin). The repackaged JAR was started from a directory other than the repository root and still served a successful request, confirming classpath model loading.

Not verified: Docker container startup, full browser UI flow, scanned/image-only PDFs, concurrent request behavior, and memory usage under load.
