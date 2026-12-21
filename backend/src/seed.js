const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const DEMO_USERS = [
  { name: 'Amit Sharma', email: 'amit@example.com', password: 'password123' },
  { name: 'Riya Verma', email: 'riya@example.com', password: 'password123' },
  { name: 'Kabir Patel', email: 'kabir@example.com', password: 'password123' },
];

async function seed() {
  try {
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    await pool.query(schemaSql);
    console.log('Tables created successfully!');

    for (const user of DEMO_USERS) {
      const hash = await bcrypt.hash(user.password, 10);
      await pool.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING`,
        [user.name, user.email, hash]
      );
    }

    console.log('3 demo users seeded!');
  } catch (err) {
    console.error('Seed error:', err.message);
  } finally {
    await pool.end();
  }
}

seed();