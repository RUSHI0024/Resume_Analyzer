# Project tracking

Last reviewed: 2026-12-08.

## Completion overview

Working prototype, now deployed: the backend runs on Render and the React frontend on Vercel. The core happy path is implemented and manually verified: upload a text-based PDF, paste a job description, receive keyword match results. Supabase authentication (Google OAuth + email/password) was added to the frontend on 2026-12-09; the publishable key is configured and validated against the Supabase auth endpoint, but a full browser sign-in has not been exercised. A user dashboard with scan history (`/dashboard`) and JPA/PostgreSQL persistence was added the same day; its schema and endpoints were verified against a local PostgreSQL 17 container, **not** against the live Supabase project, because no Supabase MCP server or database password was available on the development machine. It is not production-ready: there are no automated tests, no input validation, no server-side auth (the API stays public), matching is a raw substring heuristic, and CORS is open to all origins.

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
| CORS for any origin (`*`) | Verified | Preflight with `Origin: https://example.com` returned 200 and `Access-Control-Allow-Origin: *` |
| Static upload form and fetch call | Implemented, API verified | Code inspected; browser end-to-end flow not re-run in this pass |
| Backend deployed to Render | Verified | `https://resume-analyzer-yj0r.onrender.com/check-resume` returned HTTP 200 with JSON |
| Frontend deployed to Vercel | Verified | `https://resumeanalyzer-srk-8991.vercel.app` serves the React SPA at the root URL |
| React SPA on Vercel (root dir `frontend/`, Vite preset) | Verified | Build `READY` for `d0315f9`; `/`, `/loading`, `/result` return HTTP 200; bundle contains `VITE_API_URL` |
| SPA deep-link fallback | Verified | `frontend/vercel.json` rewrite; `/result` returns 200 on direct load |
| Supabase auth UI (Google + email/password) | Implemented, build verified | Publishable key accepted by `/auth/v1/token` (real key returned `invalid_credentials`, bogus key returned 401); `npm run build` passes; browser sign-in not exercised |
| Scan persistence schema (JPA + PostgreSQL) | Verified locally | `ddl-auto=update` created `users`, `scans`, `scan_total_keywords`, `scan_matched_keywords`, `scan_unmatched_keywords` on PostgreSQL 17 in Docker; not created on Supabase yet |
| `POST /save-scan` upsert | Verified locally | Two saves for one email reused a single `users` row and produced two `scans`; response is flat JSON (no user object) |
| `GET /history` | Verified locally | Returned two scans newest-first; unknown email returned `[]` |
| Dashboard UI (`/dashboard`, New Scan + Scan History) | Implemented, build verified | `npm run build` passes; browser flow not exercised |

## In progress

Dashboard, scan persistence and the shared scan form are implemented on `feat/react-frontend` and committed locally; nothing has been pushed. The live Supabase database is still empty because the connection string and password could not be retrieved on this machine.

## Pending features (not started)

| Feature | Status | Notes |
|---|---|---|
| Correct matching semantics | Not started | Word boundaries, variant normalization, stemming, synonyms, multi-word phrases |
| Richer response | Not started | Matched keywords, categories, suggestions, resume/job insights |
| Input validation | Not started | File type/size checks, clear 4xx errors |
| Automated tests | Not started | No unit or integration tests |
| Configurable CORS origin | Not started | CORS is `*`; only the port is configurable (via `PORT`) |
| Custom domain | Not started | Default `onrender.com` / `vercel.app` hostnames are in use |
| Server-side authentication | Not started | Auth is frontend-only; `POST /check-resume`, `/save-scan` and `/history` all accept unauthenticated requests |
| Database | Partially done | Entities, repositories and endpoints exist and are verified on a local PostgreSQL 17; the live Supabase database and its tables are not created yet |
| Supabase live deployment | Not started | Needs `DB_URL`, `DB_USER`, `DB_PASSWORD` on Render plus one ddl-auto run against the Supabase project |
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
7. **Docker image never built.** The Dockerfile now builds the JAR inside the image (multi-stage Maven) and the port comes from `PORT`, but Docker Desktop was not running on the development machine, so `docker build` and container startup remain unverified.
8. **No upload validation.** File type, extension, and size are unchecked. Invalid or corrupt PDFs propagate `IOException` and return HTTP 500.
9. **Scanned PDFs unsupported.** PDFBox extracts no text from image-only PDFs; the result is 0% or `NaN` with no warning.
10. **CORS open to all origins.** `@CrossOrigin(origins = "*")` was set deliberately for cloud frontends; it must be narrowed to the real frontend origin before production. (Verified via preflight response.)
11. **Static shared NLP instances.** Tokenizer, POS tagger, and stopword list are static fields assigned by an instance `@PostConstruct` method. Thread safety under concurrent requests is unverified.
12. **No automated tests.** Behavior is only manually verified. `mvn test` runs zero tests.
13. **Tracked log file.** `server.log` is committed to Git.
14. **README prerequisites incomplete.** The README lists Java 17 and Maven but does not mention the Lombok/JDK compatibility override.
15. **`/history` has no authorization.** It takes `?email=` and returns that email's scans, so anyone who knows an address can read another person's history. Server-side verification of the Supabase session is required before real users exist.
16. **`/save-scan` trusts the client.** The email is taken from the request body, so a caller can write scans into any account.
17. **Startup requires database env vars.** `spring.datasource.url=${DB_URL}` has no default; without `DB_URL`/`DB_PASSWORD` the application fails to start. The Render service must set them or the deployed API breaks.
18. **Timezone pinned in code.** `AtsCheckerApplication` sets the JVM default to UTC because PgJDBC sends the host zone and PostgreSQL 17 rejects legacy ids such as `Asia/Calcutta`. This was a real startup failure, verified and fixed by running against local PostgreSQL.
19. **Supabase tables not created.** The live Supabase project has no `users`/`scans` tables yet; only a local PostgreSQL 17 instance was used for verification.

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
