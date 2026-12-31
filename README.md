# 🎯 Resume Analyzer — ATS Checker

> **Will your resume survive the robot?** Upload a PDF resume, paste a job description, and instantly see what percentage of the job's keywords your resume actually matches — plus exactly which keywords you're missing.

![Java](https://img.shields.io/badge/Java-17-E76F00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.0.2-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)

🌐 **Live app:** [resumeanalyzer-srk-8991.vercel.app](https://resumeanalyzer-srk-8991.vercel.app) · ⚙️ **API:** [resume-analyzer-yj0r.onrender.com](https://resume-analyzer-yj0r.onrender.com)

---

## ✨ What it does

```mermaid
flowchart LR
    A[📄 PDF Resume] --> C{⚙️ Analyzer}
    B[📝 Job Description] --> C
    C --> D[🔍 Extract keywords<br/>OpenNLP POS tagging]
    C --> E[📖 Extract resume text<br/>Apache PDFBox]
    D & E --> F[🔗 Keyword matching]
    F --> G[📊 Match %<br/>+ missing keywords]
    G --> H[💾 Saved to history<br/>PostgreSQL]
```

1. **Upload** your resume as a PDF and **paste** the job description you're targeting.
2. The backend **extracts the text** from your PDF (PDFBox) and **pulls out the important keywords** from the job description (OpenNLP part-of-speech tagging — nouns and adjectives, stopwords removed).
3. It **matches every keyword** against your resume and returns:
   - ✅ `matchPercentage` — e.g. `"83.33% of keywords matched"`
   - 🧩 `totalKeywords` — everything extracted from the job description
   - ❌ `unMatchedKeywords` — the gaps you need to close
4. **Sign in** to save each scan and track your progress over time on the dashboard.

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 · Vite 8 · Tailwind CSS v4 · GSAP animations · React Router 7 |
| **Auth** | Supabase (Google OAuth + email/password) |
| **Backend** | Spring Boot 3.0.2 · Java 17 · Embedded Tomcat |
| **PDF parsing** | Apache PDFBox 2.0.24 |
| **NLP** | Apache OpenNLP 2.1.1 (bundled tokenizer + POS models) |
| **Database** | PostgreSQL via Spring Data JPA (Supabase-hosted) |
| **Deploy** | Frontend → Vercel · API → Render (Docker) · DB → Supabase |

## 🚀 Quick start (full stack in Docker)

```bash
# 1. Put DB_URL / DB_USER / DB_PASSWORD / PORT into a gitignored `docker.env` file
docker compose up -d --build

# API  → http://localhost:8001
# Web  → http://localhost:5173
docker compose logs -f   # watch the logs
docker compose down       # stop everything
```

## 🖥️ Manual setup

**Prerequisites:** Java 17 · Maven · Node.js 18+

```bash
# Backend
mvn clean package -DskipTests
java -jar target\resumeatschecker.jar          # listens on :8001

# Frontend (separate terminal)
cd frontend
npm install
npm run dev                                     # http://localhost:5173
```

> 💡 Point the SPA at your local backend with `frontend/.env.local` → `VITE_API_URL=http://localhost:8001/check-resume` (restart the dev server after editing).

**Smoke test the API with any PDF:**

```bash
curl.exe -s -F "file=@resume.pdf;type=application/pdf" -F "desc=Java Spring Boot SQL Docker" http://localhost:8001/check-resume
```

## 📡 API reference

| Endpoint | Method | Body / Params | Returns |
|---|---|---|---|
| `/check-resume` | `POST` | multipart: `file` (PDF), `desc` (text) | `totalKeywords`, `unMatchedKeywords`, `matchPercentage` |
| `/save-scan` | `POST` | JSON: `{email, fileName, matchPercentage, ...}` | the saved scan |
| `/history` | `GET` | `?email=` | that user's scans, newest first |

## 📁 Project structure

```
├── frontend/                 # React SPA (Vite + Tailwind + GSAP)
│   └── src/pages/            # Landing, Login, Dashboard, Loading, Result
├── src/main/java/.../check/
│   ├── controller/           # REST endpoints
│   ├── service/              # PDF, NLP, matching, persistence
│   ├── models/               # Entities + DTOs
│   └── repository/           # Spring Data JPA
├── docker-compose.yml        # API + frontend + DB, one command
└── docs/                     # architecture.md, tracking.md
```

## ⚠️ Good to know

This is a working prototype, not a production ATS. Matching is a raw substring heuristic (no stemming/synonyms yet), there are no automated tests, and the API currently trusts client-supplied emails. The full honest list of limitations lives in [`docs/tracking.md`](docs/tracking.md).

## 📚 Docs

- [`docs/architecture.md`](docs/architecture.md) — system design, data flow, ER diagram
- [`docs/tracking.md`](docs/tracking.md) — status, verification evidence, known bugs
- [`AGENTS.md`](AGENTS.md) — conventions for contributors and agents
