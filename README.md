# NexProbe

**Explore. Test. Validate.**

NexProbe is a MERN-stack API testing and management platform.

## Workspace layout

- `client/` - React + Vite frontend package
  - `src/components/` - reusable interface components
  - `src/layouts/` - shared page layouts
  - `src/pages/` - route-level screens
  - `src/context/` - shared application state
  - `src/hooks/` - reusable React logic
  - `src/services/` - API client and request helpers
  - `src/styles/` - shared styles and theme tokens
  - `src/utils/` - frontend utilities
  - `src/assets/` - bundled images and other static assets
  - `tests/` - frontend tests
- `server/` - Express + MongoDB backend package
  - `src/config/` - environment and database configuration
  - `src/controllers/` - HTTP request handlers
  - `src/models/` - Mongoose models
  - `src/routes/` - API route registration
  - `src/middleware/` - authentication, validation and request handling
  - `src/services/` - business logic and API request execution
  - `src/utils/` - shared backend helpers
  - `tests/` - backend tests

Both packages use ES modules. The root package provides scripts that delegate
to the individual packages. Empty directories are tracked with `.gitkeep`
files; they do not contain application code.

## Phase 2: local setup

Use Node.js 20.19+ or 22.12+ and a running MongoDB instance. The MongoDB URI
defaults to `mongodb://127.0.0.1:27017/nexprobe`; set `MONGODB_URI` to a
different local or Atlas instance when needed. Pool settings use Mongoose driver
defaults, as no production traffic or concurrency requirements are known yet.
The frontend uses Rollup's supported WebAssembly build so Windows environments
that block native `.node` binaries can still build and run Vite.

1. From the project root, run `npm run install:all`.
2. Copy `server/.env.example` to `server/.env` and `client/.env.example` to
   `client/.env` if you need to override defaults. Keep real environment files
   out of version control.
3. Start MongoDB. For example, if MongoDB is installed locally, run `mongod`
   in a separate terminal using your normal local configuration.
4. In separate terminals at the project root, run `npm run dev:server` and
   `npm run dev:client`.
5. Open `http://localhost:5173`. The starter screen checks the backend and
   database via Axios. The API health endpoint is
   `http://localhost:5000/api/health`.

`VITE_API_URL=/api` uses the Vite development proxy. For a separately hosted
backend, set it to a full URL ending in `/api`; set `CLIENT_URL` on the server
to the exact frontend origin for CORS. If you change the backend port, set
`VITE_API_PROXY_TARGET` in the client environment to match. The production
frontend build is available with `npm run build`; it requires an API at the
configured `VITE_API_URL` (or a same-origin `/api` reverse proxy).

Run `npm test` at the root for the backend health/route tests and frontend API
client tests. They do not require a running database. For a live connection
check, start MongoDB and the backend; `GET /api/health` returns HTTP 200 with
`{"success":true,"data":{"status":"ok","database":"connected"}}`. If MongoDB is
unavailable it returns HTTP 503 with `database: "disconnected"` or
`"connecting"`; the server retries the initial connection every 10 seconds.

The branded starter screen is not the final landing page. The dashboard and
API testing features remain for their later phases.

## Phase 3: authentication

Run `npm run install:all` again to install `bcryptjs` (a pure JavaScript bcrypt
implementation) and `jsonwebtoken` in the backend. For a stable JWT secret
across server restarts, set `JWT_ACCESS_SECRET` in `server/.env` to a unique
random value of at least 32 characters; `JWT_ACCESS_EXPIRES_IN` defaults to
`1h`. Production requires a configured secret; without a configured secret in
development a random value is generated for the running process.

Open `http://localhost:5173`, choose **Create account** or **Sign in**, or
visit `/signup` and `/signin`. `/dashboard` is protected and currently shows
only a signed-in placeholder; the full dashboard is Phase 4. The browser keeps
the token in session storage and clears it on sign-out. Expired tokens are
rejected; signing in again creates a new token. MongoDB must be running for
registration, sign-in, profile access and updates.

API endpoints:

- `POST /api/auth/register`: `{ "name": "...", "email": "...", "password": "..." }`
- `POST /api/auth/login`: `{ "email": "...", "password": "..." }`
- `GET /api/auth/me`: returns the authenticated user
- `GET /api/users/me`: returns the authenticated user
- `PATCH /api/users/me`: updates `{ "name": "..." }`

Protected endpoints require `Authorization: Bearer <token>`. Run `npm test`
and `npm run build` from the project root. Authentication tests use a temporary
in-memory user store and real bcrypt and JWT; live database integration requires
a running MongoDB instance.

