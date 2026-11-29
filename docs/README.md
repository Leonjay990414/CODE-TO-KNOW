# CODE TO KNOW｜專案文件架構導航與唯一事實來源索引
# (docs/README.md)

> [!IMPORTANT]
> **【專案文件最高事實來源（Single Source of Truth）宣告】**  
> 1. **全專案唯一最高權威基準**：  
>    👉 [docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md)  
> 2. **第 0 波結案成果**：  
>    👉 [docs/master/wave0/WAVE0_FINAL_CLOSURE_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/WAVE0_FINAL_CLOSURE_REPORT.md)  
> 3. **當前開發波次（Wave 1: P01–P04 核心學習體系深化）**：  
>    👉 [docs/master/wave1/WAVE1_EXECUTION_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave1/WAVE1_EXECUTION_PLAN.md)  
> 4. **歷史保留原則**：  
>    本目錄根層現存之 `MASTER_*.md` 檔案為早期階段產物，現已全數整合昇華至 `docs/master/` 體系中。本專案嚴格遵循「不刪除、不移動歷史檔案」原則，根層舊檔予以保留封存，所有新進工程師與 AI 代理人請一律以 `docs/master/` 內容為準。

---

## 一、專案文件目錄結構與導航地圖

```text
docs/
├── README.md                                    # 本導航文件 (唯一入口導航)
├── master/                                      # 【最高權威目錄】全專案權威基準與主清冊庫
│   ├── wave0/                                   # 第 0 波：全專案盤點與基準建立 (100% 結案)
│   │   ├── CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md # 全專案最高權威基準規範 (226 UID, 641 測試, 五層架構)
│   │   ├── WAVE0_FINAL_CLOSURE_REPORT.md          # 第 0 波正式結案總結報告
│   │   └── batch2/                              # 第 0 波第二批：11 份交叉檢驗與補驗專文
│   │       ├── W0B2_FINAL_VERIFICATION_AND_EVIDENCE.md # 641 算術真相與六項驗收條件實證
│   │       ├── W0B2_ISSUE_MASTER_LIST.md               # 全專案 21 項唯一問題追蹤總表
│   │       ├── W0B2_MASTER_REGISTER_CROSS_VALIDATION.md# 清冊交叉核對報告
│   │       └── ... (其餘 8 份稽核與對照清冊)
│   ├── wave1/                                   # 第 1 波：核心學習體系深化 (P01~P04 執行中)
│   │   ├── WAVE1_EXECUTION_PLAN.md              # 第 1 波三批次總體執行藍圖
│   │   └── batch1/                              # 第 1 波第一批：基礎與結構健全
│   │       └── W1B1_UID_SCOPE_AND_TRACEABILITY.md # P01~P04 37 UID 逐項規格追蹤表
│   ├── MASTER_PROJECT_INVENTORY.md              # 全專案不可變 20 階段大綱
│   ├── MASTER_API_INVENTORY.md                  # 21 支 API 規格與中介軟體清冊
│   ├── MASTER_DATABASE_INVENTORY.md             # Prisma 36 Models, 1 Enum 清冊
│   └── ... (其餘 7 份 Batch 1 Master 清冊)
└── (歷史專案文件/報告庫)                          # 保留歷史脈絡，以 docs/master/ 為準
```

---

## 二、文件查閱優先順序規範 (Document Hierarchy)

任何代理人或開發者在面對文檔數據差異時，必須嚴格依照以下優先順序判定：

1. **使用者當次會話最新授權指令**（最高）
2. **P01～P20 與 226 UID 原始規範**
3. **`docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`**
4. **`docs/master/wave0/WAVE0_FINAL_CLOSURE_REPORT.md`**
5. **`docs/master/wave0/batch2/W0B2_*` 檢驗專文**
6. **`docs/master/MASTER_*` 第一批 Master 清冊**
7. **歷史展示原型與舊版報告**（最低）
