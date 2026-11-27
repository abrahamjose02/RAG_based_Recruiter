# Recruiter AI

Shared talent pool for in-house recruiters, with a public search that answers from indexed resumes only.

Recruiters sign in, submit resume text, and the API parses each resume, stores the parsed resume, and indexes its chunks in Qdrant. Anyone can then ask a natural-language question. Search returns a short grounded answer and up to five matching resumes. It does not invent skills, employers, or years that are missing from the indexed pool.

Open `/` for public search or `/staff` to manage candidates and submit resumes using a recruiter account.

## Stack

| Piece | Choice |
| --- | --- |
| API | Node.js, TypeScript, Express 5, Zod, Mongoose |
| Auth | JWT for recruiters. Search is public. |
| Records | MongoDB (candidates, resumes, recruiters, organizations) |
| Vectors | Qdrant, cosine, 1536 dimensions (`text-embedding-3-small`) |
| Models | OpenAI for parsing, query understanding, embeddings, and the grounded answer |
| Web | Next.js 16, React 19, Tailwind CSS, TanStack Query |

Deeper product rules live in [`docs/PRODUCT_REFERENCE.md`](docs/PRODUCT_REFERENCE.md). This README is the setup guide for the code as it runs today.

## How a resume becomes searchable

```text
Recruiter (JWT)
  POST /api/v1/resumes/presign  Request S3 upload URLs
  PUT <presigned URL>           Upload original directly to S3
  POST /api/v1/resumes          JSON manifest + extracted text
        │
        ├─ parse (LLM output validated by Zod)
        ├─ chunk the parsed resume
        └─ embed and upsert into Qdrant
              status: uploaded → processing → parsed → indexing → ready | failed

Anyone
  POST /api/v1/search           { "query": "Node.js in Bangalore, 5+ years" }
        │
        ├─ turn the question into filters + a semantic query
        ├─ nearest resume chunks (city, skills, minimum years)
        ├─ rank, keep the top 5
        └─ write an answer from those resumes only
```

The staff browser extracts text, uploads original PDF or DOCX files directly to a private S3 bucket, and sends JSON manifests. Each manifest contains the original filename, S3 key and stable object URL, and extracted text.

## Prerequisites

- Node.js 22.13 or newer
- Docker, for local Qdrant
- A MongoDB connection string
- An OpenAI API key

## Run it locally

From the repo root, start Qdrant:

```bash
docker compose up -d
```

Qdrant listens on `http://localhost:6333`. The API creates the `resume_chunks` collection on startup if it does not exist.

### API

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

The API listens on port `5001`. Check it with:

```bash
curl http://localhost:5001/api/v1/health
```

`npm run dev` restarts the API when files under `backend/src` or `backend/.env` change. `npm run build` compiles to `dist/`, and `npm start` runs that build. `npm run typecheck` type-checks without emitting files.

### Web app

```bash
cd frontend
npm install
npm run dev
```

The app listens on `http://localhost:3000`. Point it at the API with `NEXT_PUBLIC_API_URL` if the API is not on `http://localhost:5001`.

If you use a different frontend hostname, scheme, or port, set `CORS_ORIGIN` in `backend/.env` to the exact browser origin. For example, a browser opened at `http://127.0.0.1:3000` needs that origin instead of `http://localhost:3000`. The backend dev watcher reloads changes to `backend/.env`. Restart the Next.js dev server after changing `NEXT_PUBLIC_API_URL`, or rebuild a production frontend.

If a browser reports a CORS error, check the API health URL directly first. On macOS, Control Center can occupy port `5000`. The project uses `5001` by default to avoid that conflict.

## Environment

Copy `backend/.env.example` to `backend/.env`.

| Variable | Purpose |
| --- | --- |
| `PORT` | API port. Default `5001`. |
| `MONGODB_URI` | MongoDB connection string. Must start with `mongodb://` or `mongodb+srv://`. |
| `CORS_ORIGIN` | Allowed browser origin. Default `http://localhost:3000`. |
| `JWT_SECRET` | Signing secret for recruiter tokens. |
| `JWT_EXPIRES_IN` | Token lifetime in seconds. Default 7 days. |
| `BCRYPT_ROUNDS` | Password hash cost. Default `10`. |
| `OPENAI_API_KEY` | Required. Used for parse, embeddings, and answers. |
| `RESUME_PARSER_MODEL` | Default `gpt-4o-mini`. |
| `EMBEDDING_MODEL` | Default `text-embedding-3-small`. |
| `EMBEDDING_VERSION` | Stored on each vector so re-embeds stay identifiable. |
| `QDRANT_URL` | Default `http://localhost:6333`. |
| `QDRANT_API_KEY` | Optional. Leave empty for local Qdrant. |
| `QDRANT_COLLECTION` | Default `resume_chunks`. |

Do not commit `.env`.

## API

Base path: `/api/v1`. Successful responses use `{ "success": true, "data": ... }`.

