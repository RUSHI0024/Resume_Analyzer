# Project tracking

Last reviewed: 2026-12-10.

## Completion overview

Working prototype, now deployed: the backend runs on Render and the React frontend on Vercel. The core happy path is implemented and manually verified: upload a text-based PDF, paste a job description, receive keyword match results. Supabase authentication (Google OAuth + email/password) was added to the frontend on 2026-12-09; the publishable key is configured and validated against the Supabase auth endpoint, but a full browser sign-in has not been exercised. A user dashboard with scan history (`/dashboard`) and JPA/PostgreSQL persistence was added the same day. On 2026-12-09 the persistence layer was exercised end-to-end against the **live Supabase project** through the IPv4 session pooler: rows were written to and read back from `users`/`scans`/keyword tables, and `/check-resume` kept working. The direct `db.<ref>.supabase.co` host is IPv6-only and unreachable from the development machine, so the pooler is required. It is not production-ready: there are no automated tests, no input validation, no server-side auth (the API stays public), matching is a raw substring heuristic, and CORS is restricted to configured origins (`cors.allowed-origins`).

## Verification evidence (2026-12-08)

- Environment: Windows 11, JDK 23.0.2, Maven 3.9.16.
- `mvn -q -DskipTests package` succeeded and produced `target/resumeatschecker.jar`.
- The application started and listened on port 8001.
- A generated text PDF plus a job description returned:
  `{"totalKeywords":["java","developer","spring","boot","sql","docker","kubernetes","aws","rest","experience"],"unMatchedKeywords":["kubernetes","developer","aws"],"matchPercentage":"70.00% of keywords matched"}`
- CORS preflight test (before the change): `Origin: http://127.0.0.1:5500` returned HTTP 200 with `Access-Control-Allow-Origin`; `Origin: null` returned HTTP 403.
- Cloud-prep refactor verified: the repackaged JAR was started from `%TEMP%` (not the repository root); OpenNLP models and stopwords loaded from the classpath, the endpoint returned 200, and preflight with `Origin: https://example.com` returned `Access-Control-Allow-Origin: *`.
- Live backend verified: `POST https://resume-analyzer-yj0r.onrender.com/check-resume` (Render, Docker runtime) returned HTTP 200 with `{"totalKeywords":[...],"unMatchedKeywords":["kubernetes"],"matchPercentage":"83.33% of keywords matched"}`.
- Live frontend: `https://resumeanalyzer-srk-8991.vercel.app` serves the app at the root URL (Vercel Hobby, project `resume_analyzer`).
- React SPA deployment verified 2026-12-09: Vercel build for commit `d0315f9` reached `READY` (production, deployment `dpl_B9BTJ256WKpYc95V5qE5qnZWqc9h`). `/`, `/loading` and `/result` each returned HTTP 200, the root HTML contains the React mount point, and the served bundle contains the Render API URL. Browser flow with a real PDF upload was not exercised.
- No automated tests exist; `src/test` is absent.
- React frontend build (2026-12-08): `npm run build` inside `frontend/` succeeded (Vite + React + Tailwind v4). `npm run dev` was not exercised; deployment is verified separately above.

## Verification evidence (2026-12-09)

