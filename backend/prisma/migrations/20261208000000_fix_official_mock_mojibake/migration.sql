-- Fix any mojibake / CP950-corrupted official mock paper title in ExamPaper
UPDATE "ExamPaper"
SET "title" = '勞動部 17300 網頁設計丙級 全真學科模擬試卷'
WHERE "id" = 'paper-17300-official-80'
  AND ("title" LIKE '%?%' OR "title" LIKE '%蝬%' OR "title" LIKE '%摮%' OR "title" = '');
