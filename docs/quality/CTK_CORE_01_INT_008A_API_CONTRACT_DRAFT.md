# CTK-CORE-01｜INT-008-A API 與前端契約草案
## API Specification & Frontend Contract Draft for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-A`
- **報告類型：** API & FRONTEND CONTRACT SPECIFICATION DRAFT
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **遵循原則：** RESTful Design, Zero-Trust Ownership, Type Safety, Anti-Leakage
- **實作狀態：** DRAFT ONLY（禁止在此階段直接建立程式碼）

---

## 一、API 端點清單總覽

| 端點編號 | HTTP 方法 | 路徑 (Path) | 核心功能摘要 | 權限角色要求 | 備註說明 |
|:---:|:---:|---|---|:---:|---|
| **API-1** | `GET` | `/api/student/exam-history` | 取得學生個人歷次模考分頁紀錄（含總體 KPI 與各考科拆解） | `STUDENT`, `ADMIN` | 支援分頁與狀態過濾 |
| **API-2** | `GET` | `/api/student/exam-growth-analytics` | 取得成績成長趨勢、考科掌握度推移與弱點消長判定 | `STUDENT`, `ADMIN` | 專供圖表繪製與閉環建議 |

---

## 二、端點詳細規格 (Detailed API Specifications)

### 端點 1：`GET /api/student/exam-history`
取得目前登入學生之歷次全真模擬考歷史明細，供列表呈現與試卷回顧。

#### 1. 請求規格 (Request Specification)
- **Headers：**
  ```http
  Authorization: Bearer <session_token> (或透過 HttpOnly Cookie)
  Content-Type: application/json
  ```
- **Query Parameters (URL 查詢參數)：**
  | 參數名稱 | 類型 | 必填 | 預設值 | 說明與約束 |
  |---|---|:---:|:---:|---|
  | `page` | integer | 否 | `1` | 頁碼，必須 $\ge 1$ |
  | `pageSize` | integer | 否 | `10` | 每頁筆數，範圍 $1 \sim 50$ |
  | `status` | string | 否 | `SUBMITTED` | 篩選狀態：`ALL`, `SUBMITTED`, `IN_PROGRESS`, `ABANDONED` |
  | `sortBy` | string | 否 | `submittedAt` | 排序依據：`submittedAt`, `score`, `startedAt` |
  | `sortOrder` | string | 否 | `desc` | 排序方向：`desc` (新到舊), `asc` (舊到新) |

#### 2. 回應規格 (Response Specification - 200 OK)
```json
{
  "success": true,
  "data": {
    "kpiSummary": {
      "totalAttempts": 8,
      "submittedAttempts": 7,
      "passedAttempts": 5,
      "bestScore": 88.75,
      "latestScore": 82.5,
      "averageScore": 76.43,
      "averageDurationSeconds": 2450
    },
    "pagination": {
      "currentPage": 1,
      "pageSize": 10,
      "totalRecords": 7,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    },
    "records": [
      {
        "attemptId": "e5b8d21a-4c28-4e1b-9721-689f81a7b123",
        "paperTitle": "17300 網頁設計學科全真模擬試卷",
        "status": "SUBMITTED",
        "score": 82.5,
        "isPassed": true,
        "correctCount": 66,
        "wrongCount": 14,
        "unansweredCount": 0,
        "totalQuestions": 80,
        "durationSeconds": 2340,
        "startedAt": "2026-11-26T14:10:00.000Z",
        "submittedAt": "2026-11-26T14:49:00.000Z",
        "scoreDelta": 5.0,
        "sectionBreakdown": [
          {
            "sectionCode": "01",
            "sectionTitle": "作業準備",
            "totalQuestions": 31,
            "correctCount": 28,
            "scoreObtained": 35.0,
            "accuracyRate": 0.903
          },
          {
            "sectionCode": "02",
            "sectionTitle": "應用軟體安裝及使用",
            "totalQuestions": 31,
            "correctCount": 24,
            "scoreObtained": 30.0,
            "accuracyRate": 0.774
          },
          {
            "sectionCode": "03",
            "sectionTitle": "系統軟體安裝及使用",
            "totalQuestions": 9,
            "correctCount": 7,
            "scoreObtained": 8.75,
            "accuracyRate": 0.778
          },
          {
            "sectionCode": "04",
            "sectionTitle": "資訊及網路安全",
            "totalQuestions": 9,
            "correctCount": 7,
            "scoreObtained": 8.75,
            "accuracyRate": 0.778
          }
        ]
      }
    ]
  }
}
```

---

### 端點 2：`GET /api/student/exam-growth-analytics`
取得學生的模考成績時間序列趨勢、考科掌握度推移，以及自適應消長判讀，專為前端圖表設計。

#### 1. 請求規格 (Request Specification)
- **Query Parameters：**
  | 參數名稱 | 類型 | 必填 | 預設值 | 說明 |
  |---|---|:---:|:---:|---|
  | `limit` | integer | 否 | `10` | 最多納入分析之最近模考次數 (範圍 $2 \sim 30$) |

