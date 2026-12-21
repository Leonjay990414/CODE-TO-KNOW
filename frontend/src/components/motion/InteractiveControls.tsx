import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  ClipboardCheck,
  Code2,
  Compass,
  FileText,
  Gamepad2,
  LineChart,
  Search,
  ShieldAlert,
  School,
  User as UserIcon,
  X,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../utils/motion';

/* ============================================================================
 * 1. AnimatedCheckbox — SVG 筆畫打勾核取方塊
 * ============================================================================ */
export interface AnimatedCheckboxProps {
  id: string;
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

export const AnimatedCheckbox: React.FC<AnimatedCheckboxProps> = ({
  id,
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}) => {
  return (
    <span className={`ctk-checkbox-wrap ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input
        id={id}
        type="checkbox"
        className="ctk-checkbox-input"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="ctk-checkbox-box" aria-hidden="true">
        <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
          <path
            d="M4.5 10.5L8.3 14.3L15.8 6.2"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ctk-checkbox-path"
          />
        </svg>
      </span>
    </span>
  );
};

/* ============================================================================
 * 2. ToggleSwitch — 彈性果凍開關控制元件 (role="switch" + aria-checked)
 * ============================================================================ */
export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label: string;
  id?: string;
  disabled?: boolean;
  testId?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  id,
  disabled = false,
  testId,
}) => {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        data-testid={testId}
        disabled={disabled}
        className={`ctk-switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="ctk-switch-thumb" aria-hidden="true" />
      </button>
      <span
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        style={{
          fontSize: '13px',
          fontWeight: checked ? 700 : 500,
          color: checked ? '#26343D' : '#526B7B',
          cursor: disabled ? 'not-allowed' : 'pointer',
          userSelect: 'none',
        }}
      >
        {label}
      </span>
    </div>
  );
};

/* ============================================================================
 * 3. HoldToConfirmButton — 長按 1.2 秒防誤觸安全確認按鈕
 * ============================================================================ */
export interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  completedLabel?: string;
  holdDurationMs?: number;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

export const HoldToConfirmButton: React.FC<HoldToConfirmButtonProps> = ({
  label,
  holdingLabel = '長按確認中...',
  completedLabel = '已確認 ✓',
  holdDurationMs = 1200,
  onConfirm,
  disabled = false,
  className = 'btn btn-outline btn-sm',
  testId,
}) => {
  const prefersReduced = usePrefersReducedMotion();
  const [holding, setHolding] = useState(false);
  const [completed, setCompleted] = useState(false);
  const timerRef = useRef<number | null>(null);
  const resetRef = useRef<number | null>(null);

  const clearHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  useEffect(() => {
    return () => {
      clearHold();
      if (resetRef.current !== null) window.clearTimeout(resetRef.current);
    };
  }, []);

  const triggerConfirm = () => {
    clearHold();
    setCompleted(true);
    onConfirm();
    resetRef.current = window.setTimeout(() => {
      setCompleted(false);
    }, 1600);
  };

  const startHold = () => {
    if (disabled || holding || completed) return;
    if (prefersReduced) {
      triggerConfirm();
      return;
    }
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      triggerConfirm();
    }, holdDurationMs);
  };

  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      className={`${className} ctk-hold-btn ${holding ? 'is-holding' : ''} ${completed ? 'is-completed' : ''}`}
      style={{ ['--hold-ms' as string]: `${holdDurationMs}ms` }}
      aria-label={`${label}（按住 ${Math.round(holdDurationMs / 100) / 10} 秒確認）`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        startHold();
      }}
      onPointerUp={clearHold}
      onPointerLeave={clearHold}
      onPointerCancel={clearHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          clearHold();
        }
      }}
      onBlur={clearHold}
    >
      <span className="ctk-hold-btn-fill" aria-hidden="true" />
      <span className="ctk-hold-btn-text">
        {completed ? completedLabel : holding ? holdingLabel : label}
      </span>
    </button>
  );
};

/* ============================================================================
 * 4. SuccessCheckmark — SVG 圓環＋勾勾成功確認標誌
 * ============================================================================ */
export const SuccessCheckmark: React.FC<{ size?: number; label?: string }> = ({
  size = 24,
  label = '驗證通過',
}) => {
  return (
    <span className="ctk-success-mark" aria-label={label} role="img" style={{ width: size, height: size }}>
      <svg viewBox="0 0 28 28" width={size} height={size} fill="none">
        <circle
          cx="14"
          cy="14"
          r="11.5"
          stroke="#5A7D6C"
          strokeWidth="2.2"
          fill="rgba(90, 125, 108, 0.12)"
          className="ctk-success-circle"
        />
        <path
          d="M8.5 14.5L12.3 18.2L19.5 10.2"
          stroke="#3D6B58"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ctk-success-check"
        />
      </svg>
    </span>
  );
};

/* ============================================================================
 * 5. Global Ripple Delegate — 輕量全域按鈕點擊漣漪回饋
 * ============================================================================ */
