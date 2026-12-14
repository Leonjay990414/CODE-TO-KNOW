import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { stdin, stdout } from 'node:process';
import { StringDecoder } from 'node:string_decoder';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface TerminalInputStream {
  isTTY?: boolean;
  isRaw?: boolean;
  setRawMode?: (mode: boolean) => unknown;
  resume?: () => unknown;
  pause?: () => unknown;
  on: (event: 'data' | 'error' | 'end', listener: (...args: any[]) => void) => unknown;
  removeListener: (event: 'data' | 'error' | 'end', listener: (...args: any[]) => void) => unknown;
}

export interface TerminalOutputStream {
  write: (chunk: string) => unknown;
}

export interface HiddenPromptDiagnostics {
  inputDriver: 'windows-native-console' | 'node-raw-tty';
  charLength: number;
  isEmpty: boolean;
  interrupted: boolean;
  endedEarly: boolean;
  ignoredControlCount: number;
  inputEventCount: number;
  receivedInputEvents: boolean;
  pasteModeSeen: boolean;
  clipboardFallbackUsed: boolean;
  clipboardFallbackFailed: boolean;
}

export interface HiddenPromptResult {
  value: string;
  diagnostics: HiddenPromptDiagnostics;
}

export interface PasswordConfirmationDiagnostics {
  inputDriver: 'windows-native-console' | 'node-raw-tty';
  sameLength: boolean;
  lengthDelta: number;
  shorterInput: 'none' | 'first' | 'second';
  firstEmpty: boolean;
  secondEmpty: boolean;
  interrupted: boolean;
  endedEarly: boolean;
  ignoredControlCount: number;
  receivedFirstInputEvents: boolean;
  receivedSecondInputEvents: boolean;
  clipboardFallbackFailed: boolean;
}

export class PasswordConfirmationError extends Error {
  readonly diagnostics: PasswordConfirmationDiagnostics;

  constructor(message: string, diagnostics: PasswordConfirmationDiagnostics) {
    super(message);
    this.name = 'PasswordConfirmationError';
    this.diagnostics = diagnostics;
  }
}

export interface WindowsNativePairResult {
  matched: boolean;
  sameLength: boolean;
  firstEmpty: boolean;
  secondEmpty: boolean;
  lengthDelta: number;
  shorterInput: 'none' | 'first' | 'second';
  interrupted: boolean;
  payloadBase64?: string;
}

export interface TerminalPrompterOptions {
  input?: TerminalInputStream;
  output?: TerminalOutputStream;
  allowNonTty?: boolean;
  readClipboard?: () => Promise<string | null>;
  useWindowsNativeConsole?: boolean;
  windowsPairReader?: (
    firstPrompt: string,
    confirmPrompt: string
  ) => Promise<WindowsNativePairResult>;
}

/**
 * Formats non-leaking diagnostics for logs and operator troubleshooting.
 * Never includes plaintext characters, asterisks, lengths, or hashes.
 */
export function formatNonLeakingConfirmationDiagnostics(
  diag: PasswordConfirmationDiagnostics
): string {
  return [
    `輸入驅動=${diag.inputDriver}`,
    `字元數相同=${diag.sameLength}`,
    `長度差異=${diag.lengthDelta}（較短輸入=${diag.shorterInput}）`,
    `第一次為空字串=${diag.firstEmpty}`,
    `第二次為空字串=${diag.secondEmpty}`,
    `是否輸入中斷=${diag.interrupted}`,
    `略過控制序列數=${diag.ignoredControlCount}`,
    `收到輸入事件=${diag.receivedFirstInputEvents && diag.receivedSecondInputEvents}`,
    `剪貼簿讀取失敗=${diag.clipboardFallbackFailed}`,
  ].join('、');
}

/**
 * Strips non-printable control characters and line breaks from pasted text.
 */
export function sanitizePastedSecretText(raw: string): string {
  const result: string[] = [];
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x20 && code !== 0x7f) {
      result.push(ch);
    }
  }
  return result.join('');
}

function resolveWindowsPowerShellBinary(): string {
  const sysRoot = process.env.SystemRoot;
  if (sysRoot) {
    const fullPath = path.join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    if (existsSync(fullPath)) {
      return fullPath;
    }
  }
  return 'powershell.exe';
}

