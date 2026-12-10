# AGENTS.md

## Project overview

Resume Analyzer / ATS Checker (`Resume-ATS-Checker`, artifact `resumeatschecker`) is a Spring Boot REST service. It extracts text from an uploaded PDF resume with Apache PDFBox, extracts keywords from a pasted job description with Apache OpenNLP, and returns the percentage of job-description keywords found in the resume plus the unmatched keywords. The frontend is a standalone static page (`index.html`) that calls the API.

Current state: analyzer plus a signed-in dashboard with saved scan history (React SPA on Vercel, Spring API on Render, PostgreSQL via JPA). No automated tests; authentication is client-side only. See `docs/tracking.md` for verified status.

## Technology stack

- Java 17 language level (built successfully with JDK 23.0.2, Maven 3.9.16)
- Spring Boot 3.0.2 (`spring-boot-starter-web`, `spring-boot-starter-data-jpa`, embedded Tomcat)
- Apache PDFBox 2.0.24 + FontBox 2.0.24 (PDF text extraction)
- Apache OpenNLP 2.1.1 (tokenizer and part-of-speech tagger)
- Lombok (`@Data`, `@RequiredArgsConstructor`), Commons IO 2.11.0
- Frontend: React 19 + Vite 8 + Tailwind CSS v4 SPA in `frontend/` (`react-router-dom`, GSAP). Deployed as a static build to Vercel. The legacy static `index.html` at the repository root is kept for reference and is **not** what gets deployed.
- PostgreSQL (Supabase) via Spring Data JPA; no message broker. Authentication is Supabase (client-side) in the SPA only — the Java API is still public

## Project structure

```text
pom.xml
Dockerfile
README.md
index.html                            legacy static page, not deployed
frontend/                             React SPA (deployed to Vercel)
  index.html                          Vite entry
  package.json                        npm scripts: dev, build, preview
  vite.config.js                      react + tailwind plugins
  vercel.json                         SPA rewrite to /index.html
  .env                                VITE_API_URL (tracked; points at Render)
  src/main.jsx                        router: / , /login , /dashboard , /loading , /result
  src/api.js                          /check-resume, /save-scan, /history
  src/pages/                          Landing.jsx, Login.jsx, Dashboard.jsx, Loading.jsx, Result.jsx
  src/components/Backdrop.jsx         GSAP background
  src/components/ScanForm.jsx         resume + description form (landing + dashboard)
  src/components/ProtectedRoute.jsx   session guard
  src/lib/supabaseClient.js           Supabase client
  src/lib/useSession.js
  src/lib/gsap.js
  src/index.css                       Tailwind v4 entry
  src/images/bg.jpg
src/main/java/com/resume/ats/check/
  AtsCheckerApplication.java          Spring Boot entry point (pins JVM zone to UTC)
  controller/AtsCheckerController.java
  models/ATSDetail.java               /check-resume response DTO
  models/User.java                    JPA entity (table `users`)
  models/Scan.java                    JPA entity (table `scans`)
  models/SaveScanRequest.java         /save-scan request DTO
  repository/UserRepository.java
  repository/ScanRepository.java
  service/AtsCheckerService.java      orchestration + matching
  service/KeywordExtractorService.java
  service/ScanPdfService.java
  service/ScanService.java            scan persistence + history
src/main/resources/
  application.properties              port + datasource placeholders (env vars only)
  application-local.properties        local secrets; gitignored, never commit
  en-token.bin                        OpenNLP tokenizer model
  en-pos-maxent.bin                   OpenNLP POS model
  stopwords.txt
```

`target/` is build output and is ignored by Git. `.opencode/` contains generated third-party UI/UX skills and is currently untracked.

## Architectural conventions

- Layering: `controller` handles HTTP, `AtsCheckerService` orchestrates, helper services (`ScanPdfService`, `KeywordExtractorService`) do the work. Keep business logic out of the controller.
- `ATSDetail` is the public response shape. Do not expose internal types.
- The API is stateless. Do not introduce server-side sessions.
- The frontend is not served by Spring; it is served separately (historically `http://127.0.0.1:5500`). Do not assume same-origin.
- There is no persistence layer. Do not add database code under the current scope.
- NLP models and stopwords are loaded from the classpath (`/en-token.bin`, `/en-pos-maxent.bin`, `/stopwords.txt`), so the app does not depend on the working directory.

