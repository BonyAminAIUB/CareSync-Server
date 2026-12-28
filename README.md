# CareSync — Healthcare Booking & Telehealth Backend

\<p align="center">
&#x20; \<strong>Secure APIs. Reliable Booking. Intelligent Healthcare.\</strong>
\</p>

\<p align="center">   Node.js and Express backend for the CareSync healthcare booking and telehealth platform. \</p>

\<p align="center">   \<a href="[https://caresync-bony.vercel.app](https://caresync-bony.vercel.app)">Live Website\</a> |   \<a href="[https://github.com/BonyAminAIUB/CareSync-Client](https://github.com/BonyAminAIUB/CareSync-Client)">Client Repository\</a> |   \<a href="[https://github.com/BonyAminAIUB/CareSync-Server](https://github.com/BonyAminAIUB/CareSync-Server)">Server Repository\</a> \</p>

---

## 📌 Project Overview

CareSync Server is the backend API for the CareSync healthcare booking and telehealth platform.

It is built using Node.js and Express.js and provides REST API endpoints for authentication verification, doctor management, specialist discovery, appointment booking, payment processing, patient consultation records, and platform analytics.

The server uses MongoDB for persistent data storage and supports role-based authorization for Patients, Doctors/Operators, and Administrators.

It also integrates Stripe for secure payment processing and Google Gemini for AI-powered initial health guidance.

## 🌐 Project Links