export function installGlobalRipple(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const targetEl = e.target as HTMLElement | null;
    const btn = targetEl?.closest?.('.btn-primary, .btn-gold, .ctk-ripple-btn') as HTMLElement | null;
    if (!btn || (btn as HTMLButtonElement).disabled) return;

    const rect = btn.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const maxDistX = Math.max(x, rect.width - x);
    const maxDistY = Math.max(y, rect.height - y);
    const diameter = Math.ceil(Math.hypot(maxDistX, maxDistY) * 2);

    const wave = document.createElement('span');
    wave.className = 'ctk-ripple-wave';
    wave.setAttribute('aria-hidden', 'true');
    wave.style.width = `${diameter}px`;
    wave.style.height = `${diameter}px`;
    wave.style.left = `${x - diameter / 2}px`;
    wave.style.top = `${y - diameter / 2}px`;

    btn.appendChild(wave);
    const cleanup = () => wave.remove();
    wave.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, 780);
  };

  document.addEventListener('pointerdown', handlePointerDown);
  return () => {
    document.removeEventListener('pointerdown', handlePointerDown);
  };
}

/* ============================================================================
 * 6. CommandPalette — 全站快速指令與學習模組跳轉面板 (⌘K / Ctrl+K)
 * ============================================================================ */
interface PaletteEntry {
  id: string;
  label: string;
  subtitle: string;
  category: string;
  hash: string;
  keywords: string;
  icon: React.ReactNode;
  roles?: string[];
}

