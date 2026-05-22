# Register API — Prompt

## Overview

Write a production-ready **async user registration API endpoint** in Node.js (Express) that handles all errors gracefully, validates input thoroughly, and follows REST best practices.

---

## Endpoint Specification

| Property | Value |
|---|---|
| Method | `POST` |
| Route | `/api/auth/register` |
| Content-Type | `application/json` |
| Auth required | No |

---

## Request Body

```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "password": "SecurePass123!"
}
```

---

## Validation Rules

| Field | Rules |
|---|---|
| `name` | Required, string, 2–64 characters, no special characters |
| `email` | Required, valid email format, must be unique in DB |
| `password` | Required, min 8 characters, at least 1 uppercase, 1 number, 1 symbol |

---

## Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Account created successfully.",
  "data": {
    "id": "usr_abc123",
    "name": "Jane Smith",
    "email": "jane@example.com",
    "createdAt": "2026-05-22T10:00:00.000Z"
  }
}
```

> **Never return the password or password hash in any response.**

---

## Error Responses

### 400 — Validation Error
```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "Invalid input.",
  "details": [
    { "field": "email", "issue": "Must be a valid email address." },
    { "field": "password", "issue": "Must contain at least one uppercase letter." }
  ]
}
```

### 409 — Conflict (Email already registered)
```json
{
  "success": false,
  "error": "EMAIL_ALREADY_EXISTS",
  "message": "An account with this email already exists."
}
```

### 500 — Internal Server Error
```json
{
  "success": false,
  "error": "INTERNAL_SERVER_ERROR",
  "message": "Something went wrong. Please try again later."
}
```

---

## Implementation Requirements

### Core Steps (in order)
1. Parse and sanitize the incoming request body
2. Run validation — return `400` immediately if any field fails
3. Check the database for an existing user with that email — return `409` if found
4. Hash the password using `bcrypt` with a salt round of **12**
5. Save the new user record to the database
6. Return `201` with the sanitized user object (no password)

### Error Handling
- Wrap the entire handler in a `try/catch` block
- Never expose stack traces, internal error messages, or DB errors to the client
- Log full error details server-side (e.g. with `winston` or `console.error`)
- Use a centralized error handler middleware for consistency

### Security Requirements
- Hash passwords with `bcrypt` — never store plaintext
- Sanitize all inputs to prevent XSS and injection attacks
- Rate-limit the endpoint (e.g. max 10 requests per IP per 15 minutes)
- Strip unknown fields from the request body before processing

### Async Pattern
- Use `async/await` throughout — no raw `.then()/.catch()` chains
- All DB calls must be awaited and wrapped in `try/catch`
- Never let an unhandled promise rejection crash the server

---

## Optional / Nice-to-Have

- Send a verification email after successful registration (async, non-blocking)
- Return a signed JWT or session token alongside the user object
- Use a validation library like `zod` or `joi` for schema enforcement
- Add request ID to error logs for traceability

---

## Deliverable

A single `register.js` (or `register.ts` for TypeScript) route handler file using Express, with:
- Input validation
- `bcrypt` password hashing
- Database interaction (Postgresql or Prisma)
- Graceful async error handling
- Clean, commented code
