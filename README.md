# SalonBook – Backend API

SalonBook is a salon appointment booking platform powered by a RESTful backend API built with Node.js and Express.js. It provides secure authentication, role-based authorization, salon service management, appointment booking, customer management, image uploads, and Stripe payment processing.

The backend serves the SalonBook frontend through structured REST APIs and manages application data using MongoDB. It also implements JWT verification, protected routes, account blocking, and verified Stripe webhook integration to ensure secure payment processing.

## Live Website

🌐 **Frontend Application:** https://salonbook-client-bony8.vercel.app

## Project Repositories

- **Client Repository:** https://github.com/BonyAminAIUB/SalonBook-Client
- **Server Repository:** https://github.com/BonyAminAIUB/SalonBook-Server

## Key Features

### 1. Authentication & Authorization
- Customer registration with name, email, and password.
- Secure email and password login.
- Google OAuth 2.0 authentication.
- JWT-based authentication using HS256.
- Secure password hashing using Node.js crypto (scrypt).
- HttpOnly cookie and Bearer token authentication.
- Protected API routes with JWT verification middleware.
- Role-based authorization for Admin and Customer.
- Blocked account access prevention.
- Public registration is restricted to customer accounts.
- Admin accounts are provisioned separately.

### 2. Salon Service Management
- Retrieve all active salon services.
- Search services by name.
- Filter services by category.
- Sort services by price.
- Pagination support.
- Retrieve individual service details.
- Admin-only service creation, updating, and deletion.
- Activate or deactivate salon services.
- Validate service prices and estimated durations.

### 3. Appointment Booking System
- Retrieve available appointment time slots.
- Create appointment requests with date, time slot, and optional message.
- Automatically assign Pending appointment status.
- Automatically assign Unpaid payment status.
- Prevent duplicate active bookings for the same date and time slot.
- Prevent booking for inactive services.
- Prevent administrators and blocked users from creating appointments.
- Allow customers to cancel their own pending appointments.
- Allow administrators to confirm pending appointments.
- Allow administrators to cancel pending or confirmed appointments.
- Customers can access only their own appointment records.

### 4. Customer Management
- Retrieve registered customer information.
- View customer appointment statistics.
- Block and unblock customer accounts.
- Prevent blocked users from accessing protected features.
- Restrict account management operations to administrators.

### 5. Stripe Payment Integration
- Create Stripe Checkout Sessions.
- Allow payment only for confirmed and unpaid appointments.
- Redirect customers to Stripe Checkout.
- Handle successful and cancelled checkout sessions.
- Verify Stripe webhook signatures.
- Update appointment payment status only after verified webhook events.
- Automatically maintain payment transaction records.
- Support payment failure and refund-related event handling.
- Prevent manual modification of transaction payment status.

### 6. Image Upload Integration
- Upload profile images through ImgBB.
- Upload salon service images through the image upload API.
- Accept base64 image data URLs.
- Validate image upload payload size.
- Keep ImgBB API credentials secure on the server.

### 7. Profile Management
- Update customer and administrator profile information.
- Update name, phone number, and profile image.
- Restrict profile updates to the authenticated account owner.
- Prevent users from changing their own role or blocked status.

### 8. API Security & Error Handling
- JWT verification middleware.
- Server-side role verification.
- CORS configuration.
- Secure HttpOnly authentication cookies.
- Input validation and request error handling.
- Consistent JSON API responses.
- Proper HTTP status codes for errors.
- Stripe webhook signature verification.

## Technology Stack

| Category | Technologies |
|---|---|
| Runtime | Node.js |
| Backend Framework | Express.js 5 |
| Programming Language | JavaScript (ES Modules) |
| Database | MongoDB |
| Database Driver | Official MongoDB Node.js Driver |
| Authentication | JWT (HS256) |
| Password Hashing | Node.js Crypto (scrypt) |
| OAuth | Google OAuth 2.0 |
| Payment Gateway | Stripe Checkout |
| Image Hosting | ImgBB |
| API Architecture | REST API |
| Deployment Configuration | Vercel |

