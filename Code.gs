/**
 * Google Apps Script 後端程式碼 (請貼入 Apps Script 編輯器並發佈為「網頁應用程式」)
 * 權限設定：執行身分為「我」，誰可以存取為「所有人」
 */

const SHEET_NAME_QUESTIONS = '題目';
const SHEET_NAME_ANSWERS = '回答';

function doGet(e) {
  const reqType = e.parameter.type;
  
  // 取得題目清單
  if (reqType === 'questions') {
    const count = parseInt(e.parameter.count) || 5;
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME_QUESTIONS);
    const data = sheet.getDataRange().getValues();
    
    // 假設第一行是標題: 題號, 題目, A, B, C, D, 解答
    const headers = data[0];
    let questions = data.slice(1).map(row => ({
      id: row[0],
      text: row[1],
      options: { A: row[2], B: row[3], C: row[4], D: row[5] },
      answer: row[6] // 僅在後端保存用，不回傳給前端
    }));
    
    // 隨機打亂並取前 N 題
    questions.sort(() => Math.random() - 0.5);
    const selected = questions.slice(0, count);
    
    // 將解答從回傳資料中剔除
    const sanitized = selected.map(q => ({
      id: q.id,
      text: q.text,
      options: q.options
    }));
    
    return ContentService.createTextOutput(JSON.stringify(sanitized)).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput("Invalid Request");
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const userId = data.userId;
    const answers = data.answers; // 格式: [{ id: 1, ans: 'A' }, ...]
    const threshold = parseInt(data.threshold) || 1;
    
    // 1. 計算分數
    const qSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME_QUESTIONS);
    const qData = qSheet.getDataRange().getValues();
    const answerMap = {};
    for (let i = 1; i < qData.length; i++) {
        answerMap[qData[i][0]] = qData[i][6]; // id -> 解答
    }
    
    let correctCount = 0;
    answers.forEach(a => {
      if (answerMap[a.id] === a.ans) correctCount++;
    });
    const isPassed = correctCount >= threshold;
    const timestamp = new Date();

    // 2. 寫入或更新記錄
    const aSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME_ANSWERS);
    let aData = aSheet.getDataRange().getValues();
    
    // 如果回答工作表為空，先建立標題
    if (aData.length === 0 || !aData[0][0]) {
      aSheet.appendRow(['ID', '闖關次數', '總分', '最高分', '第一次通關分數', '花了幾次通關', '最近遊玩時間']);
      aData = aSheet.getDataRange().getValues();
    }
    
    let userRowIndex = -1;
    for (let i = 1; i < aData.length; i++) {
      if (String(aData[i][0]) === String(userId)) {
        userRowIndex = i + 1; // Google Sheet 回傳 index 是 0-based，加 1 對應 Row 加上表頭
        break;
      }
    }
    
    if (userRowIndex > -1) {
      // 玩家已存在，進行更新
      const row = aData[userRowIndex - 1];
      let attempts = (Number(row[1]) || 0) + 1;
      let totalScore = (Number(row[2]) || 0) + correctCount;
      let maxScore = Math.max(Number(row[3]) || 0, correctCount);
      let firstPassScore = row[4];
      let attemptsToPass = row[5];
      
      if (isPassed && !firstPassScore) {
        firstPassScore = correctCount;
        attemptsToPass = attempts;
      }
      
      aSheet.getRange(userRowIndex, 2, 1, 6).setValues([[attempts, totalScore, maxScore, firstPassScore || '', attemptsToPass || '', timestamp]]);
    } else {
      // 新玩家，新增一列
      let firstPassScore = isPassed ? correctCount : '';
      let attemptsToPass = isPassed ? 1 : '';
      aSheet.appendRow([userId, 1, correctCount, correctCount, firstPassScore, attemptsToPass, timestamp]);
    }
    
    // CORS Header (Google Apps Script 自動處理 GET/POST CORS)
    return ContentService.createTextOutput(JSON.stringify({ 
      success: true, 
      score: correctCount,
      passed: isPassed
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}