## Coding standards

- Target Java 17 syntax even when a newer JDK is installed.
- Use constructor injection (`@RequiredArgsConstructor`); do not add field injection.
- Keep HTTP mapping in `@RestController` and processing in `@Service`.
- Return DTOs, not framework types such as `ResponseEntity`, unless the API contract is deliberately changed.
- Prefer the existing dependency set; do not add libraries without recording the reason in `docs/tracking.md`.
- Match existing formatting: tab indentation in Java source, standard Maven XML formatting.

## Naming conventions

- Root package `com.resume.ats.check`; subpackages `controller`, `service`, `models`.
- Controllers end in `Controller`, services in `Service`, DTOs use the existing business name (`ATSDetail`).
- Endpoint paths are lowercase-kebab (`/check-resume`).
- Multipart field names are part of the frontend contract: `file` (PDF) and `desc` (job description).
- Keep the existing resource filenames (`en-token.bin`, `en-pos-maxent.bin`, `stopwords.txt`).

## Error-handling conventions

- Current implementation declares `throws IOException` and has no `@ControllerAdvice`; failures surface as Spring's default error response (HTTP 500).
- Do not silently swallow exceptions. If error handling is added, keep the existing endpoint's success contract intact and document any versioned change.
- Guard calculation edge cases when changing logic. For example, an empty keyword set currently produces a `NaN` percentage.

## Security requirements

- No authentication or authorization exists; the endpoint is public. Do not document or imply otherwise.
- CORS is currently open (`@CrossOrigin(origins = "*")` in `AtsCheckerController`) so cloud frontends can call the API. It must be restricted to the real frontend origin before production. Change it only deliberately and record why.
- Uploads currently have no type/size validation. Any new upload handling must validate content type/extension and size before parsing.
- Never commit secrets or private keys. `frontend/.env` is tracked and holds the Supabase **publishable** key, which is safe to expose because Vite inlines it into the client bundle anyway. Never commit a `service_role` key or any other private credential.
- Resume contents are sensitive personal data. Do not log or persist resumes without an explicit requirement.

## Database conventions

- PostgreSQL through Spring Data JPA. Entities live in `models/`, repositories in `repository/`; schema is created by `spring.jpa.hibernate.ddl-auto=update` (no Flyway/Liquibase, no migrations).
- Tables: `users` (UUID id, unique email, created_at) and `scans` (UUID id, user_id FK, file_name, match_percentage, created_at) with `scan_total_keywords`, `scan_matched_keywords`, `scan_unmatched_keywords` element-collection tables. `user` is reserved in PostgreSQL, so the table is `users`.
- Credentials never live in Git: `application.properties` only holds `${DB_URL}` / `${DB_USER}` / `${DB_PASSWORD}` placeholders, and `application-local.properties` is gitignored.
- Run locally with a real database, e.g. `docker run -e POSTGRES_PASSWORD=... -p 5432:5432 postgres:17`, then pass `--spring.datasource.url=... --spring.datasource.username=... --spring.datasource.password=...`.
- Startup requires those datasource values; there is no in-memory/H2 fallback. Keep the JVM default zone at UTC (`AtsCheckerApplication`) — PgJDBC sends it in the startup packet and PostgreSQL rejects legacy ids such as `Asia/Calcutta`.
- Persistence must stay server-verified only. Do not trust an email supplied by the client (both `/save-scan` and `/history` currently do); that is a known gap recorded in `docs/tracking.md`.

## API development conventions

- Existing endpoint: `POST /check-resume`, `multipart/form-data`.
  - `file`: PDF resume
  - `desc`: job description text
