# NexProbe

**Explore. Test. Validate.**

NexProbe is a focused workspace for testing and managing APIs. Build precise HTTP requests, inspect responses, save collections, and track request history—all in a calm, dense interface designed for developers.

## Features

- **Request builder**: Compose HTTP requests with full control over method, URL, headers, parameters, and body content. Supports JSON, raw text, form URL-encoded, and multipart uploads.
- **Request execution**: Run requests through a secure backend that blocks private and reserved addresses, validates SSL, limits response size to 5 MB, and enforces a 30-second timeout.
- **Response viewer**: Display response status, timing, and size; switch between formatted JSON or XML, raw text, and headers; search response content and download responses.
- **Collections and folders**: Organize saved requests in the workspace tree. Create, rename, duplicate, and delete folders and requests; deleting a folder moves its requests to the collection root.
- **Request history**: Every request is logged with method, URL, status, and time. Search, filter, sort, and reopen past requests in a new tab. Clear history when needed.
- **Dashboard**: View request statistics, explore daily activity, see recent request history, and access saved collections.
- **Authentication**: Sign up, sign in, and profile management, with optional authenticator-app two-factor authentication. Protected routes require bearer tokens stored in session storage.
- **Tab-based workspace**: Open multiple requests in tabs with unsaved-changes indicators and close tabs as needed.
- **Testing and performance**: XML and multipart requests, JSON validation and formatting, declarative assertions, isolated JavaScript tests, and bounded performance runs.
- **Environments and portability**: Development, testing, and production variables; Postman v2.1 import/export; and generated collection documentation.
- **Administration**: Role-based user, collection and activity management. Set `ADMIN_EMAILS` to comma-separated account emails before their initial registration to bootstrap administrators.

## Project structure

- `client/` - React + Vite frontend
  - `src/components/` - Reusable UI components (request editor, response viewer, collections tree, etc.)
  - `src/pages/` - Route-level screens (dashboard, workspace, collections, history, auth)
  - `src/context/` - Application state (auth context)
  - `src/services/` - API client and request execution helpers
  - `src/styles/` - Shared design tokens and CSS
  - `src/hooks/` - Reusable React logic
  - `src/utils/` - Frontend utilities
  - `tests/` - Frontend tests
- `server/` - Express + MongoDB backend
  - `src/models/` - Mongoose schemas (User, Collection, SavedRequest, RequestHistory)
  - `src/controllers/` - Request handlers for auth, dashboard, requests, collections, and execution
  - `src/routes/` - API route definitions
  - `src/middleware/` - Authentication, CORS, and request validation
  - `src/services/` - Business logic and secure HTTP request execution
  - `src/utils/` - Backend helpers
  - `tests/` - Backend tests

Both packages use ES modules.

## Setup

**Prerequisites**: Node.js 20.19+ or 22.12+, and a running MongoDB instance.

1. Clone the repository and from the project root, run:
   ```bash
   npm run install:all
   ```

2. Set environment variables:
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
   - In `server/.env`, set `JWT_ACCESS_SECRET` to a unique random value of at least 32 characters for production
   - Adjust `MONGODB_URI` if using a remote MongoDB or non-standard local path
   - If running the backend on a different host or port, update `VITE_API_PROXY_TARGET` in `client/.env`

3. Start MongoDB (if running locally):
   ```bash
   mongod
   ```

4. Start the backend and frontend in separate terminals:
   ```bash
   npm run dev:server
   npm run dev:client
   ```

5. Open `http://localhost:5173` in your browser.

## Environment variables

