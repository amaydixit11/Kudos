import { Pool } from 'pg';

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Without a listener, a dropped idle connection crashes the service
pool.on('error', (error) => console.error('Database connection lost:', error.message));
