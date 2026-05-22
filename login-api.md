# Login API — Prompt

## Overview

Write a production-ready **async user login API endpoint** in Node.js (Express) that handles all errors gracefully, validates input thoroughly, prevents common authentication attacks, and follows REST best practices.

---

## Endpoint Specification

| Property | Value |
|---|---|
| Method | `POST` |
| Route | `/api/auth/login` |
| Content-Type | `application/json` |
| Auth required | No |

---

## Request Body

```json
{
  "email": "jane@example.com",
  "password": "SecurePass123!"
}
```

---

## Validation Rules

| Field | Rules |
|---|---|
| `email` | Required, valid email format, max 255 characters |
| `password` | Required, min 8 characters, max 128 characters |

---

## Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "user": {
      "id": "usr_abc123",
      "name": "Jane Smith",
      "email": "jane@example.com",
      "createdAt": "2026-05-22T10:00:00.000Z"
    },
    "token": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "tokenType": "Bearer",
      "expiresIn": 900
    }
  }
}
```

> **Never return the password, password hash, or any internal ID in any response.**

---

## Error Responses

### 400 — Validation Error
```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "Invalid input.",
  "details": [
    { "field": "email", "issue": "Must be a valid email address." }
  ]
}
```

### 401 — Invalid Credentials
```json
{
  "success": false,
  "error": "INVALID_CREDENTIALS",
  "message": "Incorrect email or password."
}
```

> **Always return the same generic message for both wrong email and wrong password — never reveal which one failed. This prevents user enumeration attacks.**

### 403 — Account Not Verified
```json
{
  "success": false,
  "error": "EMAIL_NOT_VERIFIED",
  "message": "Please verify your email address before logging in."
}
```

### 423 — Account Locked
```json
{
  "success": false,
  "error": "ACCOUNT_LOCKED",
  "message": "Your account has been temporarily locked due to too many failed attempts. Try again in 15 minutes."
}
```

### 429 — Too Many Requests
```json
{
  "success": false,
  "error": "RATE_LIMIT_EXCEEDED",
  "message": "Too many login attempts. Please wait before trying again."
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
3. Check rate limit for this IP — return `429` if exceeded
4. Look up the user by email in the database
5. If user not found — return `401` with the **same generic message** as wrong password (never reveal which failed)
6. Check if the account is locked due to failed attempts — return `423` if locked
7. Check if the email is verified — return `403` if not verified
8. Compare the submitted password against the stored hash using `bcrypt.compare()`
9. If password is wrong — increment the failed attempt counter, lock account if threshold reached, return `401`
10. If password is correct — reset the failed attempt counter
11. Sign a JWT access token with a short expiry (`15m`) and a refresh token with a long expiry (`7d`)
12. Store the refresh token (hashed) in the database or a secure HTTP-only cookie
13. Return `200` with the sanitized user object and token

---

## Error Handling
- Wrap the entire handler in a `try/catch` block
- Never expose stack traces, DB errors, or internal messages to the client
- Log full error details server-side with a request ID for traceability
- Use a centralized error handler middleware for consistency

---

## Security Requirements

### Password & Hashing
- Always use `bcrypt.compare()` — never compare plaintext passwords
- Never log or expose the password in any error message or log

### Brute Force Protection
- Track failed login attempts per user in the DB (`failed_attempts`, `locked_until` columns)
- Lock the account for **15 minutes** after **5 consecutive failed attempts**
- Reset the counter on successful login

### Timing Attack Prevention
- If the user is **not found**, still run a **dummy `bcrypt.compare()`** to keep response time consistent — this prevents attackers from detecting valid emails via response timing

```js
// Always do this even if user doesn't exist
const dummyHash = '$2b$12$invalidhashfortimingprevention000000000000000000000';
await bcrypt.compare(password, dummyHash);
```

### JWT
- Sign access token with `HS256` or `RS256` algorithm
- Access token expiry: **15 minutes**
- Refresh token expiry: **7 days**
- Store refresh token **hashed** in the DB — never store raw tokens
- Include only non-sensitive claims in JWT payload (`userId`, `email`, `iat`, `exp`)

### Rate Limiting
- Max **5 login attempts per IP per 15 minutes**
- Separate stricter limit per email: **10 attempts per email per hour**
- Use `express-rate-limit` with a Redis store for distributed environments

### Transport & Headers
- Always serve over **HTTPS only**
- Set HTTP-only, Secure, SameSite=Strict cookie for refresh token
- Add security headers via `helmet`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Strict-Transport-Security`

### Input Sanitization
- Strip unknown fields from request body before processing
- Sanitize inputs to prevent XSS and injection attacks
- Normalize email to lowercase before DB lookup

---

## Async Pattern
- Use `async/await` throughout — no raw `.then()/.catch()` chains
- All DB calls must be awaited and wrapped in `try/catch`
- Never let an unhandled promise rejection crash the server

---

## Database Columns Needed (additions to `users_v2`)

```sql
ALTER TABLE users_v2
  ADD COLUMN is_verified       BOOLEAN       NOT NULL DEFAULT FALSE,
  ADD COLUMN failed_attempts   INT           NOT NULL DEFAULT 0,
  ADD COLUMN locked_until      TIMESTAMPTZ,
  ADD COLUMN last_login_at     TIMESTAMPTZ,
  ADD COLUMN refresh_token     TEXT;
```

---

## Optional / Nice-to-Have

- Refresh token rotation — issue a new refresh token on every use, invalidate the old one
- Detect suspicious logins (new device, new country) and notify the user by email
- Log login events (IP, user agent, timestamp) to a separate `login_logs` table
- Support `rememberMe` flag in request body to extend refresh token expiry to 30 days
- Use a validation library like `zod` or `joi` for schema enforcement

---

## Deliverable

A single `login.js` (or `login.ts` for TypeScript) route handler file using Express, with:
- Input validation and sanitization
- Brute force and timing attack protection
- `bcrypt.compare()` password verification
- JWT access + refresh token generation
- Account lock logic
- Database interaction (Mongoose or Prisma)
- Graceful async error handling
- Clean, commented code