## Installation & Setup

Follow these steps to run the SalonBook backend locally.

### Prerequisites

Make sure you have the following installed:

- Node.js 20 or later
- npm
- MongoDB Atlas account or local MongoDB instance
- Git
- Stripe account (for payment integration)
- Google Cloud OAuth credentials (for Google authentication)
- ImgBB API key (for image uploads)

### 1. Clone the Repository

```bash
git clone https://github.com/BonyAminAIUB/SalonBook-Server.git
```

### 2. Navigate to the Project Directory

```bash
cd SalonBook-Server
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory and configure the required environment variables.

```env
PORT=8000
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=salonbook

JWT_SECRET=your_jwt_secret
COOKIE_SECURE=false

CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:8000

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=your_google_redirect_uri

IMGBB_API_KEY=your_imgbb_api_key

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret

BETTER_AUTH_URL=your_auth_url
BETTER_AUTH_SECRET=your_auth_secret

ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_admin_password
```

**Important:** Never commit `.env` files or expose actual secret credentials in the GitHub repository.

### 5. Seed Sample Services

Run the following command to seed the sample salon services into MongoDB.

```bash
npm run seed:services
```

This command also prepares the appointment time-slot index.

### 6. Run the Development Server

```bash
npm run dev
```

The backend API will run at:

```text
http://localhost:8000
```

### 7. Check API Health

Open the following endpoint in your browser:

```text
http://localhost:8000/api/health
```

It provides a health check for the backend API.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the development server with Node.js watch mode |
| `npm start` | Starts the production server |
| `npm run seed:services` | Seeds sample salon services and prepares the appointment slot index |

## Environment Variables

The following environment variables are used to configure the backend application.

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB` | MongoDB database name |
| `JWT_SECRET` | Secret key for signing JWT tokens |
| `COOKIE_SECURE` | Controls Secure cookie configuration |
| `CLIENT_URL` | Frontend application URL for CORS and redirects |
| `SERVER_URL` | Public backend URL for OAuth configuration |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Google OAuth callback URL |
| `IMGBB_API_KEY` | ImgBB image hosting API key |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `BETTER_AUTH_URL` | Reserved authentication configuration URL |
| `BETTER_AUTH_SECRET` | Fallback secret configuration for token utility |
| `ADMIN_EMAIL` | Email used for administrator provisioning |
| `ADMIN_PASSWORD` | Password used for administrator provisioning |

**Security Note:** All sensitive credentials must be configured through environment variables. Never push real API keys, database credentials, OAuth secrets, or payment credentials to GitHub.

## API Endpoints Overview

### Authentication APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new customer |
| POST | `/api/auth/login` | Authenticate a customer |
| GET | `/api/auth/me` | Retrieve authenticated user information |
| POST | `/api/auth/logout` | Logout the authenticated user |
| PATCH | `/api/auth/profile` | Update own profile information |
| POST | `/api/auth/upload-avatar` | Upload profile or service image |
| GET | `/api/auth/google` | Initiate Google OAuth |
| GET | `/api/auth/google/callback` | Handle Google OAuth callback |

### Service APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/services` | Retrieve active services |
| GET | `/api/services/:id` | Retrieve service details |
| GET | `/api/admin/services` | Retrieve all services (Admin) |
| POST | `/api/admin/services` | Create a new service (Admin) |
| GET | `/api/admin/services/:id` | Retrieve a specific service (Admin) |
| PATCH | `/api/admin/services/:id` | Update service information (Admin) |
| DELETE | `/api/admin/services/:id` | Delete a service (Admin) |
| PATCH | `/api/admin/services/:id/status` | Activate or deactivate a service (Admin) |