#### 2. 回應規格 (Response Specification - 200 OK)
```json
{
  "success": true,
  "data": {
    "sampleCount": 7,
    "hasSufficientData": true,
    "evaluationMessage": "已完成 7 次全真模考，數據具備高度參考價值。",
    "overallTrend": "UPWARD",
    "scoreDeltaFromBaseline": 17.5,
    "timeline": [
      {
        "attemptOrder": 1,
        "attemptId": "a1111111-...",
        "submittedAt": "2026-11-20T10:00:00.000Z",
        "totalScore": 65.0,
        "isPassed": true,
        "sections": {
          "01": 0.742,
          "02": 0.581,
          "03": 0.667,
          "04": 0.556
        }
      },
      {
        "attemptOrder": 7,
        "attemptId": "e5b8d21a-...",
        "submittedAt": "2026-11-26T14:49:00.000Z",
        "totalScore": 82.5,
        "isPassed": true,
        "sections": {
          "01": 0.903,
          "02": 0.774,
          "03": 0.778,
          "04": 0.778
        }
      }
    ],
    "sectionDynamics": [
      {
        "sectionCode": "01",
        "sectionTitle": "作業準備",
        "baselineAccuracy": 0.742,
        "latestAccuracy": 0.903,
        "netChange": 0.161,
        "evolutionState": "IMPROVED",
        "stateLabelZh": "大幅進步",
        "currentWeaknessStatus": "STEADY_PROGRESS",
        "suggestedAction": {
          "actionType": "GENERAL_REVIEW",
          "targetSubjectCode": "17300-01",
          "rationaleZh": "作業準備已達 90% 掌握度，表現優良，建議定期刷題保持手感。"
        }
      },
      {
        "sectionCode": "04",
        "sectionTitle": "資訊及網路安全",
        "baselineAccuracy": 0.556,
        "latestAccuracy": 0.778,
        "netChange": 0.222,
        "evolutionState": "IMPROVED",
        "stateLabelZh": "穩步提升",
        "currentWeaknessStatus": "STEADY_PROGRESS",
        "suggestedAction": {
          "actionType": "TARGETED_PRACTICE",
          "targetSubjectCode": "17300-04",
          "rationaleZh": "資訊安全已脫離危險區，建議針對未掌握之 2 道錯題進行複習。"
        }
      }
    ],
    "algorithmMeta": {
      "evolutionCriteria": "ACCURACY_TREND_V1",
      "weaknessAlgorithmVersion": "V2.2"
    }
  }
}
```

---

## 三、錯誤狀態碼與異常處理規範 (Error Handling)

所有錯誤回應均符合統一格式：
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "人類可讀之繁體中文提示",
    "details": null
  }
}
```

| HTTP 狀態碼 | 錯誤代碼 (`code`) | 觸發情境與原因 | 處理策略 |
|:---:|---|---|---|
| **401** | `UNAUTHORIZED` | 缺少有效 Session Cookie 或 Token 已過期 | 前端自動彈出登入對話框或導向登入頁 |
| **403** | `FORBIDDEN` | 學生試圖查詢非本人之 `attemptId`，或教師存取非授權班級學生 | 終止查詢，記錄資安稽核日誌 (`audit_logs`) |
| **404** | `NOT_FOUND` | 指定之 `attemptId` 不存在 | 提示查無此模考紀錄，引導返回列表 |
| **400** | `INVALID_PARAMS` | 查詢參數 `page < 1` 或 `pageSize > 50` 格式錯誤 | Zod 驗證層攔截並回傳具體錯誤欄位 |
| **500** | `INTERNAL_SERVER_ERROR` | 資料庫連線異常或聚合運算拋出例外 | 記錄去敏日誌，回傳伺服器忙碌提示 |

---

## 四、前端 TypeScript 型別契約定義 (Contract Types)

建議在 `frontend/src/types/database-contracts.ts` 中擴充以下標準介面：

```typescript
// ==========================================
// INT-008: 模考歷程與學習成長型別合約
// ==========================================

export type ExamAttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';

export type EvolutionState = 'IMPROVED' | 'STEADY' | 'REGRESSED';

export interface SectionExamStats {
  sectionCode: string;
  sectionTitle: string;
  totalQuestions: number;
  correctCount: number;
  scoreObtained: number;
  accuracyRate: number; // 0.0 ~ 1.0
}

export interface ExamHistoryRecordDto {
  attemptId: string;
  paperTitle: string;
  status: ExamAttemptStatus;
  score: number | null;
  isPassed: boolean | null;
  correctCount: number | null;
  wrongCount: number | null;
  unansweredCount: number | null;
  totalQuestions: number;
  durationSeconds: number | null;
  startedAt: string;
  submittedAt: string | null;
  scoreDelta: number | null; // 相較前次增減分
  sectionBreakdown: SectionExamStats[];
}

export interface ExamHistoryKpiSummary {
  totalAttempts: number;
  submittedAttempts: number;
  passedAttempts: number;
  bestScore: number;
  latestScore: number;
  averageScore: number;
  averageDurationSeconds: number;
}

export interface ExamHistoryResponseDto {
  kpiSummary: ExamHistoryKpiSummary;
  pagination: {
    currentPage: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  records: ExamHistoryRecordDto[];
}

export interface ExamTimelinePoint {
  attemptOrder: number;
  attemptId: string;
  submittedAt: string;
  totalScore: number;
  isPassed: boolean;
  sections: Record<string, number>; // sectionCode -> accuracyRate
}

export interface SectionDynamicSummary {
  sectionCode: string;
  sectionTitle: string;
  baselineAccuracy: number;
  latestAccuracy: number;
  netChange: number;
  evolutionState: EvolutionState;
  stateLabelZh: string;
  currentWeaknessStatus: string;
  suggestedAction: {
    actionType: string;
    targetSubjectCode: string;
    rationaleZh: string;
  };
}

export interface ExamGrowthAnalyticsDto {
  sampleCount: number;
  hasSufficientData: boolean;
  evaluationMessage: string;
  overallTrend: 'UPWARD' | 'STABLE' | 'DOWNWARD' | 'INSUFFICIENT_DATA';
  scoreDeltaFromBaseline: number;
  timeline: ExamTimelinePoint[];
  sectionDynamics: SectionDynamicSummary[];
  algorithmMeta: {
    evolutionCriteria: string;
    weaknessAlgorithmVersion: string;
  };
}
```

---
**契約簽核狀態：** READY FOR PO APPROVAL  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