async function readWindowsClipboardSafe(): Promise<string | null> {
  if (process.platform !== 'win32') {
    return null;
  }
  try {
    const { stdout: clipOut } = await execFileAsync(
      resolveWindowsPowerShellBinary(),
      [
        '-Sta',
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false); Get-Clipboard -Raw',
      ],
      {
        timeout: 8000,
        windowsHide: true,
        encoding: 'utf8',
      }
    );
    return typeof clipOut === 'string' ? clipOut : null;
  } catch {
    return null;
  }
}

/**
 * Reads and verifies two hidden passwords natively through Windows PowerShell's Host UI
 * (`$Host.UI.ReadLineAsSecureString()`), which preserves Ctrl+V, Shift+Insert, right-click paste,
 * Windows Terminal bracketed paste, and Backspace on real Windows consoles without rawMode toggling.
 * Plaintext passwords never cross stdout/stderr; unmatched passwords are never sent back to Node.
 */
export async function readConfirmedPasswordsViaWindowsHost(
  firstPrompt: string,
  confirmPrompt: string
): Promise<WindowsNativePairResult> {
  const resultPrefix = '__CTK_WIN_HOST_JSON__:';
  const psScript = [
    '$ErrorActionPreference = "Stop"',
    '$b1 = [IntPtr]::Zero',
    '$b2 = [IntPtr]::Zero',
    'try {',
    `  [Console]::Error.Write(${JSON.stringify(firstPrompt)})`,
    '  $s1 = $Host.UI.ReadLineAsSecureString()',
    '  [Console]::Error.WriteLine()',
    `  [Console]::Error.Write(${JSON.stringify(confirmPrompt)})`,
    '  $s2 = $Host.UI.ReadLineAsSecureString()',
    '  [Console]::Error.WriteLine()',
    '  $b1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1)',
    '  $b2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2)',
    '  $p1 = [Runtime.InteropServices.Marshal]::PtrToStringUni($b1)',
    '  $p2 = [Runtime.InteropServices.Marshal]::PtrToStringUni($b2)',
    '  $l1 = $p1.Length',
    '  $l2 = $p2.Length',
    '  $same = ($p1 -ceq $p2)',
    '  $shorter = if ($l1 -eq $l2) { "none" } elseif ($l1 -lt $l2) { "first" } else { "second" }',
    '  $b64 = if ($same -and $l1 -gt 0) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($p1)) } else { "" }',
    '  $json = (@{ matched = $same; sameLength = ($l1 -eq $l2); firstEmpty = ($l1 -eq 0); secondEmpty = ($l2 -eq 0); lengthDelta = [Math]::Abs($l1 - $l2); shorterInput = $shorter; interrupted = $false; payloadBase64 = $b64 } | ConvertTo-Json -Compress)',
    `  [Console]::Out.WriteLine(${JSON.stringify(resultPrefix)} + $json)`,
    '} finally {',
    '  if ($b1 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b1) }',
    '  if ($b2 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b2) }',
    '}',
  ].join('; ');

  return new Promise<WindowsNativePairResult>((resolve, reject) => {
    const child = spawn(
      resolveWindowsPowerShellBinary(),
      ['-NoLogo', '-NoProfile', '-Command', psScript],
      {
        stdio: ['inherit', 'pipe', 'inherit'],
      }
    );

    let out = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      out += chunk;
    });

    child.on('error', (err) => {
      reject(err);
    });

    child.on('close', (code, signal) => {
      if (signal === 'SIGINT' || code === 130 || code === -1073741510) {
        reject(
          new PasswordConfirmationError('使用者已取消輸入。', {
            inputDriver: 'windows-native-console',
            sameLength: false,
            lengthDelta: 0,
            shorterInput: 'none',
            firstEmpty: true,
            secondEmpty: true,
            interrupted: true,
            endedEarly: true,
            ignoredControlCount: 0,
            receivedFirstInputEvents: false,
            receivedSecondInputEvents: false,
            clipboardFallbackFailed: false,
          })
        );
        return;
      }

      const jsonLine = out
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.startsWith(resultPrefix));

      if (code !== 0 || !jsonLine) {
        reject(new Error(`Windows 原生安全輸入程式結束異常 (code=${code ?? 'null'}).`));
        return;
      }

      try {
        const parsed = JSON.parse(jsonLine.slice(resultPrefix.length)) as WindowsNativePairResult;
        resolve(parsed);
      } catch {
        reject(new Error('Windows 原生安全輸入回傳格式無法解析。'));
      }
    });
  });
}

/**
 * Stateful terminal prompter compatible with Windows PowerShell, Windows Terminal (VT),
 * and POSIX shells without mixing readline.createInterface and rawMode on the same stdin handle.
 */
