# CTK-CORE-01｜INT-008-B 後端實作交付報告
## Backend Implementation Delivery Report for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-B`
- **WAVE：** UNKNOWN（依專案規範嚴禁自行推定）
- **BATCH：** INT-008
- **TASK：** Backend Implementation
- **執行架構決策：** OPTION A — ZERO SCHEMA CHANGE（零資料庫結構異動）
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **實作交付狀態：** **`IMPLEMENTED / CANDIDATE FOR AUDIT`**（等待獨立複驗）

---

## 一、交付模組與實作檔案清單

本次實作嚴格限制於後端應用層，未對資料庫結構或外部雲端產生任何副作用：

| 檔案路徑 | 類型 | 變更說明 |
|---|:---:|---|
| `backend/src/modules/students/examHistory.schema.ts` | 新增 | 定義分頁參數、查詢輸入 Zod Schema、四大考科統計與成長趨勢 Response 型別契約。 |
| `backend/src/modules/students/examHistory.service.ts` | 新增 | 實作 `ExamHistoryService`，提供分頁歷程查詢、考科掌握度聚合、增量成績比對與成長狀態機。 |
| `backend/src/modules/students/student.controller.ts` | 修改 | 新增 `getExamHistory` 與 `getExamGrowthAnalytics` 控制器方法，強制綁定 `req.user.id`。 |
| `backend/src/modules/students/student.routes.ts` | 修改 | 掛載 `/exam-history` 與 `/exam-growth-analytics` 路由，套用 `authenticate` 與 `validateQuery`。 |
| `backend/tests/exam-history-and-growth.test.ts` | 新增 | 涵蓋 12 項完整單元、整合與安全測試案例（TC-01～TC-12）。 |

---

## 二、API 實作規格與 Request／Response 範例

### 1. 模考歷史分頁查詢 API
- **端點：** `GET /api/student/exam-history`
- **驗證方式：** HttpOnly Session Cookie (`req.user.id`)
- **Query 支援參數：** `page` (預設 1), `pageSize` (預設 10), `status` (預設 `SUBMITTED`, 可選 `ALL`), `sortBy` (`submittedAt`), `sortOrder` (`desc` / `asc`)
- **真實 Request 範例：**
  ```http
  GET /api/student/exam-history?page=1&pageSize=10&status=SUBMITTED HTTP/1.1
  Host: localhost:4000
  Cookie: session_token=...; XSRF-TOKEN=...
  ```
- **真實 Response 範例 (200 OK)：**
  ```json
  {
    "success": true,
    "data": {
      "kpiSummary": {
        "totalAttempts": 2,
        "submittedAttempts": 2,
        "passedAttempts": 2,
        "bestScore": 75,
        "latestScore": 75,
        "averageScore": 67.5,
        "averageDurationSeconds": 2650
      },
      "pagination": {
        "currentPage": 1,
        "pageSize": 10,
        "totalRecords": 2,
        "totalPages": 1,
        "hasNextPage": false,
        "hasPrevPage": false
      },
      "records": [
        {
          "attemptId": "att-002",
          "paperTitle": "17300 網頁設計試卷",
          "status": "SUBMITTED",
          "score": 75,
          "isPassed": true,
          "correctCount": 60,
          "wrongCount": 20,
          "unansweredCount": 0,
          "totalQuestions": 80,
          "durationSeconds": 2500,
          "startedAt": "2026-11-23T10:00:00.000Z",
          "submittedAt": "2026-11-23T10:41:40.000Z",
          "scoreDelta": 15,
          "sectionBreakdown": [
            {
              "sectionCode": "01",
              "sectionTitle": "作業準備",
              "totalQuestions": 2,
              "correctCount": 2,
              "scoreObtained": 2.5,
              "accuracyRate": 1
            },
            {
              "sectionCode": "02",
              "sectionTitle": "應用軟體安裝及使用",
              "totalQuestions": 1,
              "correctCount": 1,
              "scoreObtained": 1.25,
              "accuracyRate": 1
            },
            {
              "sectionCode": "03",
              "sectionTitle": "系統軟體安裝及使用",
              "totalQuestions": 2,
              "correctCount": 0,
              "scoreObtained": 0,
              "accuracyRate": 0
            },
            {
              "sectionCode": "04",
              "sectionTitle": "資訊及網路安全",
              "totalQuestions": 1,
              "correctCount": 1,
              "scoreObtained": 1.25,
              "accuracyRate": 1
            }
          ]
        }
      ]
    }
  }
  ```