- `mvn clean compile` → `BUILD SUCCESS`, 12 source files compiled.
- Backend started with `mvn spring-boot:run -Dspring-boot.run.profiles=local`; profile `local` active, Tomcat on 8001, Hibernate ran `ddl-auto=update` (`alter table if exists scan_*_keywords add column keyword varchar(255)`).
- Connected to the live Supabase project through `aws-0-ap-northeast-1.pooler.supabase.com:5432` as `postgres.wtcnbyycryyzplrwhhco`; `\dt` listed `users`, `scans`, `scan_total_keywords`, `scan_matched_keywords`, `scan_unmatched_keywords`.
- `POST /save-scan` with `{"email":"test@example.com","fileName":"resume.pdf","matchPercentage":85.5,...}` → HTTP 200, returned the scan with a UUID and `createdAt`.
- `GET /history?email=test@example.com` → HTTP 200 with that scan; `GET /history?email=nobody@example.com` → `[]`.
- Row counts after the save: `users` 1, `scans` 1, `scan_total_keywords` 2, `scan_matched_keywords` 1, `scan_unmatched_keywords` 1.
- `POST /check-resume` with the same PDF and description → HTTP 200, `83.33% of keywords matched`.
- Frontend dev server on 5173 (Vite 8.4.2); `/`, `/login`, `/dashboard` all HTTP 200; served module reports `VITE_API_URL: http://localhost:8001/check-resume`.
- Local backend restarted from a fresh `mvn clean package -DskipTests` JAR after uncommitted source edits to `SaveScanRequest`, `Scan` and `ScanService` (Postgres `text[]` columns); the previously running JVM served stale `target/classes` and `/save-scan` failed with 500 (`relation "scan_matched_keywords" does not exist`). After rebuild + restart: `/save-scan` → 200 and `/history` returned the saved scan.
- Not verified: an authenticated browser run (no browser automation available and no account credentials), Google OAuth from `http://localhost:5173`, and Render with Supabase env vars.
- Frontend-to-backend contract exercised with the exact payload `Result.jsx` builds: `/check-resume` result (6 keywords, 1 unmatched, 83.33) → `POST /save-scan` → 200 → `GET /history?email=frontend-flow@example.com` returned it. Supabase `scans` then held both test rows joined to their `users` emails.

## Verification evidence (2026-12-10)

- The Render deploy of `2083cb9` failed. Render reported `Port scan timeout reached, no open ports detected`, and the container log showed the Spring context closing (`Closing JPA EntityManagerFactory`, `HikariPool-1 - Shutdown initiated`).
- Root cause reproduced locally: Supabase's **session pooler** (`:5432`) accepts only 15 clients in total, while HikariCP's default `maximum-pool-size` is 10 per instance. A deploy runs the old and new instance at the same time, so the new instance cannot open its startup connection and dies before it binds a port.
  - With two instances connected, a third container of the same image exited with `HikariPool-1 - Exception during pool initialization ... FATAL: (EMAXCONNSESSION) max clients reached in session mode`; `psql` on `:5432` was refused with the same error while those instances were up.
  - Matches production: the deployed API answered `/history` with a transport timeout while the pooler was saturated and HTTP 200 again once the extra sessions were released.
- Fix: `spring.datasource.hikari.maximum-pool-size=${DB_POOL_SIZE:3}` and `minimum-idle=1` in `application.properties`, so each instance takes 3 of the 15 pooler clients.
- Verified after the fix, Render-style (`java -jar` with only `PORT`, `DB_URL`, `DB_USER`, `DB_PASSWORD`; no profile): started in 13.5 s on port 10000, `/check-resume` 200, `/save-scan` 200, `/history` 200; preflight echoed `http://localhost:5173` and the Vercel origin, `https://evil.example` → 403.
- `docker build` (multi-stage Dockerfile) succeeded (351 MB image) and the container started on `PORT` and served `/check-resume` 200, so the Docker path is no longer unverified.
- Local dev servers re-verified after the change: backend 8001 (`/check-resume` 200, `/history` 200) and Vite 5173 (`/`, `/login`, `/dashboard` 200).
- Not verified: the authenticated browser flow.

## Verification evidence (2026-12-10, Docker Compose)

- `docker compose up -d --build` brought the whole stack up: `api` built from the repo `Dockerfile` on `:8001`, `web` running the Vite dev server from `node:22-alpine` on `:5173`.
- API: `/check-resume` → 200 (`83.33% of keywords matched`), `/save-scan` → 200, `/history` → 200; the saved row was deleted afterwards so no test data was left behind.
- Frontend: `/`, `/login`, `/dashboard` → 200; CORS preflight from `http://localhost:5173` echoed the origin.
- Pooler sessions while both containers ran: 4 of 15, so the `DB_POOL_SIZE=3` default holds.
- Database credentials come from the gitignored `docker.env`, which is not committed.

