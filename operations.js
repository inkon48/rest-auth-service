const bcrypt = require('bcrypt');
const db = require('./db');

/**
 * Configuration for security parameters.
 */
const SALT_ROUNDS = 12;

/**
 * Inserts a new user into the 'users' table.
 * 
 * @async
 * @function insertData
 * @param {string} name - The user's full name.
 * @param {string} email - The user's email address (unique identifier).
 * @param {string} password - The user's plain text password.
 * @returns {Promise<Object>} The sanitized user record (id, name, email, created_at).
 * @throws {Error} Throws a 'EMAIL_ALREADY_EXISTS' error if the email is not unique.
 * @throws {Error} Throws a generic error for other database or system failures.
 */
async function insertData(name, email, password) {
  // Validate input presence (basic check)
  if (!name || !email || !password) {
    throw new Error('Name, email, and password are required for registration.');
  }

  try {
    // 1. Securely hash the password before storage
    // This prevents plain-text exposure in case of a database breach.
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // 2. Define the SQL query with placeholders to prevent SQL injection
    const queryText = `
      INSERT INTO users_v2 (name, email, password_hash, is_verified)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, created_at;
    `;
    const values = [name, email, hashedPassword, true];

    // 3. Execute the query using the pool-based query method from db.js
    const result = await db.query(queryText, values);
    
    // 4. Return the newly created user (excluding the sensitive password hash)
    return result.rows[0];

  } catch (error) {
    // Handle PostgreSQL unique constraint violation (error code 23505)
    // This is the 'right way' to handle duplicate emails: let the DB enforce integrity
    // and map the error to a user-friendly message/code.
    if (error.code === '23505') {
      const conflictError = new Error('An account with this email already exists.');
      conflictError.status = 409;
      conflictError.code = 'EMAIL_ALREADY_EXISTS';
      throw conflictError;
    }

    // Re-throw other errors to be handled by the caller or global error handler
    throw error;
  }
}

module.exports = {
  insertData,
};
