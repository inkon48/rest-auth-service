const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { insertData } = require("./operations");
const db = require("./db");
const app = express();

// Middleware to parse JSON request bodies
app.use(express.json());

const path = require("path");
const publicPath = path.join(__dirname);

const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-production";
const MAX_IP_ATTEMPTS = 5;
const MAX_EMAIL_ATTEMPTS = 10;
const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const EMAIL_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const LOCK_THRESHOLD = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const DUMMY_PASSWORD_HASH = "$2b$12$KIXQf1sPv1u9.cDP60vsJOI0p5xxofg1vpGad2nzT9F2GPjP3cJ2W";

const loginAttempts = {
  ip: new Map(),
  email: new Map(),
};

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function sanitizeLoginBody(body) {
  return {
    email: normalizeEmail(body?.email),
    password: String(body?.password || ""),
  };
}

function validateLoginPayload(payload) {
  const errors = [];

  if (!payload.email) {
    errors.push({ field: "email", issue: "Email is required." });
  } else if (payload.email.length > 255) {
    errors.push({ field: "email", issue: "Email must be 255 characters or fewer." });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    errors.push({ field: "email", issue: "Must be a valid email address." });
  }

  if (!payload.password) {
    errors.push({ field: "password", issue: "Password is required." });
  } else if (payload.password.length < 8 || payload.password.length > 128) {
    errors.push({ field: "password", issue: "Password must be 8 to 128 characters long." });
  }

  return errors;
}

function getRateLimitEntry(map, key, windowMs) {
  const now = Date.now();
  const entry = map.get(key);

  if (!entry || entry.expiresAt <= now) {
    const newEntry = { count: 0, expiresAt: now + windowMs };
    map.set(key, newEntry);
    return newEntry;
  }

  return entry;
}

function incrementRateLimit(map, key, windowMs) {
  const entry = getRateLimitEntry(map, key, windowMs);
  entry.count += 1;
  return entry.count;
}

function isIpRateLimited(ip) {
  return getRateLimitEntry(loginAttempts.ip, ip, IP_WINDOW_MS).count >= MAX_IP_ATTEMPTS;
}

function isEmailRateLimited(email) {
  return getRateLimitEntry(loginAttempts.email, email, EMAIL_WINDOW_MS).count >= MAX_EMAIL_ATTEMPTS;
}

function buildRateLimitResponse(res) {
  return res.status(429).json({
    success: false,
    error: "RATE_LIMIT_EXCEEDED",
    message: "Too many login attempts. Please wait before trying again.",
  });
}

async function findUserByEmail(email) {
  const query = `
    SELECT id, name, email, password_hash, created_at
    FROM users_v2
    WHERE LOWER(email) = $1
    LIMIT 1;
  `;
  const result = await db.query(query, [email]);
  return result.rows[0] || null;
}

function isLocked(user) {
  if (!user?.locked_until) {
    return false;
  }

  return new Date(user.locked_until).getTime() > Date.now();
}

async function recordFailedLogin(user) {
  const currentAttempts = Number(user.failed_attempts || 0) + 1;
  const lockUntil = currentAttempts >= LOCK_THRESHOLD ? new Date(Date.now() + LOCK_DURATION_MS) : null;

  const query = `
    UPDATE users_v2
    SET failed_attempts = $1,
        locked_until = $2
    WHERE id = $3;
  `;

  await db.query(query, [currentAttempts, lockUntil, user.id]);
}

async function resetLoginState(userId, refreshTokenHash) {
  const query = `
    UPDATE users_v2
    SET failed_attempts = 0,
        locked_until = NULL,
        last_login_at = NOW(),
        refresh_token = $1
    WHERE id = $2;
  `;
  await db.query(query, [refreshTokenHash, userId]);
}

function createRefreshToken() {
  return crypto.randomBytes(48).toString("hex");
}

function createAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

function buildUserResponse(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.created_at ? new Date(user.created_at).toISOString() : null,
  };
}

function isDatabaseConnectionError(error) {
  return ["ETIMEDOUT", "ENETUNREACH", "ECONNREFUSED", "ECONNRESET"].includes(error?.code);
}

// Serve HTML pages and static assets from the workspace root
app.use(express.static(publicPath));

app.get("/register", (req, res) => {
    res.sendFile(path.join(publicPath, "register.html"));
});

app.get("/login", (req, res) => {
    res.sendFile(path.join(publicPath, "login.html"));
});

app.get("/", (req, res) => {
    res.send("<p>Welcome</p>");
});