**Server (`server/.env`)**
- `NODE_ENV` - Environment: `development` (default), `production`
- `PORT` - Server port (default: `5000`)
- `MONGODB_URI` - MongoDB connection string (default: `mongodb://127.0.0.1:27017/nexprobe`)
- `JWT_ACCESS_SECRET` - Secret key for signing JWT tokens (required in production; min 32 chars)
- `JWT_ACCESS_EXPIRES_IN` - Token lifetime (default: `1h`)
- `CLIENT_URL` - Frontend origin for CORS (default: `http://localhost:5173`)
- `FIREBASE_PROJECT_ID` - Firebase project ID for server-side ID token verification
- `ADMIN_EMAILS` - Comma-separated emails granted the admin role at registration (empty by default); never expose this as a frontend variable
- `GOOGLE_APPLICATION_CREDENTIALS` - Optional path to an Application Default Credentials file when required by your deployment
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` - SMTP settings for local password reset emails
- `RESEND_API_KEY`, `RESEND_FROM` - Optional HTTPS email delivery; `RESEND_FROM` must be from a domain verified in Resend. When set, it takes priority over SMTP.

**Client (`client/.env`)**
- `VITE_API_URL` - API base path (default: `/api` for same-origin proxy)
- `VITE_API_PROXY_TARGET` - Proxy destination in development (default: `http://localhost:5000`)
- `VITE_FIREBASE_API_KEY` - Public Firebase web API key
- `VITE_FIREBASE_AUTH_DOMAIN` - Firebase web auth domain, normally `PROJECT_ID.firebaseapp.com`
- `VITE_FIREBASE_PROJECT_ID` - Firebase project ID; must match the backend

## Firebase authentication

In Firebase Console, enable Authentication and the Google and Email/Password
providers. Add `localhost` and your deployed hostname under Authentication →
Settings → Authorized domains. Set the public web values above in `client/.env`
and the project ID in `server/.env`, then restart both applications. Do not put
service-account secrets or private keys in `VITE_` variables.

Google sign-in is available on the sign-in and create-account pages. An existing
NexProbe account can connect only a Firebase account with the same verified email.
Firebase-only users can sign in through the integration; email/password users must
verify their email before NexProbe accepts the session. The backend verifies Firebase
ID tokens and issues its own NexProbe JWT. Local email/password sign-in remains available. Normal
Google sign-in verifies the token signature, audience and expiry without service
account credentials. Optional revocation checks require Firebase Admin
credentials and `FIREBASE_CHECK_REVOKED=true`; they are disabled by default.
The sign-in and create-account pages also provide **Continue with Google**.
Google-authenticated accounts can sign in to an existing NexProbe account with the
same email; a different Firebase account already linked to that email is never
overwritten. Google sign-in does not require a separate email verification step.

### Render deployment

- For a single-service deployment, use the included `render.yaml` Blueprint.
  It builds the React client and serves it from the Express backend at the same
  origin, so `/api` works without a separate frontend URL or proxy. Set the
  MongoDB connection when prompted; the generated JWT secret must remain stable
  across deploys. Render supplies `RENDER_EXTERNAL_URL`, which NexProbe uses for
  password-reset links and CORS unless `CLIENT_URL` is explicitly set.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
  `SMTP_PASSWORD` and `SMTP_FROM` on that service to send reset emails. The
  Render Blueprint prompts for these mail settings; without valid SMTP
  credentials, reset requests return an explicit configuration/delivery error.
  The backend health endpoint is `/api/health`; password reset is
  `/api/auth/forgot-password`. A static frontend alone cannot serve these routes.
- Render free services can block outbound SMTP. For reliable delivery, set
  `RESEND_API_KEY` and `RESEND_FROM` on the backend and redeploy. Use a sender
  on a verified domain (for example, `NexProbe <no-reply@your-domain.com>`).
  If SMTP is also configured, it is tried as a fallback when Resend fails.
  Check `GET /api/auth/forgot-password/status` to verify that the deployed
  backend reports `configured: true` and `provider: "resend"` without exposing secrets.
- On the **frontend** service (for example, a Render Static Site), set
  `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` and
  `VITE_FIREBASE_PROJECT_ID` in the Render environment. These are public Firebase
  web app settings; use the values from Firebase Console → Project settings →
  General → Your apps. Vite reads them at build time, so redeploy after changing them.
- If the frontend and backend are separate Render services, also set
  `VITE_API_URL=https://<your-backend>.onrender.com/api` on the frontend and
  `CLIENT_URL=https://<your-frontend>.onrender.com` on the backend. For custom
  domains, use their HTTPS origins instead. Redeploy both services after changing
  these values. The default `/api` works only when the frontend proxies API
  requests to the backend.
- On the **backend** service, set `FIREBASE_PROJECT_ID` to the same Firebase
  project ID. Enable **Google** under Firebase Console → Authentication →
  Sign-in method.