export class TerminalPrompter {
  private readonly input: TerminalInputStream;
  private readonly output: TerminalOutputStream;
  private readonly allowNonTty: boolean;
  private readonly readClipboard: () => Promise<string | null>;
  private readonly useWindowsNativeConsole: boolean;
  private readonly windowsPairReader?: (
    firstPrompt: string,
    confirmPrompt: string
  ) => Promise<WindowsNativePairResult>;
  private readonly decoder = new StringDecoder('utf8');
  private pendingText = '';
  private ignoreLeadingLf = false;

  constructor(options: TerminalPrompterOptions = {}) {
    this.input = options.input ?? stdin;
    this.output = options.output ?? stdout;
    this.allowNonTty = Boolean(options.allowNonTty);
    this.readClipboard = options.readClipboard ?? readWindowsClipboardSafe;
    this.windowsPairReader = options.windowsPairReader;

    const usingDefaultStdStreams = options.input === undefined && options.output === undefined;
    this.useWindowsNativeConsole =
      options.useWindowsNativeConsole ??
      (Boolean(this.windowsPairReader) ||
        (process.platform === 'win32' && usingDefaultStdStreams && Boolean(this.input.isTTY)));
  }

  private assertInteractiveTty(): void {
    if (!this.input.isTTY && !this.allowNonTty) {
      throw new Error(
        'Interactive TTY terminal is required for hidden password entry. Please run this command directly in your local or Render terminal.'
      );
    }
  }

  private decodeChunk(chunk: Buffer | string): string {
    if (typeof chunk === 'string') {
      return chunk;
    }
    return this.decoder.write(chunk);
  }

  get shouldUseWindowsNativePairReader(): boolean {
    return this.useWindowsNativeConsole;
  }

  async readConfirmedPairViaWindowsConsole(
    firstPrompt: string,
    confirmPrompt: string
  ): Promise<WindowsNativePairResult> {
    this.assertInteractiveTty();
    this.pendingText = '';
    this.ignoreLeadingLf = false;
    const reader = this.windowsPairReader ?? readConfirmedPasswordsViaWindowsHost;
    return reader(firstPrompt, confirmPrompt);
  }

  async promptVisible(question: string): Promise<string> {
    this.assertInteractiveTty();

    const wasRaw = Boolean(this.input.isRaw);
    this.input.setRawMode?.(false);
    this.output.write(question);
    this.input.resume?.();

    return new Promise<string>((resolve, reject) => {
      let line = '';
      let settled = false;

      const finish = (err?: Error, value?: string) => {
        if (settled) return;
        settled = true;
        this.input.removeListener('data', onData);
        this.input.removeListener('end', onEnd);
        this.input.removeListener('error', onError);
        this.input.setRawMode?.(wasRaw);
        this.input.pause?.();
        if (err) reject(err);
        else resolve((value ?? '').trim());
      };

      const processText = (rawText: string) => {
        let text = this.pendingText + rawText;
        this.pendingText = '';

        while (text.length > 0) {
          const ch = text[0];
          text = text.slice(1);

          if (ch === '\u0003') {
            this.output.write('\n');
            finish(new Error('使用者已取消輸入。'));
            return;
          }

          if (this.ignoreLeadingLf) {
            this.ignoreLeadingLf = false;
            if (ch === '\n') {
              continue;
            }
          }

          if (ch === '\r') {
            if (text.startsWith('\n')) {
              text = text.slice(1);
            } else {
              this.ignoreLeadingLf = true;
            }
            this.pendingText = text;
            finish(undefined, line);
            return;
          }

          if (ch === '\n') {
            this.pendingText = text;
            finish(undefined, line);
            return;
          }

          line += ch;
        }
      };

      const onData = (chunk: Buffer | string) => {
        processText(this.decodeChunk(chunk));
      };

      const onEnd = () => {
        if (line.length > 0) {
          finish(undefined, line);
        } else {
          finish(new Error('輸入串流已結束。'));
        }
      };

      const onError = (err: Error) => {
        finish(err);
      };

      this.input.on('data', onData);
      this.input.on('end', onEnd);
      this.input.on('error', onError);

      if (this.pendingText.length > 0) {
        processText('');
      }
    });
  }