## Completed features

Only items verified by execution are marked verified.

| Feature | Status | Evidence |
|---|---|---|
| Maven build on JDK 23 | Verified | Build succeeded with Lombok `1.18.36` override and explicit annotation processor |
| Spring Boot startup on port 8001 | Verified | Tomcat listening on 8001 |
| PDF text extraction (text-based PDF) | Verified | Endpoint processed a generated PDF |
| Job-description keyword extraction (OpenNLP) | Verified | Response contained noun/adjective keywords with stopwords removed |
| Substring matching and percentage calculation | Verified | Response showed 3 unmatched keywords and 70.00% |
| JSON response contract (`ATSDetail`) | Verified | Response contained `totalKeywords`, `unMatchedKeywords`, `matchPercentage` |
| Classpath model + stopword loading | Verified | JAR served a request when launched from `%TEMP%`, not the repository root |
| CORS restricted to configured origins | Verified | `CorsConfig` reads `cors.allowed-origins`; preflight echoed `http://localhost:5173` and the Vercel origin, returned 403 for `https://evil.example` |
| Static upload form and fetch call | Implemented, API verified | Code inspected; browser end-to-end flow not re-run in this pass |
| Backend deployed to Render | Verified | `https://resume-analyzer-yj0r.onrender.com/check-resume` returned HTTP 200 with JSON |
| Frontend deployed to Vercel | Verified | `https://resumeanalyzer-srk-8991.vercel.app` serves the React SPA at the root URL |
| React SPA on Vercel (root dir `frontend/`, Vite preset) | Verified | Build `READY` for `d0315f9`; `/`, `/loading`, `/result` return HTTP 200; bundle contains `VITE_API_URL` |
| SPA deep-link fallback | Verified | `frontend/vercel.json` rewrite; `/result` returns 200 on direct load |
| Supabase auth UI (Google + email/password) | Implemented, build verified | Publishable key accepted by `/auth/v1/token` (real key returned `invalid_credentials`, bogus key returned 401); `npm run build` passes; browser sign-in not exercised |
| Scan persistence schema (JPA + PostgreSQL) | Verified locally and on Supabase | `users`, `scans`, `scan_total_keywords`, `scan_matched_keywords`, `scan_unmatched_keywords` exist on PostgreSQL 17 in Docker **and** on the live Supabase project |
| `POST /save-scan` upsert | Verified locally and on Supabase | Two saves for one email reused a single `users` row and produced two `scans`; live Supabase returned `200` with the saved scan (`85.5`, keyword arrays echoed back) |
| `GET /history` | Verified locally and on Supabase | Returned scans newest-first; unknown email returned `[]`; live Supabase returned the row written by `/save-scan` |
| Dashboard UI (`/dashboard`, New Scan + Scan History) | Implemented, build verified | `npm run build` passes; history rows show date, file name, colour-coded score, unmatched pills and a **View Details** button that reopens `/result` with `fromHistory` so it is not saved twice; browser flow not exercised |
| Docker image (multi-stage Maven → Temurin 17 JRE) | Verified | `docker build` produced a 351 MB image; the container started on `$PORT` and served `/check-resume` 200 |

## In progress

Dashboard, scan persistence and the shared scan form are implemented and pushed (`feat/react-frontend`, `main`). The live Supabase database is populated (rows verified through the IPv4 session pooler on 2026-12-09 and again on 2026-12-10). The open item is the Render redeploy: the deployed build is still `2083cb9`, whose deploy failed on the session-pooler client cap; the pool fix is verified locally and waiting to be pushed.

## Pending features (not started)

