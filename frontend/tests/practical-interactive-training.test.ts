import { describe, expect, it } from 'vitest';
import { lintExamCode } from '../src/utils/codeLintRuleEngine';

describe('ZHIQ Code Lint Rule Engine (Generic HTML/CSS)', () => {
  it('validates HTML semantic rules and returns structured analysis', () => {
    const result = lintExamCode('<!DOCTYPE html><html lang="zh-Hant"><head><title>ZHIQ</title></head><body><main><h1>Hello</h1></main></body></html>');
    expect(Array.isArray(result.ruleViolations)).toBe(true);
    expect(typeof result.hasErrors).toBe('boolean');
  });
});