- In Firebase Console → Authentication → Settings → **Authorized domains**,
  add the exact hostname that appears in your browser (for example,
  `nexprobe.onrender.com`), without `https://`, a path or a port. Add custom
  domains separately if used. Do not replace `VITE_FIREBASE_AUTH_DOMAIN` with
  your Render hostname; it normally remains `PROJECT_ID.firebaseapp.com`.
- If Google sign-in reports `auth/unauthorized-domain`, that hostname is not
  authorized in Firebase. The frontend shows the hostname to add. If the button
  reports missing configuration, check the frontend build environment and
  redeploy. To verify backend configuration, open
  `https://<your-backend>.onrender.com/api/auth/firebase/status`; it should
  return `"configured":true`.

## Two-factor authentication

Open **Settings → Security** to set up the optional authenticator. Enter your
current NexProbe password, scan the QR code with Google Authenticator or another
TOTP authenticator app (or enter the setup key manually), and confirm a 6-digit
code. Save the recovery codes displayed once after setup; each can be used once
if you lose access to the app. If you signed in with Google and have no NexProbe
password, use **Forgot password?** to set one before setup.

After enabling it, password and Google sign-in both require a 6-digit
authenticator code or a recovery code before an access token is issued. The
verification expires after five minutes. Disable it in Settings by confirming
an authenticator or unused recovery code. This feature does not require Firebase
configuration or a separate email service.

The sign-in page also includes **Forgot password?** for local NexProbe accounts.
Set the SMTP values above to send reset links; the application reports a clear
error when email delivery is not configured. Links expire after 30 minutes and
are single-use.

For Gmail SMTP, use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`,
`SMTP_SECURE=false`, and set `SMTP_USER` to your Gmail address and
`SMTP_PASSWORD` to a Gmail app password (requires 2-Step Verification).
`SMTP_FROM` is optional when `SMTP_USER` is set. Do not use your normal Gmail
password or commit these values to Git. Restart the backend after editing
`server/.env`.

## API endpoints

**Health**
- `GET /api/health` - Check API and database status

**Authentication**
- `POST /api/auth/register` - Create account: `{ "name": "...", "email": "...", "password": "..." }`
- `POST /api/auth/login` - Sign in: `{ "email": "...", "password": "..." }`
- `POST /api/auth/two-factor/setup` - Start authenticator setup: `{ "password": "..." }` (protected)
- `POST /api/auth/two-factor/enable` - Confirm setup: `{ "code": "123456" }` (protected)
- `POST /api/auth/two-factor/disable` - Disable authenticator: `{ "code": "123456" }` (protected)
- `POST /api/auth/two-factor/verify` - Complete sign-in: `{ "challenge": "...", "code": "123456" }`
- `GET /api/auth/me` - Get authenticated user (protected)
- `PATCH /api/users/me` - Update profile: `{ "name": "..." }` (protected)
- `POST /api/requests/performance` - Run a request repeatedly: `{ "method": "GET", "url": "...", "iterations": 10, "concurrency": 2 }` (protected)
- `GET/POST /api/environments`, `PATCH/DELETE /api/environments/:id` - Manage scoped variables (protected)
- `POST /api/collections/import` - Import a Postman v2.1 collection (protected)
- `GET /api/collections/:id/export` - Export Postman v2.1 (protected)
- `GET /api/collections/:id/documentation` - Generate Markdown documentation (protected)
- `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `GET /api/admin/activity` - Administrator-only user and activity management
- `GET /api/admin/collections` - List all collections with owner, folder and request counts; optional `search`, `userId` and `sort` (`newest`, `oldest`, `name`) filters (administrator only)
- `GET /api/admin/collections/:id` - Inspect collection ownership, folder hierarchy and safe saved-request metadata (administrator only)
- `DELETE /api/admin/collections/:id` - Delete a collection and folders, keeping saved requests with their original owner (administrator only); inspection and deletion are logged

