import pg from 'pg';
const { Client } = pg;

async function check(url: string, label: string) {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    console.log(`[${label}] Successfully connected!`);
    const res = await client.query('SELECT count(*) FROM "User"');
    console.log(`[${label}] User count:`, res.rows[0].count);
    await client.end();
  } catch (err: any) {
    console.error(`[${label}] Connection failed:`, err.message);
    try { await client.end(); } catch {}
  }
}

async function main() {
  await check(
    'postgresql://codetoknow:49ad6406e8c9423075670635096d926e0f1716cf1e0d09b37616d5f0930894ba@127.0.0.1:5432/code_to_know',
    'Port 5432 - code_to_know'
  );
  await check(
    'postgresql://codetoknow_restore:49ad6406e8c9423075670635096d926e0f1716cf1e0d09b37616d5f0930894ba@127.0.0.1:5433/ctk_core01_db001_scratch',
    'Port 5433 - ctk_core01_db001_scratch'
  );
}

main();
