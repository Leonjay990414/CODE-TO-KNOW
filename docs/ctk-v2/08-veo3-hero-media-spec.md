# CODE TO KNOW 2.0 — Gemini Veo 3 Hero 視覺素材規格與整合方案

> **可用性誠實稽核結論（2026-12-16）**：目前本機與專案工作環境未設定 Google Gemini / Veo 3 API 憑證或專屬影音生成工具（僅具 Ollama `qwen3:1.7b` 本地對話模型與靜態圖像生成工具）。依據專案嚴格規則，不假裝影片已生成、不串接或購買未授權付費 API、亦不在對話中索取 API Key；現階段已於 `Hero.tsx` 整合可降載、尊重 `prefers-reduced-motion` 且不阻礙 LCP 的本機 `.ctk-hero-liquid-caustics` CSS 光線折射背景作為正式替代方案。

---

## 一、Veo 3 正式生成 Prompt（英文主提示詞）

```text
Minimalist high-craft abstract architectural glass sculpture floating in warm ivory light,
translucent frosted optical glass planes with subtle champagne gold edge highlights (#BDA77E)
and misty slate blue reflections (#D9E2EA / #8FA9B8), slow gentle caustic light refraction
and soft depth-of-field motion across warm cream backdrop (#F5F2EA). Calm educational technology
aesthetic, clean studio lighting, ultra-smooth 24fps seamless loop feel, zero text, zero logos,
zero dark neon glow, zero human faces.
```

- **Aspect Ratio / Resolution**：
  - 桌機版首頁 Hero 建議 `16:9`（`1920x1080` 壓縮輸出為 `1280x720` H.264 / VP9）
  - 直向行動版視需要可配 `9:16` 靜態海報圖（行動端預設計畫直接使用靜態 `.webp` 海報與低負載漸層，不強制下載雙影片以維持省電與行動網路速度）

---

## 二、網站影音素材壓縮與存放規格

未來取得授權並產出原始素材後，建議存放位置與規範如下：

1. **存放路徑**：
   - 原始授權說明與檔名紀錄：`frontend/public/media/hero-liquid-glass.LICENSE.md`
   - 網頁發佈格式：
     - `frontend/public/media/hero-liquid-glass.webm`（VP9、無音軌、目標大小 `<= 1.8 MB`、6–8 秒循環）
     - `frontend/public/media/hero-liquid-glass.mp4`（H.264 High Profile、無音軌、`+faststart`、目標大小 `<= 2.4 MB`）
     - `frontend/public/media/hero-liquid-glass-poster.webp`（LCP 靜態首幀與載入失敗 / `prefers-reduced-motion` Fallback）
2. **Hero `<video>` 安全整合規範**：
   - 屬性強制設定：`autoPlay muted loop playsInline preload="metadata" poster="/media/hero-liquid-glass-poster.webp" aria-hidden="true"`
   - 效能保護：於 `@media (max-width: 767px)` 與 `@media (prefers-reduced-motion: reduce)` 隱藏 `<video>` 改顯示輕量海報圖或 `.ctk-hero-liquid-caustics`
   - 隱私規則：嚴禁將含會員資料、Cookie、管理後台或未公開資訊的實機截圖上傳外部 AI 服務作為圖生影輸入素材。