Request execution accepts optional `assertions` (`source`: `status`, `header`, `body`, or `text`; `path`, `operator`, `expected`) and `script`. Scripts support `pm.test(name, fn)`, `pm.response.code`, `pm.response.json()`, `pm.response.text()`, and `pm.expect(value).to.equal(...)`. Each script is isolated in a resource-limited worker and VM, with a short timeout and no host APIs. Request URLs, headers, parameters, authentication and bodies support `{{VARIABLE}}`; select an environment in the workspace. Performance runs are limited to 100 iterations and 10 concurrent requests and return min/max/average/P50/P95/P99 statistics.

**Dashboard**
- `GET /api/dashboard` - Get stats and recent activity (protected)

**Requests**
- `POST /api/requests/execute` - Run a request (protected)
- `POST /api/requests` - Save a request (protected)
- `GET /api/requests` - List saved requests (protected)
- `GET /api/requests/:id` - Get a saved request (protected)
- `PATCH /api/requests/:id` - Update a saved request (protected)
- `DELETE /api/requests/:id` - Delete a saved request (protected)
- `GET /api/history` - Get request history (protected)
- `GET /api/history/:id` - Get the complete saved configuration for one owned history entry (protected); list requests can pass `configuration=false` to omit sensitive snapshots
- `DELETE /api/history` - Clear request history (protected)

**Collections**
- `POST /api/collections` - Create a collection (protected)
- `GET /api/collections` - List collections (protected)
- `GET /api/collections/:id` - Get a collection (protected)
- `PATCH /api/collections/:id` - Update a collection (protected)
- `DELETE /api/collections/:id` - Delete a collection (protected)

## Testing

Run tests from the project root:
```bash
npm test
```

Backend tests cover authentication, database models, routes, and request execution security without requiring a running database. Frontend tests cover the API client and auth validation. For end-to-end testing with a live database, start MongoDB and the backend before running tests.

## Building for production

```bash
npm run build
```

This generates a production build in `client/dist`. Serve it with an API reverse proxy to `/api` pointing to the backend, or set `VITE_API_URL` to a full backend URL.

## Security and limitations

- Request execution runs through the backend to prevent leaking API keys and credentials.
- Private and reserved IP addresses (loopback, link-local, cloud metadata) are blocked.
- Requests are limited to 30 seconds and 5 MB response size.
- History stores request snapshots encrypted at rest, including authentication, headers, parameters, body, assertions and scripts, and returns them only to their owner. History lists can omit snapshots; reopening loads the owned detail entry. Keep `JWT_ACCESS_SECRET` stable across restarts to retain access to encrypted snapshots.
- Tokens expire per `JWT_ACCESS_EXPIRES_IN` and are stored in session storage.
- NexProbe cannot test APIs running on `localhost` or private networks because all requests flow through the backend.
- Authentication is limited to 30 attempts per IP per 15 minutes; request execution is limited to 60 attempts per IP per minute. These limits are maintained per backend process.
- Legacy history entries without snapshots reopen using their safe method, URL, headers and parameters only; unavailable encrypted snapshots are reported explicitly instead of silently losing data.

## Phase audit

| Phase | Status |
| --- | --- |
| 1. Workspace structure | Complete |
| 2. React, Express and MongoDB setup | Complete |
| 3. Authentication and protected routes | Complete |
| 4. Dashboard and application layout | Complete |
| 5. Request builder and execution | Implemented; supports all seven methods, query parameters, headers, request bodies and all four authentication options |
| 6. Response viewer | Implemented; status, time, size, raw/pretty JSON, highlighting, headers and errors |
| 7. Collections and saved requests | Implemented; create, rename, delete, folders, save and reopen requests |
| 8. Request history | Implemented; list, clear and reopen requests |
| 9. Security and validation | Implemented; private/reserved IP and redirect checks, timeouts, response limits, CORS and per-process rate limits |
| 10. Integration testing | Automated tests and production build available; a full browser E2E suite is not included |

Run `npm test` from the project root. The backend tests include real HTTP
execution against a local fixture with injected DNS and security checks; the
database-backed endpoints are exercised with isolated test stores. Live database
health can be checked at `GET /api/health`.

## Design

NexProbe draws interaction patterns from Postman, Hoppscotch, Bruno, and Insomnia. The interface is calm and roomy outside the request builder, with a dense workspace when editing requests. It uses a minimal color palette, 4px spacing grid, 6px control radius, 10px panel radius, and 150ms transitions.

