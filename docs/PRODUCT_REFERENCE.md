# Recruiter AI Talent Platform — Product Reference

| Field | Value |
| --- | --- |
| Last updated | 2026-11-26 |
| Status | MVP in progress |
| Operator | YMinds.ai |
| Audience | In-house recruiters and anonymous talent search users |
| Product | A shared candidate directory and natural-language search over indexed resumes |

## 1. Product vision and actors

- **Public search users** ask about skills, experience, location, roles, or domains. They get an answer grounded in the indexed resumes and can view up to five matching resume profiles per search.
- **In-house recruiters** sign in to manage the candidate directory, submit resumes for indexing, and inspect processing history.
- **Candidates** are directory records. The product has no candidate or client accounts.
- **Organizations** group recruiter accounts and identify the organization in resume storage keys. Candidates and public vectors belong to one shared pool.

## 2. Implementation snapshot

| Area | Location | Current behavior |
| --- | --- | --- |
| Public frontend | `frontend/app/page.tsx` | Natural-language search, grounded answer, and resume profiles in a side overlay |
| Staff frontend | `frontend/app/staff/page.tsx` | Recruiter sign-up and login, candidate CRUD, and resume submission and history |
| API client | `frontend/lib/` | Typed JSON clients using `NEXT_PUBLIC_API_URL`, defaulting to `http://localhost:5001` |
| Express app | `backend/src/app.ts` | API mounted under `/api/v1` |
| Staff identity | `backend/src/modules/recruiter/` and `organization/` | Organization grouping and recruiter JWTs |
| Candidate directory | `backend/src/modules/candidate/` | Global, email-unique records in MongoDB |
| Resume ingest | `backend/src/modules/resume/` | Manifest records, in-process parsing and indexing, status history |
| Recruiter AI | `backend/src/modules/search/` and `backend/src/ai/` | Query understanding, semantic retrieval, ranking, and grounded answers |
| Vector store | `docker-compose.yml` and `backend/src/ai/infrastructure/qdrant.ts` | Qdrant collection created on API startup |

### Frontend routes

| Route | Access | Workflow |
| --- | --- | --- |
| `/` | Anonymous | Search with a 3–2,000 character query. Read the answer alongside the ranked matches and open a profile in a side overlay. The UI displays professional profile fields. The search API also returns email and phone when available. |
| `/staff` | Recruiter JWT for workspace data | Use a development OTP to create or join the matching work-email organization, sign in, and use sidebar navigation for organization metrics, profile details, and resume resources. The operator also has access to Candidates. The app stores the session in browser local storage and checks `GET /recruiters/me` when opening the workspace. |
| `/staff` · Candidates | Recruiter JWT | Filter and paginate the directory, view profiles and linked source resumes, and create, edit, or delete a candidate. |
| `/staff` · Manage resources | Recruiter JWT | List the organization’s resumes, filter to your own submissions, upload PDF or DOCX files, and inspect processing details. |
| `/staff` · Organization metrics and profile | Recruiter JWT | View resume totals and status counts, company details, and the signed-in recruiter’s personal details. |

The app uses Next.js App Router, React, Tailwind CSS, and TanStack Query. Development signup prints a six-digit OTP in the backend console. The backend binds the OTP to the signup address and resolves the organization by exact domain during registration. New organizations require a name, matching website, industry, and description. Existing records prompt for missing or invalid details. Console OTP signup is disabled in production. The first recruiter becomes an admin and later recruiters join as members.

## 3. Domain objects

| Entity | Store | Fields and relationships |
| --- | --- | --- |
| Recruiter | MongoDB | Organization ID, email, name, role, password hash, and active state |
| Organization | MongoDB | Staff account grouping |
| Candidate | MongoDB | Unique email, name, phone, location, skills, years of experience, current role, summary, work history, education, salary fields, notice period, source, and optional source resume links |
| Resume | MongoDB | Recruiter and organization IDs, optional candidate ID, original filename, S3 storage key and object URL, MIME type, byte size, extracted text, parsed profile, status, indexed chunk count, and processing error |
| Qdrant point | Qdrant | Resume chunk text and vector, resume ID, chunk type, filter fields, embedding version, and optional uploader ID |

Candidate identity is the normalized email. Candidate CRUD is independent of resume ingest. The schema supports a last working day with the serving notice period option, which requires a date. The backend PATCH schema currently requires a value to replace an existing salary or notice period.

## 4. API contract

All paths below are relative to `/api/v1`. Responses use a JSON envelope with `success` and either `data` or `error`.