app.post("/api/auth/login", async (req, res) => {
  const payload = sanitizeLoginBody(req.body);
  const validationErrors = validateLoginPayload(payload);

  if (validationErrors.length > 0) {
    return res.status(400).json({
      success: false,
      error: "VALIDATION_ERROR",
      message: "Invalid input.",
      details: validationErrors,
    });
  }

  const clientIp = req.ip || req.connection?.remoteAddress || "unknown";
  if (isIpRateLimited(clientIp) || isEmailRateLimited(payload.email)) {
    return buildRateLimitResponse(res);
  }

  const matchedIpCount = incrementRateLimit(loginAttempts.ip, clientIp, IP_WINDOW_MS);
  const matchedEmailCount = incrementRateLimit(loginAttempts.email, payload.email, EMAIL_WINDOW_MS);

  if (matchedIpCount > MAX_IP_ATTEMPTS || matchedEmailCount > MAX_EMAIL_ATTEMPTS) {
    return buildRateLimitResponse(res);
  }

  try {
    const user = await findUserByEmail(payload.email);

    if (!user) {
      await bcrypt.compare(payload.password, DUMMY_PASSWORD_HASH);
      return res.status(401).json({
        success: false,
        error: "INVALID_CREDENTIALS",
        message: "Incorrect email or password.",
      });
    }

    if (isLocked(user)) {
      return res.status(423).json({
        success: false,
        error: "ACCOUNT_LOCKED",
        message: "Your account has been temporarily locked due to too many failed attempts. Try again in 15 minutes.",
      });
    }

    if (user.is_verified === false) {
      return res.status(403).json({
        success: false,
        error: "EMAIL_NOT_VERIFIED",
        message: "Please verify your email address before logging in.",
      });
    }

    const passwordMatches = await bcrypt.compare(payload.password, user.password_hash);
    if (!passwordMatches) {
      await recordFailedLogin(user);
      return res.status(401).json({
        success: false,
        error: "INVALID_CREDENTIALS",
        message: "Incorrect email or password.",
      });
    }

    const refreshToken = createRefreshToken();
    const refreshTokenHash = await bcrypt.hash(refreshToken, 12);
    await resetLoginState(user.id, refreshTokenHash);

    const accessToken = createAccessToken({
      userId: user.id,
      email: user.email,
    });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: REFRESH_TOKEN_EXPIRY_MS,
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user: buildUserResponse(user),
        token: {
          accessToken,
          tokenType: "Bearer",
          expiresIn: 900,
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    if (isDatabaseConnectionError(error)) {
      return res.status(503).json({
        success: false,
        error: "SERVICE_UNAVAILABLE",
        message: "Database unavailable. Please try again later.",
      });
    }

    return res.status(500).json({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
      message: "Something went wrong. Please try again later.",
    });
  }
});


/**
 * POST /api/auth/register
 * Handles user registration by validating input and inserting data via operations.js.
 */
app.post("/api/auth/register", async (req, res) => {
    const { name, email, password } = req.body;

    // 1. Thorough Input Validation (as per register-api.md)
    const errors = [];
    if (!name || name.length < 2 || name.length > 64) {
        errors.push({ field: "name", issue: "Name must be between 2 and 64 characters." });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        errors.push({ field: "email", issue: "Must be a valid email address." });
    }
    if (!password || password.length < 8) {
        errors.push({ field: "password", issue: "Password must be at least 8 characters long." });
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            error: "VALIDATION_ERROR",
            message: "Invalid input.",
            details: errors
        });
    }

    try {
        // 2. Insert data using the secure operation
        const newUser = await insertData(name, email, password);

        // 3. Success Response
        return res.status(201).json({
            success: true,
            message: "Account created successfully.",
            data: newUser
        });

    } catch (error) {
        // Log the full error for debugging
        console.error("FULL REGISTRATION ERROR:", error);

        // 4. Specific error handling for duplicate emails
        if (error.code === 'EMAIL_ALREADY_EXISTS') {
            return res.status(409).json({
                success: false,
                error: "EMAIL_ALREADY_EXISTS",
                message: error.message
            });
        }

        // 5. Generic Error Handling
        console.error("Registration Error:", error);
        return res.status(500).json({
            success: false,
            error: "INTERNAL_SERVER_ERROR",
            message: "Something went wrong. Please try again later."
        });
    }
});

app.use(async (err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            error: "INVALID_JSON",
            message: "Request body must be valid JSON."
        });
    }

    return next(err);
});

app.use(async (req, res) => {
    res.status(404).json({
        success: false,
        error: "NOT_FOUND",
        message: "Route not found."
    });
});

app.use(async (err, req, res, next) => {
    console.error("Unhandled server error:", err);
    res.status(500).json({
        success: false,
        error: "INTERNAL_SERVER_ERROR",
        message: "Something went wrong. Please try again later."
    });
});

async function startServer() {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, async () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

if (require.main === module) {
    startServer();
}

module.exports = {
    app,
    startServer
};