  /**
   * Reads a hidden secret along with non-leaking input diagnostics.
   */
  async promptHiddenWithDiagnostics(question: string): Promise<HiddenPromptResult> {
    this.assertInteractiveTty();

    const wasRaw = Boolean(this.input.isRaw);
    this.input.setRawMode?.(true);
    this.output.write(question);
    this.input.resume?.();

    return new Promise<HiddenPromptResult>((resolve, reject) => {
      const chars: string[] = [];
      let inBracketedPaste = false;
      let escBuffer = '';
      let oscActive = false;
      let pendingPasteQueue: Promise<void> = Promise.resolve();
      let settled = false;
      let ignoredControlCount = 0;
      let inputEventCount = 0;
      let pasteModeSeen = false;
      let clipboardFallbackUsed = false;
      let clipboardFallbackFailed = false;

      const buildDiagnostics = (
        interrupted: boolean,
        endedEarly: boolean
      ): HiddenPromptDiagnostics => ({
        inputDriver: 'node-raw-tty',
        charLength: chars.length,
        isEmpty: chars.length === 0,
        interrupted,
        endedEarly,
        ignoredControlCount,
        inputEventCount,
        receivedInputEvents: inputEventCount > 0,
        pasteModeSeen,
        clipboardFallbackUsed,
        clipboardFallbackFailed,
      });

      const cleanup = () => {
        this.input.removeListener('data', onData);
        this.input.removeListener('end', onEnd);
        this.input.removeListener('error', onError);
        try {
          this.input.setRawMode?.(wasRaw);
        } finally {
          this.input.pause?.();
        }
      };

      const finish = (err?: Error, value?: string) => {
        if (settled) return;
        settled = true;
        cleanup();
        this.output.write('\n');
        if (err) {
          reject(err);
        } else {
          resolve({
            value: value ?? '',
            diagnostics: buildDiagnostics(false, false),
          });
        }
      };

      const appendSanitized = (text: string) => {
        for (const ch of sanitizePastedSecretText(text)) {
          chars.push(ch);
        }
      };

      const processText = (rawText: string) => {
        let buffer = escBuffer + this.pendingText + rawText;
        escBuffer = '';
        this.pendingText = '';

        let i = 0;
        while (i < buffer.length) {
          const ch = buffer[i];

          if (oscActive) {
            if (ch === '\u0007') {
              oscActive = false;
              ignoredControlCount += 1;
              i += 1;
              continue;
            }
            if (ch === '\u001b') {
              if (i + 1 >= buffer.length) {
                escBuffer = buffer.slice(i);
                return;
              }
              if (buffer[i + 1] === '\\') {
                oscActive = false;
                ignoredControlCount += 1;
                i += 2;
                continue;
              }
            }
            i += 1;
            continue;
          }

          if (ch === '\u001b') {
            if (i + 1 >= buffer.length) {
              escBuffer = buffer.slice(i);
              return;
            }
            const next = buffer[i + 1];

            if (next === '[') {
              let j = i + 2;
              while (j < buffer.length) {
                const code = buffer.charCodeAt(j);
                if (code >= 0x40 && code <= 0x7e) {
                  const seq = buffer.slice(i, j + 1);
                  if (seq === '\u001b[200~') {
                    inBracketedPaste = true;
                    pasteModeSeen = true;
                  } else if (seq === '\u001b[201~') {
                    inBracketedPaste = false;
                  }
                  ignoredControlCount += 1;
                  i = j + 1;
                  break;
                }
                if (code < 0x20 || code > 0x3f) {
                  ignoredControlCount += 1;
                  i += 1;
                  break;
                }
                j += 1;
              }
              if (j >= buffer.length) {
                escBuffer = buffer.slice(i);
                return;
              }
              continue;
            }

            if (next === 'O') {
              if (i + 2 >= buffer.length) {
                escBuffer = buffer.slice(i);
                return;
              }
              ignoredControlCount += 1;
              i += 3;
              continue;
            }

            if (next === ']') {
              oscActive = true;
              i += 2;
              continue;
            }

            ignoredControlCount += 1;
            i += 2;
            continue;
          }

          if (ch === '\u0003') {
            const diag = buildDiagnostics(true, false);
            finish(
              new PasswordConfirmationError('使用者已取消輸入。', {
                inputDriver: diag.inputDriver,
                sameLength: false,
                lengthDelta: 0,
                shorterInput: 'none',
                firstEmpty: diag.isEmpty,
                secondEmpty: true,
                interrupted: true,
                endedEarly: false,
                ignoredControlCount: diag.ignoredControlCount,
                receivedFirstInputEvents: diag.receivedInputEvents,
                receivedSecondInputEvents: false,
                clipboardFallbackFailed: diag.clipboardFallbackFailed,
              })
            );
            return;
          }

          if (!inBracketedPaste && this.ignoreLeadingLf) {
            this.ignoreLeadingLf = false;
            if (ch === '\n') {
              i += 1;
              continue;
            }
          }

          if (ch === '\r' || ch === '\n') {
            if (inBracketedPaste) {
              ignoredControlCount += 1;
              i += 1;
              continue;
            }
            if (ch === '\r') {
              if (i + 1 < buffer.length && buffer[i + 1] === '\n') {
                i += 2;
              } else {
                this.ignoreLeadingLf = true;
                i += 1;
              }
            } else {
              i += 1;
            }
            this.pendingText = buffer.slice(i);
            const submitted = pendingPasteQueue.then(() => chars.join(''));
            void submitted.then(
              (finalValue) => finish(undefined, finalValue),
              (err) => finish(err instanceof Error ? err : new Error(String(err)))
            );
            return;
          }

          if (ch === '\u007f' || ch === '\b') {
            chars.pop();
            i += 1;
            continue;
          }

          if (ch === '\u0015') {
            chars.length = 0;
            ignoredControlCount += 1;
            i += 1;
            continue;
          }

          if (ch === '\u0016' && !inBracketedPaste) {
            clipboardFallbackUsed = true;
            pendingPasteQueue = pendingPasteQueue.then(async () => {
              const pasted = await this.readClipboard();
              if (pasted) {
                appendSanitized(pasted);
              } else {
                clipboardFallbackFailed = true;
              }
            });
            i += 1;
            continue;
          }

          const codePoint = buffer.codePointAt(i);
          if (codePoint === undefined) {
            break;
          }
          const fullChar = String.fromCodePoint(codePoint);
          i += fullChar.length;

          if (codePoint >= 0x20 && codePoint !== 0x7f) {
            chars.push(fullChar);
          } else {
            ignoredControlCount += 1;
          }
        }
      };

      const onData = (chunk: Buffer | string) => {
        if (settled) return;
        inputEventCount += 1;
        processText(this.decodeChunk(chunk));
      };

      const onEnd = () => {
        if (settled) return;
        void pendingPasteQueue.then(() => {
          const diag = buildDiagnostics(false, true);
          finish(
            new PasswordConfirmationError('輸入串流已提前結束，未收到密碼確認。', {
              inputDriver: diag.inputDriver,
              sameLength: false,
              lengthDelta: 0,
              shorterInput: 'none',
              firstEmpty: diag.isEmpty,
              secondEmpty: true,
              interrupted: false,
              endedEarly: true,
              ignoredControlCount: diag.ignoredControlCount,
              receivedFirstInputEvents: diag.receivedInputEvents,
              receivedSecondInputEvents: false,
              clipboardFallbackFailed: diag.clipboardFallbackFailed,
            })
          );
        });
      };

      const onError = (err: Error) => {
        finish(err);
      };

      this.input.on('data', onData);
      this.input.on('end', onEnd);
      this.input.on('error', onError);

      if (this.pendingText.length > 0) {
        processText('');
      }
    });
  }

