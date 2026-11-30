import fs from 'node:fs';
import pg from 'pg';
const { Client } = pg;

async function sync() {
  const secretPath = 'C:/Users/user/Documents/CODE-TO-KNOW_SECRETS/pg17_restore_user_password.txt';
  const pg17Password = fs.existsSync(secretPath)
    ? fs.readFileSync(secretPath, 'utf-8').trim()
    : '49ad6406e8c9423075670635096d926e0f1716cf1e0d09b37616d5f0930894ba';

  const src = new Client({
    host: '127.0.0.1',
    port: 5433,
    user: 'codetoknow_restore',
    password: pg17Password,
    database: 'ctk_core01_db001_scratch',
  });

  const dst = new Client({
    host: '127.0.0.1',
    port: 5432,
    user: 'codetoknow',
    password: '49ad6406e8c9423075670635096d926e0f1716cf1e0d09b37616d5f0930894ba',
    database: 'code_to_know',
  });

  await src.connect();
  await dst.connect();

  console.log('Connected to both databases.');

  const tables = [
    'Certification',
    'Subject',
    'PracticalTask',
    'PracticalStep',
    'ExamPaper',
    'Question',
    'QuestionOption',
  ];

  for (const table of tables) {
    const { rows } = await src.query(`SELECT * FROM "${table}"`);
    console.log(`Syncing ${table}: ${rows.length} rows...`);

    if (rows.length === 0) continue;

    const cols = Object.keys(rows[0]);
    const colList = cols.map((c) => `"${c}"`).join(', ');

    await dst.query('BEGIN');
    try {
      for (const row of rows) {
        const valPlaceholders = cols.map((_, i) => `$${i + 1}`).join(', ');
        const values = cols.map((c) => row[c]);
        const updateSets = cols
          .filter((c) => c !== 'id')
          .map((c) => `"${c}" = EXCLUDED."${c}"`)
          .join(', ');

        const conflictClause = updateSets.length > 0
          ? `ON CONFLICT (id) DO UPDATE SET ${updateSets}`
          : `ON CONFLICT (id) DO NOTHING`;

        const query = `
          INSERT INTO "${table}" (${colList})
          VALUES (${valPlaceholders})
          ${conflictClause}
        `;

        await dst.query(query, values);
      }
      await dst.query('COMMIT');
      console.log(`  -> ${table} sync complete!`);
    } catch (err: any) {
      await dst.query('ROLLBACK');
      console.error(`  -> ${table} sync failed:`, err.message);
      throw err;
    }
  }

  await src.end();
  await dst.end();
  console.log('All tables synced successfully!');
}

sync().catch(console.error);
