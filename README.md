# SkillBridge — Node.js Backend

A runnable Node.js + Express + SQLite backend for the uploaded SkillBridge prototype. The original interface is included in `public/index.html` and served by the backend.

## Requirements
- Node.js 20 or newer
- Git
- Visual Studio Code

## Run locally in VS Code
1. Extract the ZIP file.
2. Open the `skillbridge-node-backend` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run `npm install`.
5. Copy `.env.example` to `.env`.
   - Windows PowerShell: `Copy-Item .env.example .env`
   - macOS/Linux: `cp .env.example .env`
6. In `.env`, replace `JWT_SECRET` with a long random secret (at least 32 characters).
7. Run `npm run dev` (or `npm start`).
8. Open http://localhost:3000.

The SQLite database is created automatically in `storage/data/`. Uploaded documents are stored in `storage/uploads/`, not exposed as public static files.

## Git / GitHub
```bash
git init
git add .
git commit -m "Initial SkillBridge full-stack backend"
```
Create an empty repository on GitHub, then connect it:
```bash
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```
Do not commit `.env`, database files, or uploaded student documents. They are excluded by `.gitignore`.

## Included features
- Registration, login, password hashing with bcrypt, signed JWT sessions
- Student profile create/read/update
- Private portfolio file upload, list, download and delete
- Skill assessment read/update
- Per-user learning roadmap and progress
- Opportunity listings and per-user applications
- Basic security headers, rate-limited authentication, file size/type validation
- SQLite persistence and sample opportunity records

## API overview
All API routes are prefixed with `/api`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Create student account |
| POST | `/auth/login` | Public | Sign in |
| GET | `/auth/me` | Bearer token | Current account |
| GET / PUT | `/profile` | Bearer token | Read / save profile |
| GET | `/portfolio/files` | Bearer token | List own files |
| POST | `/portfolio/files` | Bearer token | Upload one file (`file`, `category`) |
| GET | `/portfolio/files/:id/download` | Bearer token | Download own file |
| DELETE | `/portfolio/files/:id` | Bearer token | Delete own file |
| GET / PUT | `/skills` | Bearer token | Read / replace skill scores |
| GET | `/roadmap` | Bearer token | Read roadmap |
| PATCH | `/roadmap/:position` | Bearer token | Save completion state |
| GET | `/opportunities` | Public | List sample opportunities |
| POST / GET | `/applications` | Bearer token | Create / list applications |

For protected endpoints send:
`Authorization: Bearer YOUR_TOKEN`

Example registration body:
```json
{"name":"Student Name","email":"student@example.com","password":"a-strong-password"}
```

Example profile body:
```json
{"name":"Student Name","email":"student@example.com","college":"Your College","department":"Computer Science and Engineering","year":"2nd Year","graduation":"2028","interest":"Web Development","goal":"Software Developer","about":"Student introduction"}
```

Example upload: use multipart/form-data with fields `file` and `category` (`resume`, `certificates`, or `projects`).

## Prototype connection notes
- The existing five-section SkillBridge UI is retained.
- The sign-in/register panel connects to `/api/auth/*`.
- Signed-in profile saves, roadmap progress, portfolio uploads and sample applications are sent to the API.
- Without signing in, the original prototype remains usable in local demo mode.
- Skill Analysis scores are initialized as illustrative sample values for each account; the API allows updating them.

## Important before public deployment
This is a local development starter, not a production-hosted service. Before handling real student data, use HTTPS, a strong private JWT secret, secure backups, malware scanning for uploads, stricter upload quotas, account recovery, email verification, privacy/consent controls, audit logging, and a managed database/storage service. Review institutional privacy and retention requirements. Do not upload real student records to a public Git repository.
