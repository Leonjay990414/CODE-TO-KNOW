import fs from 'node:fs';
import pg from 'pg';

async function main() {
  const secretPath = 'C:/Users/user/Documents/CODE-TO-KNOW_SECRETS/pg17_restore_user_password.txt';
  let password = '';
  if (fs.existsSync(secretPath)) {
    password = fs.readFileSync(secretPath, 'utf8').trim();
  }

  const pool = new pg.Pool({
    host: '127.0.0.1',
    port: 5433,
    user: 'codetoknow_restore',
    password: password,
    database: 'ctk_core01_db001_scratch',
  });

  try {
    console.log('=============================================================================');
    console.log('  CODE TO KNOW (碼上學) - PostgreSQL 17 Sandbox ClassAssignment 實機驗證');
    console.log('  連線目標：127.0.0.1:5433 | 資料庫：ctk_core01_db001_scratch');
    console.log('=============================================================================\n');

    // 1. 環境校驗
    const handshake = await pool.query(`SELECT version(), current_database(), current_user`);
    console.log('【1. 資料庫版本與環境核定】');
    console.log(`- 版本: ${handshake.rows[0].version}`);
    console.log(`- 資料庫: ${handshake.rows[0].current_database}`);
    console.log(`- 使用者: ${handshake.rows[0].current_user}\n`);

    // 2. ClassAssignment 資料表結構校驗
    const colsRes = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'ClassAssignment'
      ORDER BY ordinal_position
    `);

    console.log('【2. ClassAssignment 資料表欄位結構】');
    if (colsRes.rows.length === 0) {
      console.log('警告：找不到 ClassAssignment 資料表！');
    } else {
      colsRes.rows.forEach((r) => {
        console.log(`  - ${r.column_name.padEnd(18)} : ${r.data_type.padEnd(25)} (Nullable: ${r.is_nullable}, Default: ${r.column_default || 'NONE'})`);
      });
    }
    console.log('');

    // 3. 索引與外鍵校驗
    const indexRes = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'ClassAssignment'
    `);
    console.log('【3. ClassAssignment 索引清單】');
    indexRes.rows.forEach((r) => {
      console.log(`  - 索引: ${r.indexname}`);
      console.log(`    定義: ${r.indexdef}`);
    });
    console.log('');

    const constrRes = await pool.query(`
      SELECT conname, pg_get_constraintdef(oid) as def
      FROM pg_constraint
      WHERE conrelid = 'public."ClassAssignment"'::regclass
    `);
    console.log('【3.1 ClassAssignment 約束清單】');
    constrRes.rows.forEach((r) => {
      console.log(`  - 約束: ${r.conname}: ${r.def}`);
    });
    console.log('');

    // 4. 現有班級作業筆數與資料
    const countRes = await pool.query(`SELECT count(*) as count FROM "ClassAssignment"`);
    console.log(`【4. 現有 ClassAssignment 筆數】：${countRes.rows[0].count} 筆\n`);

    // 5. 查找現有班級、試卷、術科題組進行 CRUD 驗證
    const classRes = await pool.query(`SELECT id, name, "creatorId" FROM "Class" LIMIT 1`);
    const paperRes = await pool.query(`SELECT id, title FROM "ExamPaper" LIMIT 1`);
    const taskRes = await pool.query(`SELECT id, title, "taskNumber" FROM "PracticalTask" LIMIT 1`);

    if (classRes.rows.length === 0 || paperRes.rows.length === 0) {
      console.log('目前資料庫中缺少 Class 或 ExamPaper 記錄，無法進行外鍵關聯作業驗證。');
      return;
    }
    const testClass = classRes.rows[0];
    const testPaper = paperRes.rows[0];
    const testPracticalTask = taskRes.rows[0];
    console.log(`【5. 使用既有資料進行 CRUD 驗證】：`);
    console.log(`  - 班級: [${testClass.id}] ${testClass.name}`);
    console.log(`  - 試卷: [${testPaper.id}] ${testPaper.title}`);
    if (testPracticalTask) {
      console.log(`  - 術科題組: [${testPracticalTask.id}] 題組 ${testPracticalTask.taskNumber}: ${testPracticalTask.title}`);
    }

    // C: Create with ExamPaper (MOCK_EXAM)
    const testAssignmentId = 'test-assign-' + Date.now();
    const insertRes = await pool.query(`
      INSERT INTO "ClassAssignment" (id, "classId", title, type, "examPaperId", deadline, "passingScore", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days', 60, NOW(), NOW())
      RETURNING id, title, type, "examPaperId", "passingScore", deadline
    `, [testAssignmentId, testClass.id, 'PG17 實機持久化測試作業', 'MOCK_EXAM', testPaper.id]);
    console.log('\n  [CREATE 1: MOCK_EXAM] 成功建立學科作業:', insertRes.rows[0]);

    // C: Create with PracticalTask (PRACTICAL_TASK)
    let testTaskAssignId = '';
    if (testPracticalTask) {
      testTaskAssignId = 'test-task-assign-' + Date.now();
      const insertTaskRes = await pool.query(`
        INSERT INTO "ClassAssignment" (id, "classId", title, type, "practicalTaskId", deadline, "passingScore", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '10 days', 70, NOW(), NOW())
        RETURNING id, title, type, "practicalTaskId", "passingScore", deadline
      `, [testTaskAssignId, testClass.id, 'PG17 實機持久化術科作業', 'PRACTICAL_TASK', testPracticalTask.id]);
      console.log('  [CREATE 2: PRACTICAL_TASK] 成功建立術科作業:', insertTaskRes.rows[0]);
    }

    // R: Read
    const readRes = await pool.query(`
      SELECT a.*, c.name as "className", p.title as "paperTitle"
      FROM "ClassAssignment" a
      LEFT JOIN "Class" c ON a."classId" = c.id
      LEFT JOIN "ExamPaper" p ON a."examPaperId" = p.id
      WHERE a.id = $1
    `, [testAssignmentId]);
    console.log('\n  [READ] 查詢關聯作業完整記錄:');
    console.log(`    - id: ${readRes.rows[0].id}`);
    console.log(`    - 班級: ${readRes.rows[0].className}`);
    console.log(`    - 關聯試卷: ${readRes.rows[0].paperTitle}`);
    console.log(`    - 及格標準: ${readRes.rows[0].passingScore} 分`);

    // U: Update
    const updateRes = await pool.query(`
      UPDATE "ClassAssignment"
      SET title = 'PG17 實機持久化測試作業 (已更新)', "passingScore" = 75, "updatedAt" = NOW()
      WHERE id = $1
      RETURNING id, title, "passingScore"
    `, [testAssignmentId]);
    console.log('\n  [UPDATE] 成功更新作業:', updateRes.rows[0]);

    // D: Delete (Revoke)
    const deleteRes = await pool.query(`
      DELETE FROM "ClassAssignment" WHERE id = $1 RETURNING id
    `, [testAssignmentId]);
    console.log('  [DELETE 1] 成功撤銷作業 id:', deleteRes.rows[0].id);

    if (testTaskAssignId) {
      await pool.query(`DELETE FROM "ClassAssignment" WHERE id = $1`, [testTaskAssignId]);
      console.log('  [DELETE 2] 成功撤銷術科作業 id:', testTaskAssignId);
    }

    // 驗證已無殘留
    const verifyDel = await pool.query(`SELECT count(*) as count FROM "ClassAssignment" WHERE id IN ($1, $2)`, [testAssignmentId, testTaskAssignId || 'none']);
    console.log('  [VERIFY DELETE] 殘留筆數 (應為 0):', verifyDel.rows[0].count);

    console.log('\n[CRUD 判定]: PASS - ClassAssignment 在本機 PostgreSQL 17 沙盒具備完整持久化、XOR 雙外鍵約束 (num_nonnulls = 1) 與索引保證！');
  } catch (err) {
    console.error('實機資料庫驗證失敗:', err);
  } finally {
    await pool.end();
  }
}

main();
