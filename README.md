# NexProbe

**Explore. Test. Validate.**

NexProbe is a web-based API testing workspace that helps developers build, execute, test, and manage HTTP requests from one place. It provides a structured environment for inspecting API responses, organizing requests into collections, managing environments, and reviewing request history.

Designed with a clean, developer-focused interface, NexProbe combines essential API testing tools with security, automation, and collaboration-friendly organization features.

## Features

- **Request Builder:** Create and configure HTTP requests using GET, POST, PUT, PATCH, DELETE, and other supported methods. Configure URLs, headers, query parameters, and request bodies.
- **Request Execution:** Execute requests through a secure backend with private and reserved IP protection, SSL validation, a 5 MB response limit, and a 30-second timeout.
- **Response Viewer:** Inspect response status, execution time, response size, headers, and body content. View formatted JSON and XML or raw responses, search response content, and download results.
- **Collections and Folders:** Organize saved requests into collections and folders. Create, rename, duplicate, move, and delete requests and folders.
- **Request History:** Review previous requests, search and filter activity, sort results, and reopen saved request configurations.
- **Dashboard:** Monitor request statistics, daily activity, recent requests, and saved collections.
- **Authentication:** Register, sign in, manage profiles, and enable optional authenticator-based two-factor authentication.
- **Tab-Based Workspace:** Work with multiple requests simultaneously using tabs and unsaved-change indicators.
- **Testing and Performance:** Validate JSON and XML, configure assertions, execute isolated JavaScript test scripts, and run bounded performance tests.
- **Environments and Portability:** Manage development, testing, and production variables. Import and export Postman v2.1 collections and generate collection documentation.
- **Administration:** Manage users, roles, collections, and platform activity through role-based administrative controls.
- **Public pages:** Access product information, session management details, and a contact page with email and phone options.
- **Appearance:** Choose between light, dark, and system themes.

## Technology Stack

- **Frontend:** React, Vite, JavaScript, CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Authentication:** JWT and Firebase Authentication
- **Testing:** Node.js test runner and frontend test suite

## Project Structure

