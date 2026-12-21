import { describe, expect, it } from 'vitest';
import {
  parseHtmlToSimpleDoc,
  validateSafeRegexPattern,
} from '../src/utils/staticEvaluationEngine';

describe('ZHIQ Static Evaluation Engine (Generic)', () => {
  it('parses HTML into SimpleDocument and validates ReDoS-safe regex patterns', () => {
    const doc = parseHtmlToSimpleDoc('<main><h1>Hello ZHIQ</h1></main>');
    expect(doc.querySelector('h1')?.textContent).toBe('Hello ZHIQ');
    expect(validateSafeRegexPattern('^Hello\\s+ZHIQ$').isSafe).toBe(true);
  });
});