  async promptHidden(question: string): Promise<string> {
    const result = await this.promptHiddenWithDiagnostics(question);
    return result.value;
  }
}

export async function promptConfirmedHiddenPassword(
  prompter: Pick<TerminalPrompter, 'promptHidden'> &
    Partial<
      Pick<
        TerminalPrompter,
        'promptHiddenWithDiagnostics' | 'shouldUseWindowsNativePairReader' | 'readConfirmedPairViaWindowsConsole'
      >
    >,
  firstPrompt = '請輸入管理員密碼 (至少 12 碼，須含大小寫英文與數字；輸入過程已隱藏，支援鍵盤輸入與貼上): ',
  confirmPrompt = '請再次輸入密碼確認: '
): Promise<string> {
  if (
    prompter.shouldUseWindowsNativePairReader &&
    prompter.readConfirmedPairViaWindowsConsole
  ) {
    let winResult: WindowsNativePairResult | null = null;
    try {
      winResult = await prompter.readConfirmedPairViaWindowsConsole(
        firstPrompt,
        confirmPrompt
      );
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }

    if (winResult) {
      const diagnostics: PasswordConfirmationDiagnostics = {
        inputDriver: 'windows-native-console',
        sameLength: winResult.sameLength,
        lengthDelta: winResult.lengthDelta,
        shorterInput: winResult.shorterInput,
        firstEmpty: winResult.firstEmpty,
        secondEmpty: winResult.secondEmpty,
        interrupted: winResult.interrupted,
        endedEarly: winResult.interrupted,
        ignoredControlCount: 0,
        receivedFirstInputEvents: !winResult.firstEmpty,
        receivedSecondInputEvents: !winResult.secondEmpty,
        clipboardFallbackFailed: false,
      };

      if (winResult.firstEmpty) {
        throw new PasswordConfirmationError(
          `第一次密碼輸入為空字串（${formatNonLeakingConfirmationDiagnostics(diagnostics)}）。`,
          diagnostics
        );
      }
      if (winResult.secondEmpty) {
        throw new PasswordConfirmationError(
          `兩次輸入的密碼不一致（第二次確認輸入收到空字串；${formatNonLeakingConfirmationDiagnostics(diagnostics)}）。`,
          diagnostics
        );
      }
      if (!winResult.matched || !winResult.payloadBase64) {
        throw new PasswordConfirmationError(
          `兩次輸入的密碼不一致（${formatNonLeakingConfirmationDiagnostics(diagnostics)}）。`,
          diagnostics
        );
      }
      return Buffer.from(winResult.payloadBase64, 'base64').toString('utf8');
    }
  }

  const readHidden = async (promptText: string): Promise<HiddenPromptResult> => {
    if (prompter.promptHiddenWithDiagnostics) {
      return prompter.promptHiddenWithDiagnostics(promptText);
    }
    const val = await prompter.promptHidden(promptText);
    return {
      value: val,
      diagnostics: {
        inputDriver: 'node-raw-tty',
        charLength: Array.from(val).length,
        isEmpty: val.length === 0,
        interrupted: false,
        endedEarly: false,
        ignoredControlCount: 0,
        inputEventCount: 1,
        receivedInputEvents: true,
        pasteModeSeen: false,
        clipboardFallbackUsed: false,
        clipboardFallbackFailed: false,
      },
    };
  };

  const first = await readHidden(firstPrompt);
  if (first.diagnostics.isEmpty) {
    const diag: PasswordConfirmationDiagnostics = {
      inputDriver: 'node-raw-tty',
      sameLength: false,
      lengthDelta: 0,
      shorterInput: 'first',
      firstEmpty: true,
      secondEmpty: true,
      interrupted: first.diagnostics.interrupted,
      endedEarly: first.diagnostics.endedEarly,
      ignoredControlCount: first.diagnostics.ignoredControlCount,
      receivedFirstInputEvents: first.diagnostics.receivedInputEvents,
      receivedSecondInputEvents: false,
      clipboardFallbackFailed: first.diagnostics.clipboardFallbackFailed,
    };
    throw new PasswordConfirmationError(
      `密碼不得為空（${formatNonLeakingConfirmationDiagnostics(diag)}）。`,
      diag
    );
  }

  const second = await readHidden(confirmPrompt);
  const len1 = first.diagnostics.charLength;
  const len2 = second.diagnostics.charLength;
  const diag: PasswordConfirmationDiagnostics = {
    inputDriver: 'node-raw-tty',
    sameLength: len1 === len2,
    lengthDelta: Math.abs(len1 - len2),
    shorterInput: len1 === len2 ? 'none' : len1 < len2 ? 'first' : 'second',
    firstEmpty: first.diagnostics.isEmpty,
    secondEmpty: second.diagnostics.isEmpty,
    interrupted: first.diagnostics.interrupted || second.diagnostics.interrupted,
    endedEarly: first.diagnostics.endedEarly || second.diagnostics.endedEarly,
    ignoredControlCount:
      first.diagnostics.ignoredControlCount + second.diagnostics.ignoredControlCount,
    receivedFirstInputEvents: first.diagnostics.receivedInputEvents,
    receivedSecondInputEvents: second.diagnostics.receivedInputEvents,
    clipboardFallbackFailed:
      first.diagnostics.clipboardFallbackFailed || second.diagnostics.clipboardFallbackFailed,
  };

  if (second.diagnostics.isEmpty) {
    throw new PasswordConfirmationError(
      `兩次輸入的密碼不一致（第二次確認輸入收到空字串；${formatNonLeakingConfirmationDiagnostics(diag)}）。`,
      diag
    );
  }

  if (first.value !== second.value) {
    throw new PasswordConfirmationError(
      `兩次輸入的密碼不一致（${formatNonLeakingConfirmationDiagnostics(diag)}）。`,
      diag
    );
  }

  return first.value;
}