```text
NexProbe/
├── client/
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Application pages
│   │   ├── context/      # Application state and contexts
│   │   ├── services/     # API client and services
│   │   ├── styles/       # Global styles and design tokens
│   │   ├── hooks/        # Reusable React hooks
│   │   └── utils/        # Frontend utilities
│   └── tests/
│
├── server/
│   ├── src/
│   │   ├── models/       # MongoDB schemas
│   │   ├── controllers/  # Request handlers
│   │   ├── routes/       # API routes
│   │   ├── middleware/   # Authentication and validation
│   │   ├── services/     # Business logic and request execution
│   │   └── utils/        # Backend utilities
│   └── tests/
│
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- MongoDB instance
- npm

### Installation

1. Clone the repository:

```bash
git clone https://github.com/varun77-nani/NexProbe.git
cd NexProbe
```

2. Install dependencies:

```bash
npm run install:all
```

3. Configure environment variables:

- Copy `server/.env.example` to `server/.env`.
- Copy `client/.env.example` to `client/.env`.
- Configure the MongoDB connection string.
- Set a secure JWT secret of at least 32 characters for production.
- Update the frontend proxy target if the backend runs on a different host or port.

4. Start MongoDB if running locally:

```bash
mongod
```

5. Start the backend and frontend in separate terminals:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

6. Open the application:

```text
http://localhost:5173
```

## Firebase Authentication

NexProbe supports Google sign-in through Firebase Authentication.

To configure it:

1. Create a Firebase project.
2. Enable Google and Email/Password authentication providers.
3. Add your local and deployed application domains to Firebase Authorized Domains.
4. Configure the Firebase web settings in `client/.env`.
5. Set the matching Firebase project ID in `server/.env`.
6. Restart the application or redeploy after updating the environment variables.

The backend verifies Firebase ID tokens and issues NexProbe access tokens. Existing accounts can connect matching verified Firebase accounts without overwriting an already-linked account.

Firebase service-account credentials and private keys must never be exposed through frontend environment variables.

## Contact messages

The contact form sends messages through the Resend HTTPS email API without requiring sign-in. Configure these backend environment variables and restart or redeploy:

- `RESEND_API_KEY`: a Resend API key, kept secret on the server.
- `CONTACT_FROM`: a sender email address on a domain verified with Resend.
- `CONTACT_TO`: comma-separated team recipient email addresses.

Configure these on the **backend** service, not in frontend variables. On Render's free tier, HTTPS delivery is required because standard SMTP ports are blocked. The form reports a configuration or delivery error rather than claiming success if the provider rejects the message. A successful submission means the email provider accepted it; final delivery is not guaranteed. Contact submissions are rate limited.

## Two-Factor Authentication

Users can enable optional authenticator-based two-factor authentication from **Settings → Security**.

The setup process involves:

1. Confirming the account password when required.
2. Scanning the QR code using Google Authenticator or another compatible TOTP application.
3. Verifying the setup with a six-digit code.
4. Saving the recovery codes provided after activation.

Once enabled, users must complete authenticator verification or provide an unused recovery code during sign-in.

Two-factor authentication can be disabled from Settings by verifying an authenticator or recovery code.

## API Overview

| Category | Endpoint | Description |
|---|---|---|
| Health | `GET /api/health` | Check API and database status |
| Authentication | `POST /api/auth/register` | Register an account |
| Authentication | `POST /api/auth/login` | Sign in |
| Authentication | `POST /api/auth/two-factor/setup` | Start 2FA setup |
| Authentication | `POST /api/auth/two-factor/enable` | Enable 2FA |
| Authentication | `POST /api/auth/two-factor/disable` | Disable 2FA |
| Authentication | `POST /api/auth/two-factor/verify` | Complete 2FA verification |
| Dashboard | `GET /api/dashboard` | Retrieve dashboard statistics |
| Requests | `POST /api/requests/execute` | Execute an API request |
| Requests | `GET /api/requests` | Retrieve saved requests |
| History | `GET /api/history` | Retrieve request history |
| Collections | `POST /api/collections` | Create a collection |
| Collections | `GET /api/collections` | Retrieve collections |
| Environments | `GET /api/environments` | Retrieve environments |
| Administration | `GET /api/admin/users` | Retrieve users |
| Administration | `GET /api/admin/activity` | Retrieve administrative activity |

Protected endpoints require authentication. Administrative endpoints require administrator privileges.

## Testing

NexProbe includes automated backend and frontend tests.

Run the test suites from the project root:

```bash
npm test
```

Build the frontend for production:

```bash
npm run build
```

The backend tests cover authentication, database models, API routes, request execution, security checks, and other application functionality. Frontend tests cover API communication, authentication, UI utilities, and application behavior.

## Security

Security is an important part of NexProbe's request execution and authentication workflows.

Key safeguards include:

- Private, reserved, and loopback IP address restrictions.
- Redirect validation to prevent unsafe destinations.
- SSL validation for outgoing requests.
- Request timeouts and response-size limits.
- Encrypted storage of sensitive request configurations and history snapshots.
- Protected API routes using JWT authentication.
- Role-based access control for administrative operations.
- Rate limiting for authentication and request execution.
- Isolated execution environments for JavaScript test scripts.

NexProbe does not support requests to localhost or private networks because API requests are executed through the backend.

## Deployment

NexProbe supports deployment on Render.

The included `render.yaml` supports a single-service deployment where the Express backend serves the built React frontend. Separate frontend and backend services can also be configured using the appropriate API URL and CORS environment variables.

After changing frontend environment variables, rebuild and redeploy the frontend. Keep the JWT secret stable across deployments.

## Project Status

NexProbe includes the core functionality required for API development and testing, including request creation, execution, response inspection, collections, history, authentication, environment management, automated testing, and administrative tools.

The application also includes automated tests and a production frontend build process.

## Design Philosophy

NexProbe takes interaction inspiration from tools such as Postman, Hoppscotch, Bruno, and Insomnia.

The interface focuses on clarity, consistency, and usability, with a clean layout for general navigation and a more information-dense workspace for API request configuration.

**NexProbe — Explore. Test. Validate.**