| Method | Path | Auth | What it does |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Process health. |
| `POST` | `/organization` | Operator admin | Create a staff organization. |
| `GET` | `/organization` | No | List organizations. |
| `GET` | `/organization/:id` | No | Read one organization. |
| `PATCH` | `/organization/:id` | Organization admin | Update an organization. |
| `DELETE` | `/organization/:id` | Organization admin | Delete an organization. |
| `POST` | `/recruiters/register/organization` | No | Look up the organization by work email domain. |
| `POST` | `/recruiters/register/code` | No | Generate a temporary OTP and print it in the development backend console. |
| `POST` | `/recruiters/register` | Verification code | Validate the development OTP and create or join the organization for its domain. |
| `POST` | `/recruiters/login` | No | Returns a JWT and the recruiter. |
| `GET` | `/recruiters/me` | JWT | Current recruiter. |
| `GET` | `/recruiters` | JWT | List recruiters. |
| `DELETE` | `/recruiters/:id` | Organization admin | Deactivate a recruiter. |
| `GET` | `/candidates` | JWT | Paginated candidate list. |
| `GET` | `/candidates/:id` | JWT | One candidate. |
| `POST` | `/candidates` | JWT | Create a candidate by hand. |
| `PATCH` | `/candidates/:id` | JWT | Update a candidate. |
| `DELETE` | `/candidates/:id` | JWT | Delete a candidate. |
| `POST` | `/resumes/presign` | JWT | Return short-lived S3 PUT URLs for one to 25 resume files. |
| `POST` | `/resumes` | JWT | Verify the uploaded S3 objects and ingest one to 25 resume manifests. |
| `GET` | `/resumes` | JWT | List resumes for the signed-in recruiter’s organization. `mine=true` limits the list to the caller. |
| `GET` | `/resumes/:id` | JWT | One resume in the signed-in recruiter’s organization. |
| `GET` | `/resumes/metrics` | JWT | Organization resume total and counts by status. |
| `POST` | `/search` | No | Natural-language search. Body: `{ "query": "..." }` (3–2000 characters). |

Send the token as `Authorization: Bearer <token>`.

### Enable staff sign-up

1. Run the backend in development mode with `npm --prefix backend run dev`.
2. On `/staff`, enter your name, work email, and password. New organizations require a name, an HTTP or HTTPS website on the email domain, an industry, and a description. Existing organizations only prompt for missing or invalid information.
3. Enter the six-digit OTP printed in the backend terminal. It expires after ten minutes, allows five incorrect attempts, and is cleared after a successful registration or a server restart. Console OTPs do not establish mailbox ownership, so signup is disabled when `NODE_ENV=production`.

The first recruiter in an organization is its administrator. Later sign-ups are members (the API role is `recruiter`).

The backend matches the exact email domain. Older records without a stored domain can match by the exact website hostname, with an optional `www.` prefix. If multiple legacy records match, resolve them in the database before signing up. MongoDB must support transactions (Atlas, a replica set, or a sharded cluster).

Set `TALENT_POOL_ORGANIZATION_ID` to the organization that runs the existing candidate and resume workspace. `STAFF_SIGNUP_ORGANIZATION_ID` remains a fallback for older configurations. Other organizations can sign up and sign in to view profile details, metrics, and their own organization’s resume resources. The shared candidate directory and public resume indexing stay restricted to the operator.

### Configure S3 resume uploads

Set `AWS_REGION` and `S3_RESUME_BUCKET` in `backend/.env`. Keep the bucket private. The backend uses the AWS SDK credential chain, such as an AWS profile for local development or an IAM role in production. Grant the backend `s3:PutObject` and `s3:GetObject` (for object metadata checks) for the bucket’s `organizations/*` object prefix.

Set the bucket CORS rules to allow the frontend origin and the headers used by the presigned PUT. Replace the origin below with your deployed frontend origin when applicable.

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type", "If-None-Match"],
    "MaxAgeSeconds": 300
  }
]
```

The browser requests upload URLs using `POST /api/v1/resumes/presign` with `documents` containing `clientDocumentId` (UUID), `mimeType`, and `size` in bytes. It then PUTs each original file using the returned URL and headers. The URLs expire after five minutes. Finally, it calls `POST /api/v1/resumes` with documents shaped like this:

```json
{
  "documents": [{
    "clientDocumentId": "86d9e739-20a9-4da9-b6a3-0f662558e558",
    "file": {
      "name": "rahul-sharma.pdf",
      "mimeType": "application/pdf",
      "size": 12000
    },
    "storage": {
      "key": "organizations/<organizationId>/resumes/<recruiterId>/86d9e739-20a9-4da9-b6a3-0f662558e558/original.pdf",
      "url": "https://s3.ap-south-1.amazonaws.com/<bucket>/organizations/<organizationId>/resumes/<recruiterId>/86d9e739-20a9-4da9-b6a3-0f662558e558/original.pdf"
    },
    "extractedText": "Rahul Sharma\nrahul@example.com\nSenior Backend Engineer, Bangalore..."
  }]
}
```

Use the `storage` object returned by the presign endpoint. S3 accepts PDFs and DOCX files up to 10 MB each, and the final Express manifest is limited to 5 MB per request. Resume records created before S3 support remain readable and have no stored S3 URL.


Search:

```bash
curl -s http://localhost:5001/api/v1/search \
  -H 'Content-Type: application/json' \
  -d '{"query":"Node.js engineers in Bangalore with 5+ years and AWS"}'
```

The response `data` object has `answer` and `resumes` (at most five), each with a `score`.

## Repository layout

```text
backend/src
  app.ts, server.ts          Express app and startup
  modules/recruiter          Register, login, JWT
  modules/organization       Staff grouping (not a talent tenant)
  modules/candidate          People, unique by email
  modules/resume             Manifest ingest and resume records
  modules/search             Public search HTTP API
  ai/                        Parse, chunk, embed, rank, grounded answers, Qdrant
frontend
  app/                       Public search and staff workspace routes
  lib/                       Typed API clients
docker-compose.yml           Local Qdrant only
docs/PRODUCT_REFERENCE.md    Product and architecture notes
```

Talent is one pool. An organization groups in-house staff for login. It does not partition candidates or vectors.

## What is not built yet

- OCR, background job queues, and job or shortlist records
