import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GenericQuestionBankStore } from '../src/modules/generic-banks/generic-bank.service.js';
import { LocalFileQuestionBankRepository } from '../src/modules/generic-banks/generic-bank.repository.js';

describe('QuestionBankRepository Contract, Classroom Isolation & Concurrent Atomic Writes', () => {
  it('enforces default private visibility, classroom isolation, and explicit public publishing guard', () => {
    const store = new GenericQuestionBankStore(null);
    const repo = new LocalFileQuestionBankRepository(store);

    const teacher = { userId: 'teacher-1', roles: ['TEACHER'], classroomIds: ['class-a'] };
    const studentInClass = { userId: 'student-a', roles: ['STUDENT'], classroomIds: ['class-a'] };
    const studentOutside = { userId: 'student-b', roles: ['STUDENT'], classroomIds: ['class-b'] };

    // Default private bank
    const priv = repo.createBank(studentInClass, { title: '私人筆記題庫', subject: '數學' });
    expect(priv.visibility).toBe('private');
    expect(() => repo.getBankDetail(studentOutside, priv.id)).toThrow();

    // Student cannot escalate private bank to public
    expect(() => repo.updateBank(studentInClass, priv.id, { visibility: 'public' })).toThrow();

    // Classroom bank accessible to enrolled student, blocked for outsiders
    const classBank = repo.createBank(teacher, {
      title: '資安課程班級題庫',
      subject: '資訊安全',
      visibility: 'classroom',
      classroomId: 'class-a',
    });
    expect(repo.getBankDetail(studentInClass, classBank.id).bank.id).toBe(classBank.id);
    expect(() => repo.getBankDetail(studentOutside, classBank.id)).toThrow();
  });

  it('safely handles concurrent atomic disk writes without corrupting JSON state', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctk-repo-conc-'));
    const storeFile = path.join(tmpDir, 'banks.json');
    try {
      const store = new GenericQuestionBankStore(storeFile);
      const repo = new LocalFileQuestionBankRepository(store);
      const teacher = { userId: 'teacher-conc', roles: ['TEACHER'] };
      const bank = repo.createBank(teacher, { title: '並行寫入測試', subject: '程式設計' });

      await Promise.all(
        Array.from({ length: 10 }, (_, idx) =>
          Promise.resolve().then(() =>
            repo.addQuestion(teacher, bank.id, {
              content: `並行寫入測試題目 #${idx + 1}：請問原子寫入的目的？`,
              questionType: 'SINGLE_CHOICE',
              options: [
                { key: 'A', text: '防止檔案損毀' },
                { key: 'B', text: '加快網路速度' },
              ],
              correctAnswer: 'A',
            })
          )
        )
      );

      // Re-open from disk to prove 100% consistent JSON after concurrent writes
      const reopened = new GenericQuestionBankStore(storeFile);
      const detail = reopened.getBankDetail(teacher, bank.id);
      expect(detail.questions.length).toBe(10);
      expect(detail.questions[0]?.options.length).toBe(2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