---

### 2. 模考考科成長分析 API
- **端點：** `GET /api/student/exam-growth-analytics`
- **Query 支援參數：** `limit` (預設 10, 範圍 2~30)
- **真實 Request 範例：**
  ```http
  GET /api/student/exam-growth-analytics?limit=10 HTTP/1.1
  Host: localhost:4000
  Cookie: session_token=...; XSRF-TOKEN=...
  ```
- **真實 Response 範例 (200 OK)：**
  ```json
  {
    "success": true,
    "data": {
      "sampleCount": 2,
      "hasSufficientData": true,
      "evaluationMessage": "累計完成 2 次全真模考，成績相較基準進步 15 分，整體呈現上升趨勢。",
      "overallTrend": "UPWARD",
      "scoreDeltaFromBaseline": 15,
      "timeline": [
        {
          "attemptOrder": 1,
          "attemptId": "att-001",
          "submittedAt": "2026-11-20T10:46:40.000Z",
          "totalScore": 60,
          "isPassed": true,
          "sections": {
            "01": 0.5,
            "02": 0.8,
            "03": 0.5,
            "04": 0.8
          }
        },
        {
          "attemptOrder": 2,
          "attemptId": "att-002",
          "submittedAt": "2026-11-23T10:41:40.000Z",
          "totalScore": 75,
          "isPassed": true,
          "sections": {
            "01": 1,
            "02": 0.8,
            "03": 0,
            "04": 1
          }
        }
      ],
      "sectionDynamics": [
        {
          "sectionCode": "01",
          "sectionTitle": "作業準備",
          "baselineAccuracy": 0.5,
          "latestAccuracy": 1,
          "netChange": 0.5,
          "evolutionState": "IMPROVED",
          "stateLabelZh": "大幅進步",
          "currentWeaknessStatus": "NOT_EVALUATED",
          "sampleSize": 2,
          "suggestedAction": {
            "actionType": "GENERAL_REVIEW",
            "targetSubjectCode": "17300-01",
            "rationaleZh": "作業準備 掌握度提升良好，請定期複習以鞏固成果。"
          }
        },
        {
          "sectionCode": "03",
          "sectionTitle": "系統軟體安裝及使用",
          "baselineAccuracy": 0.5,
          "latestAccuracy": 0,
          "netChange": -0.5,
          "evolutionState": "REGRESSED",
          "stateLabelZh": "大幅退步",
          "currentWeaknessStatus": "NOT_EVALUATED",
          "sampleSize": 2,
          "suggestedAction": {
            "actionType": "TARGETED_PRACTICE",
            "targetSubjectCode": "17300-03",
            "rationaleZh": "系統軟體安裝及使用 近期表現有所下滑，建議優先針對該科錯題加強練習。"
          }
        }
      ],
      "algorithmMeta": {
        "evolutionCriteria": "ACCURACY_TREND_V1",
        "weaknessAlgorithmVersion": "V2.2",
        "note": "目前弱點狀態引用最新診斷快照，非歷史弱點時間序列（遵循 Option A 零 Schema 變更規格）。"
      }
    }
  }
  ```

---

## 三、資料完整性與異常資料防禦實作

1. **未完成與放棄模考隔離：**
   - 成長分析透過 SQL/Prisma 查詢條件強制加上 `status: 'SUBMITTED'` 且 `submittedAt: { not: null }`，徹底排除未交卷與作答中卷子。
   - 歷程列表中，未交卷紀錄的 `score`、`isPassed`、`correctCount` 均嚴格保留為 `null`，絕不轉換成 0 分。
2. **題目關聯解耦（SetNull）容錯：**
   - 若特定歷史考題在題庫中被廢除（`snap.question === null`），系統標記 `hasMissingData: true`，且**不計入有效答題率的分母與分子**，避免將缺失資料誤判為學生答錯。
3. **分母為零與邊界防護：**
   - 某考科若無任何有效作答，`accuracyRate` 設定為 0，`sampleSize` 為 0，並於動態分析中明確標示「基準建立中」或「資料不足」，不產生 `NaN` 或拋出除以零例外。

---
**交付簽核：** IMPLEMENTATION COMPLETE / CANDIDATE FOR AUDIT  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
