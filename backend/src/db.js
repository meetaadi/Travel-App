import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';

export const mysqlConnectionOptions = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  charset: 'utf8mb4',
  ...(process.env.MYSQL_SSL_CA ? { ssl: { ca: readFileSync(path.resolve(process.env.MYSQL_SSL_CA)) } } : {}),
};

export const pool = mysql.createPool({
  ...mysqlConnectionOptions,
  database: process.env.MYSQL_DATABASE || 'psyroam',
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 5,
  idleTimeout: 60_000,
  queueLimit: 0,
  timezone: 'Z',
  decimalNumbers: true,
});

export const query = async (sql, values = []) => {
  const [rows] = await pool.execute(sql, values);
  return rows;
};