| Feature | Status | Notes |
|---|---|---|
| Correct matching semantics | Not started | Word boundaries, variant normalization, stemming, synonyms, multi-word phrases |
| Richer response | Not started | Matched keywords, categories, suggestions, resume/job insights |
| Input validation | Not started | File type/size checks, clear 4xx errors |
| Automated tests | Not started | No unit or integration tests |
| Configurable CORS origin | Verified | `CorsConfig` (`WebMvcConfigurer`) reads `cors.allowed-origins` (`${CORS_ORIGINS:...}`), defaulting to `localhost:5173`, `127.0.0.1:5173`, and `https://resumeanalyzer-srk-8991.vercel.app`; preflight verified 2026-12-10 (allowed origins echoed, `https://evil.example` → 403) |
| Custom domain | Not started | Default `onrender.com` / `vercel.app` hostnames are in use |
| Server-side authentication | Not started | Auth is frontend-only; `POST /check-resume`, `/save-scan` and `/history` all accept unauthenticated requests |
| Database | Partially done | Entities, repositories and endpoints work against both a local PostgreSQL 17 and the live Supabase database (via the IPv4 session pooler); tables already existed there with a manually created schema |
| Supabase live deployment | Partially done | Render holds the `DB_URL`/`DB_USER`/`DB_PASSWORD` env vars and writes were verified live; the pending piece is a successful redeploy with the pool-size fix |
| OCR for scanned PDFs | Not started | No OCR dependency |
| ATS formatting checks | Not started | No layout/format analysis |

## Known bugs and technical limitations

Code inspection unless marked verified.

1. **Substring matching.** `pdfContent.contains(keyword)` matches inside larger words: `java` matches `javascript`, `aws` matches `laws`. It also misses formatting variants such as `react.js` vs `react js`. (Behavior implied by code; the substring semantics were confirmed by the endpoint response.)
2. **No normalization or morphology.** There is no stemming, lemmatization, synonym map, or punctuation normalization, so `develop` vs `development` and `k8s` vs `kubernetes` do not match.
3. **Division by zero.** If the description yields zero keywords, `matched / 0 * 100` produces `NaN`, and the response says `"NaN% of keywords matched"`.
4. **Possible empty keyword.** Punctuation-only tokens can become an empty string after cleanup; `pdfContent.contains("")` is always true, which would inflate the score.
5. **Inconsistent slash branch.** Tokens containing `/` are split and added without lowercasing or stopword filtering, unlike the normal branch.
6. **Response inconsistency.** `totalKeywords` keeps original casing while `unMatchedKeywords` is lowercased, and matched keywords are not returned.
7. **Session pooler caps clients at 15.** Supabase's session pooler (`:5432`) accepts 15 clients in total, and that cap — not the application — caused the failed Render deploy on 2026-12-10: old and new instance each opened HikariCP's default 10 connections, so the new instance died at startup and Render saw no open port. Hikari is now capped at `DB_POOL_SIZE` (default 3) per instance. The transaction pooler (`:6543`) has a far higher client limit and is the scaling fix, but it needs `prepareThreshold=0` on the JDBC URL.
8. **No upload validation.** File type, extension, and size are unchecked. Invalid or corrupt PDFs propagate `IOException` and return HTTP 500.
9. **Scanned PDFs unsupported.** PDFBox extracts no text from image-only PDFs; the result is 0% or `NaN` with no warning.
10. **CORS restricted by configuration.** `CorsConfig` replaces `@CrossOrigin(origins = "*")` with `cors.allowed-origins` (`${CORS_ORIGINS:...}`), defaulting to localhost Vite dev origins and the Vercel frontend URL. Verified 2026-12-10: allowed origins are echoed back, other origins get 403. Preview deployments on Vercel are not in the default list and need `CORS_ORIGINS`.
11. **Static shared NLP instances.** Tokenizer, POS tagger, and stopword list are static fields assigned by an instance `@PostConstruct` method. Thread safety under concurrent requests is unverified.
12. **No automated tests.** Behavior is only manually verified. `mvn test` runs zero tests.
13. **Tracked log file.** `server.log` is committed to Git.
14. **README prerequisites incomplete.** The README lists Java 17 and Maven but does not mention the Lombok/JDK compatibility override.
15. **`/history` has no authorization.** It takes `?email=` and returns that email's scans, so anyone who knows an address can read another person's history. Server-side verification of the Supabase session is required before real users exist.
16. **`/save-scan` trusts the client.** The email is taken from the request body, so a caller can write scans into any account.
17. **Startup requires database env vars.** `spring.datasource.url=${DB_URL}` has no default; without `DB_URL`/`DB_PASSWORD` the application fails to start. The Render service must set them or the deployed API breaks.
18. **Timezone pinned in code.** `AtsCheckerApplication` sets the JVM default to UTC because PgJDBC sends the host zone and PostgreSQL 17 rejects legacy ids such as `Asia/Calcutta`. This was a real startup failure, verified and fixed by running against local PostgreSQL.
19. **Live Supabase schema was created by hand, not Hibernate.** The `users`/`scans`/keyword tables already existed in Supabase with `gen_random_uuid()` defaults, `ON DELETE CASCADE` FKs and no `not null` on `created_at`, which `ddl-auto=update` does not create. Hibernate only added the `keyword` columns. The three keyword tables still carry an unused legacy column (`total_keywords`, `matched_keywords`, `unmatched_keywords`, all null); the application writes only `keyword`. Dropping them is a manual, deliberate step.
20. **Direct Supabase host is IPv6-only.** `db.wtcnbyycryyzplrwhhco.supabase.co` has no A record and this development machine has no global IPv6, so the direct connection string in the task description fails here. Local runs must use the session pooler (`aws-0-ap-northeast-1.pooler.supabase.com:5432`, user `postgres.wtcnbyycryyzplrwhhco`). Render will hit the same problem unless it uses the pooler too.
21. **`.env.local` is required for local frontend testing.** `frontend/.env` points at Render; `frontend/.env.local` (gitignored) overrides `VITE_API_URL` to `http://localhost:8001/check-resume`. Vite only reads env files at dev-server start, so restart after editing.