- `POST /save-scan` (JSON): `{email, fileName, matchPercentage, totalKeywords, matchedKeywords, unmatchedKeywords}`. Upserts the user by email and returns the saved scan (flat JSON: `id`, `fileName`, `matchPercentage`, keyword arrays, `createdAt`; no user object).
- `GET /history?email={email}`: that user's scans, newest first; unknown email returns `[]`.
- Response JSON (produced from `ATSDetail`):
  - `totalKeywords`: array of keywords extracted from the job description
  - `unMatchedKeywords`: array of those keywords not found in the resume
  - `matchPercentage`: human-readable string, for example `"70.00% of keywords matched"`
- Preserve backward compatibility. Add a new versioned endpoint instead of silently changing this shape.
- There is no API versioning, pagination, or standard error schema yet. Do not claim there is.

## Build, run, and test

Run from the repository root so model paths resolve:

```powershell
mvn clean package -DskipTests
java -jar target\resumeatschecker.jar
```

- `pom.xml` sets `<java.version>17</java.version>` and overrides Lombok to `1.18.36` with `annotationProcessorPaths` so the build works on JDK 21+/23.
- There is no `src/test` directory and no test dependency. `mvn test` runs zero tests; do not report "tests pass".
- API smoke test with a real PDF:

```powershell
curl.exe -s -F "file=@resume.pdf;type=application/pdf" -F "desc=Java Spring Boot SQL Docker" http://localhost:8001/check-resume
```

- Frontend (React SPA):

```powershell
cd frontend
npm install
npm run dev      # Vite dev server
npm run build    # production build into frontend/dist
```

- The SPA reads `VITE_API_URL` from `frontend/.env` (currently the deployed Render endpoint). For local backend testing set it to `http://localhost:8001/check-resume`. CORS is restricted to `cors.allowed-origins`, which includes `http://localhost:5173` by default.
- Vercel builds from `frontend/` (Vite preset, output `dist`); `frontend/vercel.json` rewrites unknown paths to `index.html` so `/loading` and `/result` survive a refresh.
- Whole stack in Docker:

```powershell
# one-time: put DB_URL / DB_USER / DB_PASSWORD / PORT into the gitignored docker.env
docker compose up -d --build    # api on :8001, Vite dev server on :5173
docker compose logs -f
docker compose down
```

`docker-compose.yml` builds the `api` service from the existing `Dockerfile` and runs the frontend from `node:22-alpine` (`npm ci && npm run dev --host 0.0.0.0`). Never commit `docker.env`.

## Git and change-management rules

- Keep each change scoped; do not modify unrelated files.
- Do not commit `target/`, `.idea/`, or `*.iml`. Note: `server.log` is currently tracked and should be removed from version control in a dedicated change.
- Make small commits with descriptive messages. Do not force-push or rewrite unrelated history.
- Decide deliberately whether `.opencode/` (third-party UI/UX skills, CC-BY-NC-4.0) belongs in the repository.
- After meaningful work, update `docs/tracking.md`. Update `docs/architecture.md` only for architecture-level changes.

## Documentation maintenance rules

### AGENTS.md

Update only when project-wide conventions, the technology stack, build/test procedures, or permanent agent instructions change. Do not update it for ordinary feature work.

### docs/architecture.md

Update whenever a change materially affects application architecture, database structure/relationships, API contracts, authentication/authorization, frontend-backend communication, external integrations, or major technical decisions. Do not update it for ordinary implementation changes.

### docs/tracking.md

After meaningful development work: update completed and in-progress features, add newly discovered bugs, update technical debt, and reassess pending tasks. Mark work completed only after implementation and appropriate verification. If tests fail or cannot be run, record that limitation explicitly.

### opencode.json

Update `opencode.json` only when OpenCode configuration actually needs to change. Never modify configuration just to document an application-code change.

## Before every task

1. Read `AGENTS.md` before modifying the project.
2. Consult `docs/architecture.md` before making architectural changes.
3. Consult `docs/tracking.md` to understand current status.
4. Keep documentation consistent with the implementation. Never invent features, APIs, relationships, or completion statuses.
5. Do not overwrite existing documentation without examining it, and avoid duplicating information across Markdown files.
6. Do not expose secrets, credentials, or sensitive environment variables.
