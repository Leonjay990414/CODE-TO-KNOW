import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import {
  formatNonLeakingConfirmationDiagnostics,
  PasswordConfirmationError,
  promptConfirmedHiddenPassword,
  sanitizePastedSecretText,
  TerminalPrompter,
  type TerminalInputStream,
} from '../scripts/lib/terminal-prompt.js';

class MockTerminalInput extends EventEmitter implements TerminalInputStream {
  isTTY = true;
  isRaw = false;
  rawModeHistory: boolean[] = [];
  resumed = false;
  paused = false;

  setRawMode(mode: boolean): void {
    this.isRaw = mode;
    this.rawModeHistory.push(mode);
  }

  resume(): void {
    this.resumed = true;
    this.paused = false;
  }

  pause(): void {
    this.paused = true;
  }

  pushChunks(chunks: Array<string | Buffer>, delayMs = 0): void {
    chunks.forEach((chunk, index) => {
      setTimeout(() => {
        this.emit('data', typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
      }, delayMs * (index + 1));
    });
  }
}

class MockTerminalOutput {
  chunks: string[] = [];

  write(chunk: string): void {
    this.chunks.push(chunk);
  }

  get fullText(): string {
    return this.chunks.join('');
  }
}

describe('CTK CLI TerminalPrompter Windows PowerShell & Windows Terminal Compatibility', () => {
  it('isolates consecutive password prompts across CRLF chunk boundaries without echoing secrets', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const prompter = new TerminalPrompter({ input, output });
    const secret = 'WinPsTestPass#2026';

    const emailPromise = prompter.promptVisible('Email: ');
    input.pushChunks(['test.admin@codetoknow.edu\r', '\n'], 5);
    expect(await emailPromise).toBe('test.admin@codetoknow.edu');
    expect(input.isRaw).toBe(false);

    const confirmPromise = promptConfirmedHiddenPassword(prompter, 'Pass1: ', 'Pass2: ');
    setTimeout(() => input.emit('data', Buffer.from(`${secret.slice(0, 6)}`)), 5);
    setTimeout(() => input.emit('data', Buffer.from(`${secret.slice(6)}\r`)), 15);
    // Delayed trailing \n from Windows CRLF followed by second password typed normally
    setTimeout(() => input.emit('data', Buffer.from('\n')), 25);
    setTimeout(() => input.emit('data', Buffer.from(`${secret}\r\n`)), 35);

    const confirmed = await confirmPromise;
    expect(confirmed).toBe(secret);
    expect(input.isRaw).toBe(false);
    expect(output.fullText).not.toContain(secret);
    expect(output.fullText).not.toContain('*');

    const finalConfirmPromise = prompter.promptVisible('Confirm YES: ');
    input.pushChunks(['YES\r\n'], 5);
    expect(await finalConfirmPromise).toBe('YES');
  });

  it('parses Windows Terminal bracketed paste split across chunks and records ignored control sequence count', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const prompter = new TerminalPrompter({ input, output });
    const secret = 'BracketedPaste!99';

    const confirmPromise = promptConfirmedHiddenPassword(prompter, 'P1: ', 'P2: ');

    setTimeout(() => {
      input.emit(
        'data',
        Buffer.from(`\u001b[A\u001b[D${secret}X\u007f\u001b[3~\r`)
      );
    }, 5);

    setTimeout(() => input.emit('data', Buffer.from('\n\u001b[20')), 20);
    setTimeout(() => input.emit('data', Buffer.from(`0~${secret.slice(0, 8)}`)), 30);
    setTimeout(() => input.emit('data', Buffer.from(`${secret.slice(8)}\r\n\u001b[201~`)), 40);
    setTimeout(() => input.emit('data', Buffer.from('\r\n')), 50);

    expect(await confirmPromise).toBe(secret);
    expect(output.fullText).not.toContain(secret);
  });