### Appointment APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/appointments/availability` | Retrieve available appointment slots |
| POST | `/api/appointments` | Create an appointment request |
| GET | `/api/appointments/mine` | Retrieve own appointments |
| PATCH | `/api/appointments/:id/cancel` | Cancel own pending appointment |

### Admin APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/stats` | Retrieve dashboard statistics |
| GET | `/api/admin/appointments` | Retrieve all appointments |
| PATCH | `/api/admin/appointments/:id/confirm` | Confirm an appointment |
| PATCH | `/api/admin/appointments/:id/cancel` | Cancel an appointment |
| GET | `/api/admin/users` | Retrieve registered customers |
| PATCH | `/api/admin/users/:id/block` | Block or unblock a customer |
| GET | `/api/admin/transactions` | Retrieve payment transactions |

### Payment APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/appointments/:id/checkout` | Create Stripe Checkout Session |
| POST | `/api/payments/webhook` | Verify Stripe webhook events and update payment records |

## Project Structure

```text
SalonBook-Server/
│
├── src/
│   ├── config/
│   │   └── db.js                  # MongoDB connection
│   │
│   ├── middleware/
│   │   └── auth.middleware.js    # Authentication and authorization
│   │
│   ├── models/                    # Data models and validators
│   │
│   ├── controllers/               # Business logic
│   │
│   ├── routes/                    # REST API routes
│   │
│   ├── utils/                     # Token, password, and cookie helpers
│   │
│   └── seed/
│       └── services.seed.js       # Sample service seed script
│
├── index.js                       # Express application entry point
├── package.json
├── package-lock.json
├── vercel.json
└── .gitignore
```

## Database Collections

The application uses MongoDB to manage the following main collections:

| Collection | Description |
|---|---|
| `users` | Stores registered customer and administrator information |
| `services` | Stores salon service information |
| `appointments` | Stores customer appointment requests and booking status |
| `transactions` | Stores Stripe payment transaction records |

## Payment Workflow

1. A customer submits an appointment request.
2. The appointment is stored with Pending status and Unpaid payment status.
3. An administrator reviews and confirms the appointment.
4. The customer selects Pay Now from the dashboard.
5. The backend creates a Stripe Checkout Session.
6. The customer completes the payment through Stripe Checkout.
7. Stripe sends a signed webhook event to the backend.
8. The backend verifies the webhook signature.
9. After successful verification, the appointment payment status is updated to Paid and the transaction record is saved.

**Security:** Payment status is never updated based only on the frontend success redirect. A verified Stripe webhook event is required.

## Stripe Webhook Testing (Local Development)

To test Stripe webhooks locally, use the Stripe CLI.

```bash
stripe listen --forward-to localhost:8000/api/payments/webhook
```

Configure the generated webhook signing secret in your local `.env` file as `STRIPE_WEBHOOK_SECRET`.

The backend processes verified Stripe events to maintain payment and transaction records.

## Security Considerations

- JWT verification is required for protected APIs.
- Server-side role verification prevents unauthorized access.
- Customer and administrator permissions are separated.
- Passwords are securely hashed using scrypt.
- HttpOnly cookies help protect authentication sessions.
- Blocked accounts cannot access protected platform features.
- Customers can manage only their own appointments.
- Payment records are maintained through verified Stripe webhook events.
- Users cannot modify their own roles or blocked status.
- Sensitive environment variables are excluded from version control.

## Frontend Integration

The SalonBook backend is designed to work with a separate Next.js frontend application.

**Frontend Repository:** https://github.com/BonyAminAIUB/SalonBook-Client

**Frontend Live Website:** https://salonbook-client-bony8.vercel.app

The frontend communicates with the backend using REST API requests for authentication, services, appointments, dashboards, image uploads, and payment operations.

---

**Developed as Assignment 9 – Category 002**

**Project:** SalonBook – Salon Appointment Booking Platform

**Backend Developer:** Md Bony Amin