## Technical debt

- No automated test suite or CI pipeline.
- Static mutable state (`tokenizer`, `posTagger`, `stopWords`) instead of final instance fields.
- Hardcoded CORS (`*`) and port in source instead of configuration.
- Service layer mixes orchestration, matching, and percentage formatting.
- Response DTO is returned directly, with no validation annotations, versioning, or error schema.
- Build artifact and IDE files are ignored, but `server.log` is tracked.
- No license file or environment examples.

## Next recommended tasks (priority order)

1. Correct matching: token/phrase comparison with word boundaries, canonical alias map, stemming/synonyms, and n-grams for multi-word skills.
2. Add automated tests (JUnit + `MockMvc`) covering matching, edge cases, and the endpoint contract.
3. Guard empty input and zero-keyword cases; return clear 4xx errors instead of `NaN` or HTTP 500.
4. Enrich the response with matched keywords, category breakdowns, suggestions, and resume/job insights.
5. Externalize CORS origin and port; restrict `*` to the deployed frontend.
6. Make deployment reproducible: multi-stage Dockerfile, `$PORT` binding, and a verified live smoke test.
7. Optional, after the above: React UI, database, and authentication.

## Repository notes

- Git: `main` holds the React frontend (`frontend/`); `feat/react-frontend` was fast-forwarded into it on 2026-12-09.
- Untracked: `.opencode/` (third-party UI/UX skills, CC-BY-NC-4.0), `design.txt` (static HTML mockups for the 3 screens).
- Tracked but should be removed from version control: `server.log`.
- Ignored: `target/`, `.idea/`, `*.iml`.
- No CI, linter, formatter, license file, or environment example exists.