  it('supports Windows conhost Ctrl+V (0x16) clipboard fallback and handles immediate Enter cleanly', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const secret = 'ConhostClipPass123';
    const readClipboard = vi.fn(async () => `${secret}\r\n`);
    const prompter = new TerminalPrompter({ input, output, readClipboard });

    const confirmPromise = promptConfirmedHiddenPassword(prompter, 'P1: ', 'P2: ');

    setTimeout(() => {
      input.emit('data', Buffer.from('\u0016\r'));
    }, 5);
    setTimeout(() => {
      input.emit('data', Buffer.from(`\n${secret}\r\n`));
    }, 30);

    expect(await confirmPromise).toBe(secret);
    expect(readClipboard).toHaveBeenCalledTimes(1);
    expect(output.fullText).not.toContain(secret);
  });

  it('produces non-leaking diagnostics on empty second input and mismatched passwords', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const prompter = new TerminalPrompter({ input, output });
    const p1 = 'FirstPass1234';
    const p2 = 'SecondPass12345';

    const mismatchPromise = promptConfirmedHiddenPassword(prompter, 'P1: ', 'P2: ');
    setTimeout(() => input.emit('data', Buffer.from(`${p1}\r\n`)), 5);
    setTimeout(() => input.emit('data', Buffer.from(`${p2}\r\n`)), 20);

    let caughtError: unknown;
    try {
      await mismatchPromise;
    } catch (err) {
      caughtError = err;
    }
    expect(caughtError).toBeInstanceOf(PasswordConfirmationError);
    const err = caughtError as PasswordConfirmationError;
    expect(err.message).toContain('兩次輸入的密碼不一致');
    expect(err.message).not.toContain(p1);
    expect(err.message).not.toContain(p2);
    expect(err.diagnostics).toMatchObject({
      inputDriver: 'node-raw-tty',
      sameLength: false,
      lengthDelta: 2,
      shorterInput: 'first',
      firstEmpty: false,
      secondEmpty: false,
      interrupted: false,
      receivedFirstInputEvents: true,
      receivedSecondInputEvents: true,
    });
    expect(output.fullText).not.toContain(p1);
    expect(output.fullText).not.toContain(p2);

    // Empty second confirmation input must be flagged explicitly without leaking secrets
    const emptySecondPromise = promptConfirmedHiddenPassword(prompter, 'P1: ', 'P2: ');
    setTimeout(() => input.emit('data', Buffer.from(`${p1}\r\n`)), 5);
    setTimeout(() => input.emit('data', Buffer.from('\r\n')), 20);
    await expect(emptySecondPromise).rejects.toMatchObject({
      diagnostics: {
        secondEmpty: true,
        firstEmpty: false,
        sameLength: false,
      },
    });
  });

  it('dispatches Windows native Host reader cleanly when enabled and handles non-leaking mismatch diagnostics', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const secret = 'NativeWinHostPass2026';

    const matchingPrompter = new TerminalPrompter({
      input,
      output,
      windowsPairReader: async () => ({
        matched: true,
        sameLength: true,
        firstEmpty: false,
        secondEmpty: false,
        lengthDelta: 0,
        shorterInput: 'none',
        interrupted: false,
        payloadBase64: Buffer.from(secret, 'utf8').toString('base64'),
      }),
    });

    expect(matchingPrompter.shouldUseWindowsNativePairReader).toBe(true);
    expect(await promptConfirmedHiddenPassword(matchingPrompter)).toBe(secret);

    const mismatchPrompter = new TerminalPrompter({
      input,
      output,
      windowsPairReader: async () => ({
        matched: false,
        sameLength: false,
        firstEmpty: false,
        secondEmpty: true,
        lengthDelta: 14,
        shorterInput: 'second',
        interrupted: false,
      }),
    });

    await expect(promptConfirmedHiddenPassword(mismatchPrompter)).rejects.toMatchObject({
      diagnostics: {
        inputDriver: 'windows-native-console',
        sameLength: false,
        secondEmpty: true,
        interrupted: false,
      },
    });
  });

  it('restores original rawMode state when user aborts with Ctrl+C and supports UTF-8 backspace & Ctrl+U', async () => {
    const input = new MockTerminalInput();
    const output = new MockTerminalOutput();
    const prompter = new TerminalPrompter({ input, output });

    const abortPromise = prompter.promptHidden('Pass: ');
    setTimeout(() => input.emit('data', Buffer.from('abc\u0003')), 5);
    await expect(abortPromise).rejects.toMatchObject({
      message: '使用者已取消輸入。',
      diagnostics: { interrupted: true },
    });
    expect(input.isRaw).toBe(false);
    expect(input.paused).toBe(true);

    const editPromise = prompter.promptHiddenWithDiagnostics('Pass2: ');
    setTimeout(() => input.emit('data', Buffer.from('wrong\u0015GoodPass12')), 5);
    setTimeout(() => input.emit('data', Buffer.from(Buffer.from('🔐', 'utf8').subarray(0, 2))), 15);
    setTimeout(() => input.emit('data', Buffer.from(Buffer.from('🔐', 'utf8').subarray(2))), 25);
    setTimeout(() => input.emit('data', Buffer.from('\b3\r\n')), 35);
    const result = await editPromise;
    expect(result.value).toBe('GoodPass123');
    expect(result.diagnostics.receivedInputEvents).toBe(true);
    expect(result.diagnostics.ignoredControlCount).toBeGreaterThanOrEqual(1);
    expect(sanitizePastedSecretText('a\r\nb\x07c\x7f')).toBe('abc');

    const formatted = formatNonLeakingConfirmationDiagnostics({
      inputDriver: 'node-raw-tty',
      sameLength: false,
      lengthDelta: 1,
      shorterInput: 'second',
      firstEmpty: false,
      secondEmpty: false,
      interrupted: false,
      endedEarly: false,
      ignoredControlCount: 2,
      receivedFirstInputEvents: true,
      receivedSecondInputEvents: true,
      clipboardFallbackFailed: false,
    });
    expect(formatted).toContain('字元數相同=false');
    expect(formatted).toContain('略過控制序列數=2');
  });

  it('refuses non-TTY stdin unless allowNonTty is explicitly enabled', async () => {
    const input = new MockTerminalInput();
    input.isTTY = false;
    const output = new MockTerminalOutput();
    const prompter = new TerminalPrompter({ input, output });

    await expect(prompter.promptHidden('Pass: ')).rejects.toThrow(/Interactive TTY terminal/);
  });
});
