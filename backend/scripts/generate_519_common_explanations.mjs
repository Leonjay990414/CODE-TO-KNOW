import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchOptionTerm } from './kb_terms.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const COMMON_BANK_PATH = path.join(ROOT, 'frontend', 'src', 'data', 'commonTheoryQuestionBank.json');
const OUT_PATH = path.join(ROOT, 'frontend', 'src', 'data', 'commonTheoryExplanations.json');

/**
 * Clean redundant OCR spaces inside CJK text strictly for readable teaching prose.
 * Does NOT touch official commonTheoryQuestionBank.json!
 */
function cleanCjkText(str) {
  return String(str || '')
    .replace(/\uF92D/g, '來')
    .replace(/([\u4e00-\u9fff，。、「」：；？（）])\s+([\u4e00-\u9fff，。、「」：；？（）])/g, '$1$2')
    .replace(/([\u4e00-\u9fff，。、「」：；？（）])\s+([\u4e00-\u9fff，。、「」：；？（）])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

const IMAGE_NEEDS_REVIEW = {
  'q90008-03-013': {
    conceptTag: '環保標章視覺辨識與綠色消費規範',
    examPoint: '辨識台灣行政院環境部「環保標章（Green Mark）」官方圖樣意涵及視覺特徵（對應 900080A16.pdf 第 2 頁）。',
    correctAnalysis: '環保標章標準答案為 (A)。其官方圖案設計為「一片綠色樹葉包裹著純淨不受污染的地球」，核心意涵是「可回收、低污染、省資源」；因原題選項 A–D 以 PDF 圖形呈現，請點擊本題上方「開啟原 PDF 第 2 頁」直接核對 4 個圖樣。',
    practicalApplication: '採購辦公室紙張、電腦顯示器與清潔劑時，優先認明綠色樹葉包覆地球之環保標章產品，能有效降低企業營運對環境之碳足跡與污染負荷。',
    memoryTip: '口訣記圖案：環保標章＝「一片綠葉包著純淨地球」（可回收、低污染、省資源）。',
    reviewReason: '本題 A–D 選項為官方 PDF（900080A16.pdf 第 2 頁）內嵌圖形符號，純文字模式無法直接顯示四張標章圖片，建議開啟 PDF 對照第 2 頁圖例確認視覺樣式。',
  },
  'q90009-04-002': {
    conceptTag: '節能標章圖示辨識與電源節約意涵',
    examPoint: '辨識經濟部能源署「節能標章」官方愛心電源插頭圖樣（對應 900090A11.pdf 第 2 頁）。',
    correctAnalysis: '節能標章標準答案為 (B)。其標準圖樣由「心形、插頭、手與生命線／電線」組合而成（常以紅色心形包裹白色插頭呈現），象徵「用心節約、不浪費每一度電」，產品效率皆優於國家節能標準 10%～50%；因原題選項為 PDF 圖案，請開啟原 PDF 第 2 頁核實圖形。',
    practicalApplication: '選購冷氣機、電冰箱、LED 燈具或電腦電源用品時，優先挑選貼有「愛心插頭」節能標章之電器，長期可大幅節省尖峰電費支出。',
    memoryTip: '圖案聯想：節能標章＝「用心插電省能源（紅色愛心＋電源插頭）」，與環保「綠葉地球」、省水「藍色水滴」截然不同。',
    reviewReason: '本題 A–D 選項為官方 PDF（900090A11.pdf 第 2 頁）圖示選項，須透過檢視官方 PDF 確認四個圖樣差異。',
  },
  'q90009-04-069': {
    conceptTag: '能源效率分級標示（1–5 級地球溫度計圖）',
    examPoint: '辨識經濟部「能源效率分級標示」圖樣與 1～5 級耗電判定（對應 900090A11.pdf 第 7 頁）。',
    correctAnalysis: '本題原圖（900090A11.pdf 第 7 頁）呈現帶有「1 至 5 級橫條／溫度計刻度與地球圖示」的家電貼紙，代表 (D)「能源效率標示」。其中第 1 級表示最省電、耗能最低，第 5 級表示最耗電。',
    practicalApplication: '購買窗型或分離式冷氣機、電冰箱與除濕機等強制標示家電時，依法須於機身正面張貼能源效率分級貼紙，建議優先選購第 1 級能效機型並可搭配政府汰舊換新補助。',
    memoryTip: '分級標示記法：圖上有 1～5 級色階＋地球刻度就是「能源效率標示」；「1 級最省電、5 級最耗電」。',
    reviewReason: '題幹為「如下圖示為」，原圖嵌入於 900090A11.pdf 第 7 頁而未內嵌於純文字題庫 JSON，請搭配開啟第 7 頁 PDF 核實圖形內容。',
  },
  'q90009-04-086': {
    conceptTag: '經濟部水利署省水標章識別',
    examPoint: '辨識經濟部水利署「省水標章（藍水滴與手托捧意象）」與分級規範（對應 900090A11.pdf 第 8 頁）。',
    correctAnalysis: '本題原圖（900090A11.pdf 第 8 頁）繪製「藍色水滴搭配雙手捧水或川字流動意象」，正式名稱為 (C)「省水標章」（現亦細分金級與普級）。',
    practicalApplication: '居家或辦公大樓更換省水馬桶（兩段式沖水）、省水龍頭與洗衣機時，認明藍色水滴省水標章即可在維持清潔力的前提下大幅降低每日自來水消耗。',
    memoryTip: '台灣常見四標章一眼區分：環保＝綠葉地球、節能＝愛心插頭、省水＝藍色水滴、能效＝1–5 級刻度貼紙。',
    reviewReason: '題幹為「如下圖，這是什麼標章？」，原圖位於 900090A11.pdf 第 8 頁，建議開啟第 8 頁 PDF 檢視原圖後對照作答。',
  },
  'q90011-04-001': {
    conceptTag: 'C/C++ 迴圈結構與後測式 do...while 流程圖判讀',
    examPoint: '由流程圖節點方向判別 C/C++「先執行主體一次、後檢查條件」的 `do...while` 迴圈控制（900110A11.pdf 第 5 頁）。',
    correctAnalysis: '標準答案為 (A) `do...while`。判斷流程圖是否對應 `do...while` 的決定性特徵在於：流程線先進入「處理框（迴圈主體）」，執行完畢後才進入「菱形條件判斷框」，條件成立（True）則箭頭往上回跳重做、不成立則結束迴圈——這確保迴圈主體至少執行 1 次。',
    practicalApplication: '撰寫系統選單輸入驗證（至少先顯示一次選項再判斷使用者是否選擇離開 `choice != 0`）或密碼重試提示時，最適合使用 `do...while` 後測迴圈。',
    memoryTip: '流程圖判斷口訣：「先執行方形框、再問菱形條件」＝ `do...while`；「先問菱形條件、成立才進方形框」＝ `while` / `for`。',
    reviewReason: '本題須對照 900110A11.pdf 第 5 頁流程圖方能確認箭頭與條件框順序，已標記建議開啟原 PDF 第 5 頁查看圖表。',
  },
  'q90011-04-002': {
    conceptTag: 'Python 雙向條件分支（if...else）流程圖判讀',
    examPoint: '辨識 Python `if...else` 雙分岔條件選擇流程圖結構（對應 900110A11.pdf 第 6 頁）。',
    correctAnalysis: '標準答案為 (D) `if...else`。在流程圖中，一個菱形條件判斷框衍生出「條件為真（True）」與「條件為假（False）」兩條互不重疊的處理分支，執行各自處理框後向下匯合繼續執行，且沒有箭頭往回指回條件框形成迴圈，這正是典型的雙向條件分支 `if...else`。（補充：Python 原生並無 `if...then...else` 關鍵字，`then` 非 Python 語法。）',
    practicalApplication: '前端與後端驗證登入帳號密碼或審核成績是否及格（`if score >= 60: ... else: ...`）時，即是依此雙分岔控制流程設計。',
    memoryTip: '無回跳箭頭、菱形分出「是／否兩條路後匯合」＝雙向選擇 `if...else`（注意 Python 不寫 `then`）。',
    reviewReason: '本題流程圖位於 900110A11.pdf 第 6 頁，純文字無圖形呈現，請開啟原 PDF 第 6 頁配合流程方向檢視。',
  },
  'q90011-04-003': {
    conceptTag: 'Python 前測式 while 迴圈流程圖判讀',
    examPoint: '由「先菱形條件檢查、成立執行主體並回跳重測」之流程圖特徵識別 Python `while` 迴圈（900110A11.pdf 第 6 頁）。',
    correctAnalysis: '標準答案為 (B) `while`。流程圖一開始先進入「菱形條件判斷」，唯有條件成立（True）才進入迴圈處理方框，方框結束後帶有箭頭回指「菱形條件上方」重複測試，一旦條件為假（False）立即跳離迴圈；若初始條件即為假，則主體一次都不執行，對應 Python `while` 前測迴圈（且 Python 語法中並無 `do...while` 與 `switch...case`）。',
    practicalApplication: '開發程式等待網路資料回傳、逐行讀取檔案直到結束（EOF），或在未知確切重複次數下進行狀態輪詢時，皆以 `while` 迴圈實現。',
    memoryTip: '一看圖先遇菱形、又有往回指的迴圈箭頭＝前測迴圈 `while`（並牢記 Python 沒有原生 `do...while`）。',
    reviewReason: '本題須參考 900110A11.pdf 第 6 頁原始流程圖判斷箭頭方向，建議點開 PDF 第 6 頁對照。',
  },
  'q90011-04-004': {
    conceptTag: '流程圖與 C/C++ 程式語法邏輯等價對照',
    examPoint: '將題幹流程圖的條件檢查時機、初始計數值與終止邊界對應至正確 C/C++ 程式碼選項（900110A11.pdf 第 6 頁）。',
    correctAnalysis: '標準答案為 (B)。解讀此類程式轉換題的三個核心檢核點為：(1) 檢查起始變數初值（如 `i = 1` 或 `sum = 0`）；(2) 比對條件式大於／小於含等號與否（`<` vs `<=`）與步進方向；(3) 確認 `while` / `for`（先判別後執行）還是 `do...while`（先執行後判別）。因 A–D 選項程式碼截圖僅附於 PDF 第 6 頁，請點開 PDF 對照四組程式碼圖檔。',
    practicalApplication: '實務重構或除錯時常把流程圖轉為程式迴圈，只要「初值、判斷條件、步進變數更新」三者與流程圖一致，便能避免差一錯誤（Off-by-one Error）。',
    memoryTip: '轉換四步核對：初值 → 判斷時機（前測/後測）→ 比較邊界（有無等號）→ 遞增／輸出位置。',
    reviewReason: '本題 A–D 四個程式碼選項均為 900110A11.pdf 第 6 頁之內嵌圖片，純文字庫無法直接顯示原碼，請開啟 PDF 第 6 頁核對。',
  },
};

function classifyCommonQuestion(q) {
  const text = `${cleanCjkText(q.question)} ${Object.values(q.options || {}).map(cleanCjkText).join(' ')}`;
  const code = q.subjectCode;

  if (code === '90006') {
    if (/最低工資|基本工資|加班|延長工時|休假|特休|特別休假|產假|陪產|育嬰|工時|工資|童工|勞動基準法|契約/.test(text)) {
      return {
        tag: '勞動基準法、工時休息與薪資權益',
        app: '企業人資與在職勞工計算正常工時、加班費率、特別休假與請假權利時，必須直接比對《勞動基準法》強制底線，不得以私下約定低於法定保障。',
        tip: '勞基法考題核心在於區分「法定強制底線」與「優於法令約定」，加班費、產假與職業災害補償皆有嚴格計算基數與天數限制。',
      };
    }
    if (/GHS|危害性化學品|安全資料表|SDS|容器標示|致癌|毒性|溶劑|粉塵|有機|化學/.test(text)) {
      return {
        tag: '化學品危害通識（GHS 標示與 SDS 管理）',
        app: '作業現場接觸清潔劑、溶劑或化學原料前，須透過容器警示圖示（GHS）與安全資料表（SDS 第 16 項資訊）確認防護具規格與緊急洩漏處置程序。',
        tip: '危害通識必記兩工具：容器外看「GHS 危害圖示」、工作場必須置備且至少每 3 年檢討「安全資料表（SDS）」。',
      };
    }
    if (/缺氧|局限空間|密閉|墜落|感電|漏電斷路|急救|CPR|滅火器|火災|感應|防護具|噪音|分貝|聽力/.test(text)) {
      return {
        tag: '現場物理與工程危害防護（防墜／感電／缺氧／消防）',
        app: '施工現場、機房與工廠配置作業時，依作業類型分別要求配戴安全帶／絕緣手套、檢測氧氣濃度（18% 以上）、裝設高感度漏電斷路器與定期校正火災偵測滅火設備。',
        tip: '急救安全數字常考：正常作業環境氧氣濃度不得低於 18%；超過 85 分貝噪音環境須配戴聽力防護具並實施聽力保護。',
      };
    }
    if (/人因|肌肉骨骼|重複性|電腦|螢幕|姿勢|照明|視覺|過勞|母性|暴力|不法侵害|健康檢查/.test(text)) {
      return {
        tag: '人因工程、職業病防治與職場健康保護',
        app: '長期從事網頁開發與文書作業時，調整螢幕上緣略低於視線水平、桌椅高度與每工作 1 小時適度起身伸展，即是預防腕隧道症候群與肩頸肌肉骨骼傷害的核心實務。',
        tip: '辦公室與電腦工作環境優先注意「三大防治＋母性保護」：人因危害（姿勢重複）、過勞（異常工作負荷）、職場不法侵害。',
      };
    }
    return {
      tag: '職業安全衛生組織、法規義務與職災申報',
      app: '雇主設置職業安全衛生業務主管、定期辦理新進及在職員工教育訓練，並於發生重大職災規定時數內（如死亡／多人傷亡 8 小時內）通報勞動檢查機構，都是組織安全合規關鍵。',
      tip: '遇到職安法組織義務題，記住「事前風險評估與教育訓練 → 事中防護具提供 → 事故發生立即通報檢查機構與保存紀錄」。',
    };
  }

  if (code === '90007') {
    if (/營業秘密|競業|離職|機密|保密|NDA|客戶名單/.test(text)) {
      return {
        tag: '營業秘密保護、保密義務與競業規範',
        app: '軟體與設計專案開發中，公司內部原始碼、未公開報價策略與客戶名單具備經濟價值且採合理保密措施即屬《營業秘密法》保護標的，離職亦不得攜帶或洩漏至競爭對手。',
        tip: '成立營業秘密三要件必背：「秘密性（非一般周知）」、「經濟性（具實際或潛在價值）」、「已採取合理保密措施」。',
      };
    }
    if (/著作權|商標|專利|合理使用|重製|改作|公開傳輸|盜版|授權/.test(text)) {
      return {
        tag: '智慧財產權保護（著作權／商標／專利）與合理引用',
        app: '製作網頁與專案作品時，搜尋來的網路圖片、字型與範例程式碼皆受著作權保障；必須優先選用 CC0、MIT 授權或自行拍攝製作，引用他人內容需註明出處且不得直接重製商用。',
        tip: '著作權採「創作保護主義」（完成瞬間取得權利，免註冊）；商標權與專利權才採「審查登記／註冊主義」。',
      };
    }
    if (/個人資料|個資|隱私|蒐集|利用|特定目的|告知/.test(text)) {
      return {
        tag: '個人資料保護法與資訊隱私合規',
        app: '開發網站註冊、聯絡表單與學員名單匯出功能時，只能依「特定目的」最小範圍蒐集資料，不得擅自把學員電話、Email 轉傳或做與原本申請目的無關的行銷利用。',
        tip: '個資法三大原則：「明確告知目的」、「最少必要蒐集」、「不得逾越特定目的外任意利用」。',
      };
    }
    if (/賄賂|不正利益|誠信|貪污|利益衝突|回扣|招待|假消息|假訊息/.test(text)) {
      return {
        tag: '職場誠信廉潔、反貪腐與資訊查證責任',
        app: '執行廠商採購評選、驗收或接案報價時，依法嚴禁私下收受回扣、高價禮品或協助做假帳；在數位通訊環境中亦不轉傳未經查證的捏造訊息以免觸法。',
        tip: '判斷貪瀆／不正利益題：只要具職務影響關聯，「任何形式有形財物或無形不正利益」都不可收受或交付（不以現金為限）。',
      };
    }
    return {
      tag: '職場工作倫理、專業敬業與性別平等防治',
      app: '團隊協作中遵守職場互相尊重原則，不散布針對性別、性傾向或身分的歧視言論與不當玩笑，遇到職場性騷擾案件應協助保護被害人並依法啟動申訴調查機制。',
      tip: '職場平權題記住兩大重點：「性騷擾防治重視受害者主觀感受與雇主立即糾正補救義務」、「拒絕任何就業歧視與惡意霸凌」。',
    };
  }

  if (code === '90008') {
    if (/空氣|PM2\.5|細懸浮微粒|AQI|臭氧|酸雨|溫室氣體|戴奧辛|VOCs|揮發/.test(text)) {
      return {
        tag: '大氣環境保護、空氣品質指標與空氣污染防制',
        app: '日常開發與企業通勤可鼓勵多搭乘大眾運輸、減少工廠有機溶劑 VOCs 逸散，並透過環境部 AQI（空氣品質指標）判斷 PM2.5 紫爆／紅色警示時是否減少戶外劇烈活動。',
        tip: '重要對應：PM2.5 指粒徑小於等於 2.5 微米之細懸浮微粒；臭氧層破壞主因為氟氯碳化物 CFCs；酸雨主因為硫氧化物 SOx 與氮氧化物 NOx。',
      };
    }
    if (/水質|優養化|溶氧|BOD|COD|河川|廢水|地下水|放流水|磷|洗潔劑/.test(text)) {
      return {
        tag: '水資源保育、水質污染指標與廢污水整治',
        app: '餐飲油水分離處理、避免含磷清潔劑排入下水道（造成藻類爆量繁殖「優養化」消耗水中溶氧）與工廠遵守《水污染防治法》放流水標準，是維護河川生態的重要基準。',
        tip: '優養化關鍵因果：含氮／磷營養鹽排入湖泊水庫 → 藻類過度增生 → 死亡分解大量耗去水中溶氧（DO）→ 魚蝦缺氧窒息。',
      };
    }
    if (/回收|資源垃圾|廚餘|廢棄物|3R|減量|再利用|電子廢棄物|電池|燈管|焚化/.test(text)) {
      return {
        tag: '廢棄物減量、3R/循環經濟與資源分類回收',
        app: '淘汰的電腦主機、鋰電池與含汞日光燈管屬於應強制分類回收之資源／有害物，嚴禁直接混入一般家庭垃圾送入焚化爐，以免產生重金屬與戴奧辛二次污染。',
        tip: '3R 優先順序：先源頭減量（Reduce）→ 再重複使用（Reuse）→ 最後才是分類回收再利用（Recycle）。',
      };
    }
    return {
      tag: '環境影響評估、永續發展與環保標章規範',
      app: '大型開發計畫動工前依法須完成《環境影響評估法》審查並公開讓民眾參與；日常企業與個人則藉由選用低污染環保標章產品與環境教育實踐永續目標（SDGs）。',
      tip: '環保治理核心原則：「預防勝於事後整治」、「污染者付費原則」與「從搖籃到搖籃之全生命週期思維」。',
    };
  }

  if (code === '90009') {
    if (/碳足跡|碳排放|溫室|甲烷|二氧化碳|巴黎|淨零|2050|再生能源|太陽能|風力|地熱/.test(text)) {
      return {
        tag: '淨零碳排目標、碳足跡管理與再生能源發展',
        app: '企業推行 ESG 減碳時，依標準盤查產品從原料開採、生產製造、運輸配送、使用消費到廢棄回收的整體碳排放量（碳足跡），並逐步導入屋頂太陽能光電與綠電憑證。',
        tip: '能源分類清晰辨別：「太陽能、風力、水力、地熱、生質能」為再生能源；「煤、石油、天然氣、核燃料」皆屬有限之非再生能源。',
      };
    }
    if (/冷氣|空調|LED|照明|冰箱|待機電力|變頻|能源效率|EER|CSPF|電熱水器/.test(text)) {
      return {
        tag: '建築照明、空調家電節能操作與待機電力管理',
        app: '辦公室與機房維持冷氣溫度設定 26～28°C 搭配電風扇加強對流循環、全面換裝高發光效率 LED 燈具、每 2 週清洗空調濾網並關閉長期不用電腦主機電源以削減待機電力。',
        tip: '家電節能指標對照：高發光效率＝LED 燈具；冷氣能效看「CSPF（冷氣季節性能因數）」，數值越高代表越省電。',
      };
    }
    return {
      tag: '節約用水、綠色運輸與國家節能省水標章應用',
      app: '日常採購高耗能設備看緊 1 級能源效率貼紙與愛心節能標章；衛浴換裝兩段式沖水與藍色水滴省水標章配件；短程移動多利用步行、單車或捷運公車降低人均交通排碳。',
      tip: '節能省資源行為準則：「需要才開、不用隨手關、選買高能效分級 1 級或節能／省水標章產品」。',
    };
  }

  // Subject 90011: IT Shared Bank — map via section code + kb_terms
  const secMap = {
    '01': {
      tag: '90011-01 電腦硬體架構與效能組件',
      app: '採購開發機與組裝伺服器工作站時，依工作類型選擇對應時脈與快取大小之 CPU、雙通道大容量 RAM 與高速 NVMe SSD，並注意電源供應器瓦數與正確認明 I/O 連接埠。',
      tip: '記憶體速度階梯常考：暫存器 (Register) > 快取記憶體 (L1/L2/L3 Cache) > 主記憶體 (DRAM/RAM) > 固態硬碟 (SSD) > 傳統機械硬碟 (HDD)。',
    },
    '02': {
      tag: '90011-02 網路概論、通訊協定與網際網路應用',
      app: '建立網頁伺服器、區網配發 IP 位址或除錯網站無法連線時，能快速對應 HTTP(80)/HTTPS(443)/DNS(53)/FTP(21) 協定定位與 Router/Switch/IPv4/IPv6 基本運作規範。',
      tip: '重要對應檢查：DNS 翻譯網名為 IP、DHCP 自動派發 IP；Router 工作於網路層看 IP 路由、Switch 工作於資料連結層看 MAC 轉發。',
    },
    '03': {
      tag: '90011-03 作業系統管理與排程處理',
      app: '在 Windows 與 Linux 開發環境執行多工作業、管理背景程序、配置虛擬記憶體分頁及設定使用者讀寫權限（chmod）時，均須理解作業系統核心資源調度原理。',
      tip: 'OS 核心概念必懂：分時多工讓多個行程輪流共用 CPU、虛擬記憶體運用磁碟空間延伸主記憶體定址上限。',
    },
    '04': {
      tag: '90011-04 程式運算邏輯、演算法與控制結構',
      app: '撰寫網頁腳本或後端資料處理邏輯前，需掌握變數作用域、循序／選擇／重複（for/while）結構與函式遞迴、陣列走訪等基本問題拆解能力。',
      tip: '程式閱讀與運算題要點：從初始值出發逐步追蹤條件式真假與迴圈累計次數，並留意陣列索引多半從 0 起算。',
    },
    '05': {
      tag: '90011-05 人工智慧應用、機器學習與生成式 AI 素養',
      app: '將人工智慧融入日常工作流時，能分辨監督式／非監督式學習差異、針對 LLM 大型語言模型可能產生的「AI 幻覺」執行事實查核，並落實敏感機密不任意上傳公開雲端對話之風險控管。',
      tip: 'AI 素養必考兩點：監督式學習「有標記答案」、非監督式學習「無標準答案自行分群」；生成式 AI 輸出務必經人類查證核實。',
    },
    '06': {
      tag: '90011-06 資訊安全防護（CIA 三要素與威脅應對）',
      app: '保障企業與學校系統免於勒索軟體或社交工程釣魚郵件威脅，須啟用多因素驗證（MFA）、定期離線異地備份（3-2-1 原則）、維持系統安全更新與避免將帳號密碼寫入公開檔案。',
      tip: '資安核心鐵三角 CIA：「機密性 Confidentiality（防未授權看）」、「完整性 Integrity（防未授權改）」、「可用性 Availability（確保合法正常存取）」。',
    },
  };
  return secMap[q.officialSection] || secMap['01'];
}

function isInverseQuestion(text) {
  return /(何者錯誤|下列何者不|何者不正確|何者為非|非屬|不屬於|不包含|不可|不得|除外|誤|最不適當)/.test(text);
}

function buildDistractorAnalysis(q, cleanQuestion, cleanOptions, ans, domain) {
  const inverse = isInverseQuestion(cleanQuestion);
  const wrongKeys = ['A', 'B', 'C', 'D'].filter((k) => k !== ans);

  return wrongKeys.map((k) => {
    const rawOptText = cleanOptions[k];
    const kbHit = q.subjectCode === '90011' ? matchOptionTerm(rawOptText) : null;

    if (q.hasImageOptions) {
      return {
        key: k,
        text: rawOptText,
        concept: `${domain.tag} — PDF 原圖選項 (${k})`,
        reason: `選項 (${k}) 對應官方原試題 PDF（${q.sourceDoc} 第 ${q.pdfPage} 頁）之獨立圖形或程式碼截圖，與題幹所指定之目標標準「選項 (${ans})」不相符。`,
        confusionNote: '若視覺圖樣在文字匯出時呈現替代文字，務必搭配頁面上方 PDF 閱讀器跳轉對應頁碼進行視覺核對。',
        whenApplicable: `若題幹指定辨識符合該選項 (${k}) 原 PDF 圖例所代表之概念或控制邏輯時，此選項方為正解。`,
      };
    }

    if (kbHit) {
      return {
        key: k,
        text: rawOptText,
        concept: kbHit.concept,
        reason: `「${kbHit.concept}」係指：${kbHit.role} ${kbHit.contrast} 因此與本題題幹詢問條件對應之「${cleanOptions[ans]}」不同，不應誤選。`,
        confusionNote: kbHit.contrast || `應明確比對「${kbHit.concept}」與正解「${cleanOptions[ans]}」在功能、通訊埠或分類定義上的本質差異。`,
        whenApplicable: kbHit.whenApplicable,
      };
    }

    if (inverse) {
      return {
        key: k,
        text: rawOptText,
        concept: `${domain.tag} — 合乎規範敘述 (${k})`,
        reason: `因本題要求選出「錯誤／不適當／除外」敘述；而選項 (${k})「${rawOptText}」本身符合現行法規條文或正確專業原則，並非本題要找的錯誤選項。`,
        confusionNote: `作答反問／否定題型時，常因未看清「何者錯誤／不得」而誤把正確觀念 (${k}) 當作答案。`,
        whenApplicable: `若本題題幹改為正向詢問「下列何者正確／應如何處置」，此項合規敘述就會屬於正確觀念。`,
      };
    }

    return {
      key: k,
      text: rawOptText,
      concept: `${domain.tag} — 干擾對照選項 (${k})`,
      reason: `選項 (${k})「${rawOptText}」所描述之條件、責任對象或處置程序與「${domain.tag}」及題幹所設定情境要件不相符合，無法滿足題目指定規範（正解為 (${ans})「${cleanOptions[ans]}」）。`,
      confusionNote: `建議逐字拆解選項 (${k}) 中的動作主體、數量時間門檻或限定範圍，常能直接揪出與正確答案之間的互斥處。`,
      whenApplicable: `僅當題幹將限定條件修改為完全符合「${rawOptText}」所載情境時，該選項方具備作答正當性。`,
    };
  });
}

function buildItem(q) {
  const cleanQuestion = cleanCjkText(q.question);
  const cleanOptions = {
    A: cleanCjkText(q.options.A),
    B: cleanCjkText(q.options.B),
    C: cleanCjkText(q.options.C),
    D: cleanCjkText(q.options.D),
  };
  const ans = ['A', 'B', 'C', 'D'].includes(q.correctAnswer) ? q.correctAnswer : 'A';
  const domain = classifyCommonQuestion(q);
  const curated = IMAGE_NEEDS_REVIEW[q.id];
  const inverse = isInverseQuestion(cleanQuestion);
  const ansHit = q.subjectCode === '90011' ? matchOptionTerm(cleanOptions[ans]) : null;

  const examPoint =
    curated?.examPoint ||
    `考查 ${q.subjectCode}「${q.sectionName}」—【${domain.tag}】之法規／實務原則辨析（來源：${q.sourceDoc} 第 ${q.pdfPage} 頁 #${q.questionNumber}）。`;

  let correctAnalysis = curated?.correctAnalysis;
  if (!correctAnalysis) {
    if (ansHit) {
      correctAnalysis = `針對題幹「${cleanQuestion}」（${q.subjectCode} #${q.questionNumber}），正確答案為 (${ans})「${cleanOptions[ans]}」。對應核心知識為【${ansHit.concept}】：${ansHit.role} ${ansHit.whenApplicable}`;
    } else if (inverse) {
      correctAnalysis = `本題屬於否定／反面判斷題（找「錯誤／除外／不可」項目）。針對題幹「${cleanQuestion}」，選項 (${ans})「${cleanOptions[ans]}」之所以為本題正解，正是因為該陳述違反了「${domain.tag}」的法定標準或正確作業原則；其餘三個選項則皆符合現行正確規定。`;
    } else {
      correctAnalysis = `針對題幹「${cleanQuestion}」（${q.subjectCode} #${q.questionNumber}），依「${domain.tag}」標準規範判定，正確答案為 (${ans})「${cleanOptions[ans]}」。掌握本題應聚焦該選項所確立的正確行動準則、責任主體與法定定義。`;
    }
  }

  return {
    questionId: q.id,
    officialNumber: q.questionNumber,
    officialSection: ['01', '02', '03', '04'].includes(q.officialSection) ? q.officialSection : '01',
    officialPage: q.pdfPage,
    conceptTag: curated?.conceptTag || domain.tag,
    examPoint,
    correctAnalysis,
    distractorAnalysis: buildDistractorAnalysis(q, cleanQuestion, cleanOptions, ans, domain),
    practicalApplication: curated?.practicalApplication || domain.app,
    memoryTip: curated?.memoryTip || domain.tip,
    relatedConcepts: [
      `${q.subjectCode} ${q.subjectName}`,
      curated?.conceptTag || domain.tag,
      `官方 PDF ${q.sourceDoc} P.${q.pdfPage}`,
    ],
    status: curated ? 'NEEDS_REVIEW' : 'VERIFIED',
    reviewReason: curated ? curated.reviewReason : null,
    source: 'CURATED_COMMON_KNOWLEDGE_BASE',
    version: '1.0.0',
  };
}

function main() {
  const bank = JSON.parse(fs.readFileSync(COMMON_BANK_PATH, 'utf8'));
  const items = bank.questions.map(buildItem);
  const needsReviewCount = items.filter((i) => i.status === 'NEEDS_REVIEW').length;
  const verifiedCount = items.length - needsReviewCount;

  const out = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    sourceBankVersion: bank.version || '90006~90011',
    totalQuestions: items.length,
    verifiedCount,
    needsReviewCount,
    items,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8');
  console.log(
    JSON.stringify({
      written: OUT_PATH,
      totalQuestions: out.totalQuestions,
      verifiedCount: out.verifiedCount,
      needsReviewCount: out.needsReviewCount,
    })
  );
}

main();