| Endpoint | Auth | Behavior |
| --- | --- | --- |
| `GET /health` | Public | Process health |
| `POST /search` | Public | Takes `{ "query": "..." }` and returns `{ "answer": "...", "resumes": [...] }` with up to five ranked profiles |
| `POST /recruiters/login` | Public | Validates credentials and returns a recruiter and JWT |
| `GET /recruiters/me` | JWT | Returns the active recruiter |
| `GET /candidates` | JWT | List with name, location city, role, skills, phone, experience and salary ranges, and notice-period filters |
| `POST /candidates` | JWT | Create a directory record |
| `GET /candidates/:id`, `PATCH /candidates/:id`, `DELETE /candidates/:id` | JWT | Read, update, or delete a directory record |
| `POST /resumes/presign` | JWT | Generates S3 upload URLs scoped to the organization and recruiter |
| `POST /resumes` | JWT | Verifies S3 object metadata, accepts one to 25 manifests, and starts ingestion |
| `GET /resumes`, `GET /resumes/:id` | JWT | Paginated history and resume details. The list supports `mine`, `candidateId`, and `recruiterId`. |
| `POST /recruiters/register/code`, `POST /recruiters/register` | Public in development with a console OTP | Request a code and create or join the organization for its email domain |
| `POST /recruiters/register/organization` | Public | Check whether the work email domain already has an organization |
| `/organization` writes | Organization admin | Update or delete the admin’s organization. The operator admin can create legacy records. |
| `GET /recruiters`, `DELETE /recruiters/:id` | JWT | Organization-scoped recruiter lookup and deactivation |

## 5. Resume ingestion and indexing

Resume uploads, lists, details, and metrics are scoped to the signed-in recruiter’s organization. Non-operator uploads are parsed for that organization and excluded from the public search index.

1. The staff browser extracts text with PDF.js or Mammoth. The recruiter can review or paste text before submitting.
2. The browser requests five-minute presigned PUT URLs and uploads original files directly to private S3. It then submits a JSON manifest with the verified original filename, extracted text, and the stable S3 URL and key. Each original file can be up to 10 MB, and the final JSON request can be up to 5 MB.
3. The API creates resume records and starts ingestion in the Express process. An OpenAI model extracts structured resume fields, which the backend normalizes and validates with Zod.
4. The indexer deletes earlier points for the same resume ID, chunks the parsed profile, embeds the chunks, and upserts them into Qdrant.
5. A record goes from `uploaded` through `processing`, `parsed`, and `indexing`. It ends as `ready` when it has indexed chunks, `parsed` when there are zero indexed chunks, or `failed` when processing throws. The staff UI polls recent or active submissions and supports manual refresh.

The default collection is `resume_chunks`, using 1,536-dimensional cosine similarity and `text-embedding-3-small`. The current indexer writes points with `source: resume`. Its `candidate_profile_id` payload field currently carries the resume ID. A manifest can reference an existing candidate, but ingestion does not automatically create or refresh a candidate by parsed email.

## 6. Recruiter AI search

1. The backend extracts search criteria and a semantic query using an OpenAI model.
2. Qdrant retrieves up to 50 resume chunks, with optional city equality, any-skill matching, and a minimum years-of-experience filter.
3. Ranking groups results by **resume ID**. Weights are semantic similarity 30%, skills 30%, experience 15%, role 10%, company or domain 10%, and preferred skills 5%.
4. The backend loads the parsed profiles for up to five ranked resumes and requests an answer using those profiles and their retrieved evidence. The prompt asks the model to report missing facts as unavailable.

Multiple resumes for one person can appear as separate results. Changes to candidate directory fields currently have no effect on the public resume index.

## 7. Capability status

| Capability | Status |
| --- | --- |
| Public search API and UI with up to five resume profiles | Done |
| Grounded answer from retrieved resumes | Done |
| Verified recruiter signup, login, and authenticated staff workspace | Done |
| Global candidate CRUD and filtering | Done |
| Browser PDF and DOCX extraction with text review | Done |
| Resume manifest submission, processing history, and details | Done |
| Resume chunk embeddings and global Qdrant search | Done |
| Automatic candidate linking by email and candidate profile embeddings | Planned |
| Private S3 storage for original files | Done |
| OCR | Planned |
| Durable ingestion queue, jobs, shortlists, and conversations | Deferred |

## 8. Deviations from the earlier reference

| Earlier reference | Current implementation |
| --- | --- |
| Public search and staff frontend were planned | Both have web routes backed by the Express API |
| Ingestion automatically creates or attaches a candidate by email | Ingestion processes resume records. Candidate CRUD is separate. |
| Resume and candidate points share one index | The active write and retrieval paths use resume points. |
| Search groups chunks by candidate | Search groups chunks by resume ID. |
| Regex extracts email and phone | An OpenAI model extracts the contact fields and the backend validates them. |
| Missing name or email prevents indexing | Indexing depends on whether the parsed resume produces embeddable chunks. |

## 9. Changelog

- **2026-09-05** — Created the product reference.
- **2026-09-18** — Added recruiter JWTs, the organization module, and resume manifests.
- **2026-09-21** — Moved AI processing into Express. Defined the global YMinds.ai talent pool and removed client sessions.
- **2026-11-26** — Added public search and recruiter screens, browser text extraction, candidate management, and resume history. Updated the reference to match the resume-based search and current indexing behavior.

- **2026-11-26** — Added staff signup with verified `@company.ai` email addresses and server-assigned recruiter access.

- **2026-11-27** — Recruiter signup resolves organizations by domain, supports organization creation after OTP validation, and assigns admin or member access. Candidate APIs are restricted to the configured talent-pool operator.

- **2026-11-27** — Required complete organization details and replaced SMTP delivery with temporary console OTPs for development signup.

- **2026-11-27** — Added direct browser uploads to private S3 and verified original-file metadata during resume submission.
