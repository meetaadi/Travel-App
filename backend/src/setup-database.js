import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readdir } from 'node:fs/promises';
import { destinations } from '../../database/destinations.js';
import { mysqlConnectionOptions } from './db.js';

const connection = await mysql.createConnection({
  ...mysqlConnectionOptions,
  database: process.env.MYSQL_DATABASE || 'psyroam',
  multipleStatements: true,
});

try {
  const schema = await readFile(fileURLToPath(new URL('../../database/schema.sql', import.meta.url)), 'utf8');
  await connection.query(schema);
  await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(190) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
  const migrationDir = fileURLToPath(new URL('../../database/migrations/', import.meta.url));
  for (const file of (await readdir(migrationDir)).filter(name => name.endsWith('.sql')).sort()) {
    const [applied] = await connection.execute('SELECT version FROM schema_migrations WHERE version=?', [file]);
    if (applied.length) continue;
    const sql = await readFile(`${migrationDir}/${file}`, 'utf8');
    for (const statement of sql.split(';').map(item => item.trim()).filter(Boolean)) {
      const column = statement.match(/^ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)/i);
      if (column) {
        const [existing] = await connection.execute('SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?', column.slice(1));
        if (existing.length) continue;
      }
      await connection.query(statement);
    }
    await connection.execute('INSERT INTO schema_migrations(version) VALUES (?)', [file]);
  }
  const insertPlace = `INSERT IGNORE INTO places (slug,name,country,country_code,summary,history_notes,culture_notes,food_notes,travel_tips,image_ref) VALUES (?,?,?,?,?,?,?,?,?,?)`;
  for (const place of destinations) await connection.execute(insertPlace, [place.slug,place.name,place.country,place.countryCode,place.summary,place.historyNotes,place.cultureNotes,place.foodNotes,place.travelTips,place.imageRef]);
  if (process.argv.includes('--seed')) {
    const seed = await readFile(fileURLToPath(new URL('../../database/seed.sql', import.meta.url)), 'utf8');
    await connection.query(seed);
  }
  console.log(process.argv.includes('--seed') ? 'PsyRoam schema and sample stories are ready.' : 'PsyRoam schema is ready. Run with --seed to add sample travelers.');
} finally {
  await connection.end();
}