const BASE_PALETTE_ENTRIES: PaletteEntry[] = [
  {
    id: 'home',
    label: '平台首頁與即時實況',
    subtitle: '查看平台介紹、即時數據與學習模組索引',
    category: '導覽',
    hash: '#hero',
    keywords: 'home 首頁 index 統計 概覽',
    icon: <Compass size={16} color="#526B7B" />,
  },
  {
    id: 'guide',
    label: '使用指南（10 大章節）',
    subtitle: '新手起步、教材規範、術科預覽與帳號說明',
    category: '導覽',
    hash: '#user-guide',
    keywords: 'guide 使用指南 教學 說明 faq',
    icon: <BookOpen size={16} color="#526B7B" />,
  },
  {
    id: 'question-bank',
    label: '題庫中心（瀏覽匯入題庫與檔案）',
    subtitle: '檢視已匯入的個人題庫、來源檔案、題目、答案與解析',
    category: '題庫管理',
    hash: '#question-bank',
    keywords: 'question bank 題庫 檔案 解析',
    icon: <BookOpen size={16} color="#5A7D6C" />,
  },
  {
    id: 'theory',
    label: '練習中心（自主刷題與即時解析）',
    subtitle: '選擇題庫、隨機練習、小測驗與錯題收藏',
    category: '學習訓練',
    hash: '#theory',
    keywords: 'theory 練習 題庫 單選 複選 解析',
    icon: <BookOpen size={16} color="#5A7D6C" />,
  },
  {
    id: 'mock-exam',
    label: '模擬考（自訂題數、配分與計時）',
    subtitle: '自由設定題數、每題配分與是否啟用限時，考後弱點分析',
    category: '評量',
    hash: '#mock-exam',
    keywords: 'mock exam 模擬考 測驗 成績 考試',
    icon: <ClipboardCheck size={16} color="#7C663D" />,
  },
  {
    id: 'import-system',
    label: '教材匯入與 AI 建題中心',
    subtitle: '拖曳上傳 PDF、Word、Excel、PowerPoint、CSV、TXT 自動建題',
    category: '教材',
    hash: '#import-system',
    keywords: 'import pdf word excel pptx 匯入 教材',
    icon: <FileText size={16} color="#526B7B" />,
  },
  {
    id: 'ai-chat',
    label: 'AI 聊天中心（多模型自由對話）',
    subtitle: '支援自由對話、知識庫問答、串流回覆與附件分析',
    category: 'AI 輔導',
    hash: '#ai-chat',
    keywords: 'ai chat 聊天 ollama gemini 串流',
    icon: <Bot size={16} color="#7C663D" />,
  },
  {
    id: 'sandbox',
    label: 'HTML / CSS / JS 程式沙盒',
    subtitle: '支援 index.html 與完整多檔相對路徑網頁即時預覽',
    category: '實戰工具',
    hash: '#code-editor',
    keywords: 'sandbox editor 程式沙盒 html css js 預覽',
    icon: <Code2 size={16} color="#526B7B" />,
  },
  {
    id: 'ai-coach',
    label: 'AI 學習助教',
    subtitle: '依據您匯入的教材與題庫提供步驟引導與解惑',
    category: 'AI 輔導',
    hash: '#ai-coach',
    keywords: 'ai coach 助教 提示 問答',
    icon: <Bot size={16} color="#7C663D" />,
  },
  {
    id: 'games',
    label: '程式互動遊戲中心（5 款）',
    subtitle: 'Code Puzzle、CSS Designer、Bug Hunter、Quiz Rush、Web Builder',
    category: '實戰工具',
    hash: '#games',
    keywords: 'games 遊戲 積木 css bug quiz web builder',
    icon: <Gamepad2 size={16} color="#5A7D6C" />,
  },
  {
    id: 'progress',
    label: '學習中心（個人進度與弱點分析）',
    subtitle: '查看錯題清單、模考成長趨勢、學習目標與複習建議',
    category: '個人進度',
    hash: '#progress',
    keywords: 'progress weakness 進度 弱點 錯題 成績',
    icon: <LineChart size={16} color="#526B7B" />,
  },
  {
    id: 'certifications',
    label: '學科與領域探索中心',
    subtitle: '跨學科主題瀏覽、教材資源與學習路徑規劃',
    category: '導覽',
    hash: '#certifications',
    keywords: 'certifications 學科 主題 探索',
    icon: <Award size={16} color="#7C663D" />,
  },
];

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateHash: (hash: string) => void;
  userRoles?: string[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigateHash,
  userRoles = [],
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => {
    const list = [...BASE_PALETTE_ENTRIES];
    if (userRoles.length > 0) {
      list.push({
        id: 'student-center',
        label: '學員個人中心',
        subtitle: '管理個人學習目標、班級與錯題紀錄',
        category: '會員工作區',
        hash: '#student',
        keywords: 'student 學生 中心 個人',
        icon: <UserIcon size={16} color="#526B7B" />,
      });
    }
    if (userRoles.includes('TEACHER') || userRoles.includes('ADMIN') || userRoles.includes('PLATFORM_ADMIN')) {
      list.push({
        id: 'teacher-center',
        label: '教師教學與班級管理中心',
        subtitle: '班級組卷、題庫審閱與成績匯出報表',
        category: '教學工作區',
        hash: '#teacher',
        keywords: 'teacher 教師 班級 組卷 派卷',
        icon: <School size={16} color="#526B7B" />,
      });
    }
    if (userRoles.includes('ADMIN') || userRoles.includes('PLATFORM_ADMIN') || userRoles.includes('SYSTEM_OPERATOR')) {
      const targetHash =
        userRoles.includes('SYSTEM_OPERATOR') &&
        !userRoles.includes('ADMIN') &&
        !userRoles.includes('PLATFORM_ADMIN')
          ? '#admin/system'
          : '#admin';
      list.push({
        id: 'admin-console',
        label: '中央管理與系統維運後台',
        subtitle: '會員治理、郵件通知監控與安全稽核',
        category: '管理工作區',
        hash: targetHash,
        keywords: 'admin 管理 後台 system 維運 email',
        icon: <ShieldAlert size={16} color="#7C663D" />,
      });
    }
    return list;
  }, [userRoles]);

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(clean) ||
        it.subtitle.toLowerCase().includes(clean) ||
        it.category.toLowerCase().includes(clean) ||
        it.keywords.toLowerCase().includes(clean)
    );
  }, [items, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const executeItem = (entry?: PaletteEntry) => {
    if (!entry) return;
    onClose();
    onNavigateHash(entry.hash);
  };

  return (
    <div
      className="ctk-command-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="CODE TO KNOW 快速跳轉指令面板"
      data-testid="command-palette-dialog"
      onClick={onClose}
    >
      <div
        className="ctk-command-panel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((idx) =>
              filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
            );
          } else if (e.key === 'Enter' && filtered[selectedIndex]) {
            e.preventDefault();
            executeItem(filtered[selectedIndex]);
          }
        }}
      >
        <div className="ctk-command-search-row">
          <Search size={17} color="#526B7B" style={{ flexShrink: 0 }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="ctk-command-input"
            placeholder="輸入關鍵字跳轉功能（例如：模擬考、104301、沙盒、使用指南）..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜尋平台功能或頁面"
            data-testid="command-palette-input"
          />
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={onClose}
            aria-label="關閉快速跳轉面板"
            style={{ minWidth: '34px', minHeight: '34px' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="ctk-command-list" role="listbox" aria-label="可跳轉功能清單">
          {filtered.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: '13.5px', color: '#566573' }}>
              找不到符合「{query}」的模組或頁面，請嘗試「學科」、「術科」或「模考」。
            </div>
          ) : (
            filtered.map((entry, idx) => {
              const isActive = idx === selectedIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`ctk-command-item ${isActive ? 'is-active' : ''}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(entry)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                    <span className="ctk-command-item-icon">{entry.icon}</span>
                    <span style={{ minWidth: 0, textAlign: 'left' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#26343D' }}>
                        {entry.label}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: '#566573',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.subtitle}
                      </div>
                    </span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <span className="ctk-command-cat-pill">{entry.category}</span>
                    {isActive ? (
                      <span className="ctk-command-enter-key">↵</span>
                    ) : (
                      <ArrowRight size={13} color="#526B7B" />
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="ctk-command-footer">
          <span>↑↓ 選擇 · Enter 跳轉 · Esc 關閉</span>
          <span>CODE TO KNOW 快速導覽（Ctrl/⌘ + K）</span>
        </div>
      </div>
    </div>
  );
};