| Resource          | Link                                                               |
| ----------------- | ------------------------------------------------------------------ |
| Live Website      | [CareSync](https://caresync-bony.vercel.app)                       |
| Client Repository | [CareSync-Client](https://github.com/BonyAminAIUB/CareSync-Client) |
| Server Repository | [CareSync-Server](https://github.com/BonyAminAIUB/CareSync-Server) |

## ✨ Backend Features

### 🔐 Authentication & Authorization

- BetterAuth authentication integration.
- JWT-based authentication verification.
- Role-based authorization middleware.
- Secure access to protected API endpoints.
- Patient, Doctor/Operator, and Admin access control.
- Authentication validation for private resources.

### 👨‍⚕️ Specialist Management

- Manage doctor and specialist profiles.
- Retrieve specialist information.
- Search doctors by name, department, and location.
- Filter specialists by consultation fees and other criteria.
- Support sorting and pagination.
- Doctor verification and approval workflows.
- Manage specialist availability and consultation modes.

### 📅 Appointment Management

- Create and manage consultation slots.
- Retrieve available appointment schedules.
- Book specialist consultations.
- Prevent appointment slot collisions.
- Protect against duplicate confirmed bookings.
- Update appointment status.
- Cancel eligible appointments.
- Manage patient consultation queues.

### 💳 Payment Processing

- Stripe Checkout integration.
- Secure payment session creation.
- Server-side payment verification.
- Payment success, failure, and cancellation handling.
- Store transaction IDs and booking references.
- Track payment status and transaction history.
- Support payment records and invoice data.

### 🤖 AI Health Assistant

- Google Gemini API integration.
- Initial symptom guidance.
- Healthcare department recommendations.
- Specialist recommendation support.
- AI response processing through backend endpoints.
- Healthcare safety disclaimer support.

### 📊 Analytics & Reporting

- MongoDB aggregation pipelines.
- Doctor appointment analytics.
- Total revenue calculation.
- Monthly appointment statistics.
- Patient feedback and average rating analysis.
- Admin platform-wide analytics.
- Doctor earnings and consultation statistics.

### 🩺 Consultation Records

- Manage patient consultation records.
- Store consultation notes.
- Support digital prescription data.
- Track consultation progress.
- Retrieve appointment-related medical information for authorized users.

### 🛡️ Admin Operations

- Verify doctor credentials.
- Approve or reject specialist applications.
- Manage user roles.
- Suspend and reactivate accounts.
- Manage medical departments.
- Monitor appointments and payments.
- Generate platform analytics.

## 🧰 Technology Stack

| Technology              | Purpose                           |
| ----------------------- | --------------------------------- |
| Node.js                 | Backend runtime                   |
| Express.js              | REST API framework                |
| JavaScript / TypeScript | Backend development               |
| MongoDB                 | Database                          |
| BetterAuth              | Authentication integration        |
| JWT / JWKS              | Authentication token verification |
| Stripe                  | Payment processing                |
| Google Gemini API       | AI integration                    |
| REST API                | Client-server communication       |
| Vercel / Node Hosting   | Deployment                        |

## 🏗️ Backend Architecture

```text
             CareSync Client
                 (Next.js)
                    |
                    |
                 REST API
                    |
                    |
             CareSync Server
            (Node.js + Express)
                    |
        ┌───────────┼───────────┐
        |           |           |
        |           |           |
     MongoDB      Stripe      Gemini
     Database     Payments    AI API
```

The backend processes incoming requests, verifies authentication, applies role-based authorization, performs database operations, and integrates with external services.

## 💻 Installation & Setup

### Prerequisites

- Node.js
- npm
- Git
- MongoDB Atlas or local MongoDB
- Stripe account
- Google Gemini API key

### 1. Clone the Server Repository

```bash
git clone https://github.com/BonyAminAIUB/CareSync-Server.git

cd CareSync-Server
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory.

```env
MONGODB_URI=

CLIENT_URL=http://localhost:3000

PORT=8000

STRIPE_SECRET_KEY=

GEMINI_API_KEY=
```

### Environment Variable Description

| Variable            | Description                            |
| ------------------- | -------------------------------------- |
| `MONGODB_URI`       | MongoDB database connection string     |
| `CLIENT_URL`        | Frontend origin for CORS and redirects |
| `PORT`              | Backend server port                    |
| `STRIPE_SECRET_KEY` | Stripe secret API key                  |
| `GEMINI_API_KEY`    | Google Gemini API key                  |

### 4. Start the Development Server

```bash
npm run dev
```

The backend should run at:

[http://localhost:8000](http://localhost:8000)

### 5. Start the Production Server

```bash
npm start
```

If the repository uses a different start script, check the `scripts` section in `package.json`.

## 🔑 Demo Credentials

| Role              | Email                                            | Password        |
| ----------------- | ------------------------------------------------ | --------------- |
| Admin             | [admin@caresync.com](mailto\:admin@caresync.com) | Admin\@1234     |
| Doctor / Operator | Use seeded doctor account                        | Seeded password |
| Patient           | Use seeded patient account                       | Seeded password |

These accounts depend on the database seed data and deployed application configuration.

## 🗄️ Database

CareSync uses MongoDB for healthcare application data.

The backend manages:

- User authentication records.
- Doctor and specialist profiles.
- Medical departments.
- Consultation slots.
- Appointment bookings.
- Payment transactions.
- Consultation notes.
- Digital prescription records.
- Reviews and ratings.
- Support tickets.
- Analytics and reporting data.

## 🛡️ Technical Challenges

### 1. MongoDB Aggregation Pipeline

The backend uses MongoDB aggregation to support analytical endpoints.

Aggregation operations such as `$match`, `$group`, and `$project` help calculate:

- Total revenue.
- Monthly appointment volume.
- Doctor-wise appointment statistics.
- Average patient ratings.
- Platform-wide booking metrics.

### 2. Slot Collision & Double-Booking Prevention

Before confirming an appointment, the backend checks whether the requested doctor, date, and time slot are already booked.

The system rejects conflicting booking requests with an appropriate error response.

### 3. Role-Based Token Middleware

Protected endpoints validate authentication tokens and user roles.

Unauthorized users should receive:

- `401 Unauthorized` for missing or invalid authentication.
- `403 Forbidden` for insufficient permissions.

### 4. Compound Query, Filtering & Pagination

The backend supports specialist discovery using multiple filters.

Search functionality can include:

- Department.
- Consultation fee range.
- Location.
- Specialist name.
- Consultation availability.

Server-side sorting, `.skip()`, and `.limit()` help manage large datasets efficiently.

## 🔒 Security

- Sensitive environment variables are kept outside source code.
- MongoDB credentials remain private.
- Stripe secret keys are handled securely.
- Gemini API keys are stored in environment variables.
- Authentication tokens are verified before accessing protected routes.
- Role-based middleware restricts unauthorized access.
- Payment status is verified on the backend.
- CORS is configured for trusted frontend origins.
- Input validation and proper error handling are used for API requests.
- `.env` files must never be committed to GitHub.

## 🚀 Deployment

CareSync Server provides the backend API used by the live CareSync website.

**Live Website:**
[https://caresync-bony.vercel.app](https://caresync-bony.vercel.app)

**Client Repository:**
[https://github.com/BonyAminAIUB/CareSync-Client](https://github.com/BonyAminAIUB/CareSync-Client)

**Server Repository:**
[https://github.com/BonyAminAIUB/CareSync-Server](https://github.com/BonyAminAIUB/CareSync-Server)

For deployment:

1. Deploy the backend to a compatible Node.js hosting platform.
2. Configure MongoDB connection variables.
3. Configure Stripe and Gemini API keys.
4. Set the frontend origin using `CLIENT_URL`.
5. Configure CORS and production API URLs.
6. Test authentication, booking, payments, and analytics endpoints.
7. Verify that the live frontend communicates correctly with the backend.

## ⚕️ Medical Disclaimer

CareSync is a healthcare booking and telehealth coordination platform.

AI-generated health information is intended for preliminary guidance only and does not replace professional medical advice, diagnosis, or treatment.

Emergency symptoms require immediate professional medical attention.

## 👨‍💻 Developer

**Md Bony Amin**
Computer Science & Engineering Student
American International University-Bangladesh (AIUB)

---

\<p align="center">
&#x20; \<strong>CareSync — Making Healthcare More Accessible Through Technology.\</strong>
\</p>
