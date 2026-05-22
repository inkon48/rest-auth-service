const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  // Add some sensible defaults for production-readiness
  max: 20, // Max number of clients in the pool
  idleTimeoutMillis: 30000, // How long a client is allowed to remain idle before being closed
  connectionTimeoutMillis: 10000, // Increased to 10s for better reliability with cloud DBs
});

// The pool will emit an error on behalf of any idle clients
// it contains if a backend error or network partition happens
pool.on('error', async (err, client) => {
  console.error('Unexpected error on idle client', err);
});

module.exports = {
  /**
   * Execute a query against the pool.
   * @param {string} text - The SQL query
   * @param {any[]} params - The parameters for the query
   * @returns {Promise<any>} - The query result
   */
  async query(text, params) {
    try {
      const res = await pool.query(text, params);
      return res;
    } catch (err) {
      console.error('Error executing query', { text, err });
      throw err;
    }
  },

  /**
   * Get a client from the pool for transactions.
   * @returns {Promise<import('pg').PoolClient>}
   */
  async getClient() {
    const client = await pool.connect();
    return client;
  },

  /**
   * Close the pool (useful for testing or graceful shutdown)
   */
  async end() {
    await pool.end();
  }
};
