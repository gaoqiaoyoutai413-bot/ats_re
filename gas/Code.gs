/**
 * ATS Backend API (Google Apps Script)
 *
 * Script Properties Required:
 * - SERVICE_ACCOUNT_EMAIL: JSONキーの client_email
 * - SERVICE_ACCOUNT_PRIVATE_KEY: JSONキーの private_key
 */

const APPLICANTS_SHEET_NAME = 'Applicants';
const STAFF_SHEET_NAME = 'Staff';
const KPI_SHEET_NAME = 'KPI';
const TEAMS_SHEET_NAME = 'Teams';
const MEMBERS_SHEET_NAME = 'Members';

// ─── 設定の取得 ─────────────────
const APP_NAME = getProperty('APP_NAME') || 'ATS';
const DEFAULT_TEAM_NAMES = (getProperty('DEFAULT_TEAM_NAMES') || 'チームA,チームB,チームC,チームD,チームE').split(',').map(s => s.trim());

// ─── ステータス・フェーズ定義（GAS側でも共通化） ─────────────────
const STATUS_GROUPS = {
  PHASE_B: ['最終合格', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
  AFTER_1ST_PASS: ['最終面接調整中', '最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
  FINAL_RES: ['最終面接調整中', '最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
  FINAL_INTERVIEW: ['最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前']
};

// ─────────────────────────────────────────────────────────────
// エントリーポイント
// ─────────────────────────────────────────────────────────────

function doGet(e) {
  if (e && e.parameter && e.parameter.action) {
    return handleAction(e.parameter.action, e.parameter);
  }
  return ContentService.createTextOutput(JSON.stringify({ status: 'ATS API is running ✅', version: '2.0' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    // Slackからのインタラクティブ操作 (application/x-www-form-urlencoded)
    if (e.parameter && e.parameter.payload) {
      Logger.log('[doPost] Slack interaction received');
      return handleSlackInteraction(JSON.parse(e.parameter.payload));
    }

    // 通常のJSONリクエスト (application/json)
    const params = JSON.parse(e.postData.contents);
    Logger.log('[doPost] action=' + params.action + ' params=' + JSON.stringify(params));
    return handleAction(params.action, params);
  } catch (error) {
    Logger.log('[doPost] parse error: ' + error.toString());
    return jsonResponse({ error: error.toString() });
  }
}

function handleAction(action, params) {
  try {
    Logger.log('[handleAction] action=' + action);
    switch (action) {
      case 'setup':
        setup();
        return jsonResponse({ status: 'setup complete' });
      case 'create_applicant':
        const res = createApplicant(params.applicant);
        syncKpiSheet(); // 作成時にKPI更新
        return jsonResponse(res);
      case 'get_slots':
        return jsonResponse(getFreeBusySlots(params.emails, params.timeMin, params.timeMax));
      case 'book_event':
        const bookRes = bookEvent(
          params.applicant_id,
          params.assignee_email,
          params.startTime,
          params.endTime,
          typeof params.applicant_info === 'string'
            ? JSON.parse(params.applicant_info)
            : params.applicant_info,
          params.interview_type || 'first',  // 'first' or 'final'
          params.admin_email
        );
        syncKpiSheet(); // 予約時（ステータス変更時）にKPI更新
        return jsonResponse(bookRes);
      case 'get_applicants':
        return jsonResponse({ applicants: getApplicants(), kpiGoals: getKpiGoals() });
      case 'get_staff':
        return jsonResponse(getStaff());
      case 'get_members':
        return jsonResponse({ teams: getMembers() });
      case 'get_ad_media_report':
        return jsonResponse(getAdMediaReport());
      case 'update_applicant':
        const updateRes = updateApplicant(params.applicant_id, params.data);
        syncKpiSheet(); // 更新時にKPI更新
        return jsonResponse(updateRes);
      case 'sync_kpi':
        return jsonResponse({ status: 'success', data: syncKpiSheet() });
      case 'set_kpi_goals':
        return jsonResponse(setKpiGoals(params.monthStr, params.goals));
      case 'start_onboarding':
        return jsonResponse(startOnboarding(params.applicant_id, params.admin_email, params.admin_slack_id));
      case 'send_rejection_email':
        return jsonResponse(sendRejectionEmail(params.applicant_id));
      case 'schedule_rejection_email':
        return jsonResponse(scheduleRejectionEmail(params.applicant_id));
      case 'send_no_show_check_request':
        return jsonResponse(sendNoShowCheckRequestByApplicantId(params.applicant_id, params.interview_type));
      case 'get_reschedule_links':
        return jsonResponse(getRescheduleLinks(params.applicant_id));
      case 'notify_final_interview':
        return jsonResponse(notifyFinalInterview(params.applicant_id, params.final_links, params.channel_id));
      case 'debug':
        return jsonResponse(debugInfo(params.assignee_email));
      case 'debug_kpi':
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const kpiSheet = ss.getSheetByName(KPI_SHEET_NAME);
        return jsonResponse(kpiSheet ? kpiSheet.getDataRange().getValues() : { error: "No KPI sheet" });
      default:
        return jsonResponse({ error: 'Unknown action: ' + action });
    }
  } catch (error) {
    Logger.log('[handleAction] error: ' + error.toString() + '\n' + error.stack);
    return jsonResponse({ error: error.toString(), stack: error.stack });
  }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ─────────────────────────────────────────────────────────────
// デバッグ・診断用（GASエディタから直接実行可能）
// ─────────────────────────────────────────────────────────────

/**
 * GASエディタから直接実行して動作確認できるテスト関数
 * 実行後、ログ（Ctrl+Enter）で結果を確認してください
 */
// testCalendarAccess 関数は機密情報を含む可能性があるため削除されました。
// 動作確認には ScriptProperties を設定した上で別途テスト用関数を作成してください。

/**
 * ⚠️ Admin SDK の承認（権限許可）を強制的に引き起こすための関数
 * これを GASエディタで選択して「実行」してください。
 */
function testAdminAuth() {
  Logger.log('Workspace の権限確認を開始します...');
  try {
    // 権限を引き出すためのダミー呼び出し
    getAdminDirectoryUsers_().get('dummy@example.com');
  } catch (e) {
    Logger.log('権限チェック完了（このエラーは正常です）: ' + e.message);
  }
  Logger.log('承認が完了していれば成功です！');
}

function debugAdminDirectoryService() {
  try {
    var info = {
      adminDirectoryType: typeof AdminDirectory,
      hasAdminDirectory: typeof AdminDirectory !== 'undefined' && !!AdminDirectory,
      hasUsersObject: typeof AdminDirectory !== 'undefined' && !!AdminDirectory && !!AdminDirectory.Users,
      adminDirectoryKeys: [],
      usersKeys: []
    };

    if (info.hasAdminDirectory) {
      info.adminDirectoryKeys = Object.keys(AdminDirectory);
    }

    if (info.hasUsersObject) {
      info.usersKeys = Object.keys(AdminDirectory.Users);
    }

    Logger.log('[debugAdminDirectoryService] ' + JSON.stringify(info));
    return info;
  } catch (e) {
    Logger.log('[debugAdminDirectoryService][ERROR] ' + e.message);
    throw e;
  }
}

function testStartOnboarding() {
  var applicantId = 'APP-1775910327467';
  var adminEmail = getProperty('ADMIN_EMAIL') || 'admin@example.com';
  Logger.log('[TEST] testStartOnboarding applicantId=' + applicantId + ' adminEmail=' + adminEmail);
  return startOnboarding(applicantId, adminEmail, null);
}

/**
 * Script Properties の設定確認
 */
function checkScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  const saEmail = props.getProperty('SERVICE_ACCOUNT_EMAIL');
  const saKey = props.getProperty('SERVICE_ACCOUNT_PRIVATE_KEY');
  const interviewerEmails = props.getProperty('INTERVIEWER_EMAILS');

  Logger.log('=== Script Properties 確認 ===');
  Logger.log('SERVICE_ACCOUNT_EMAIL: ' + (saEmail ? '✅ 設定済み (' + saEmail + ')' : '❌ 未設定'));
  Logger.log('SERVICE_ACCOUNT_PRIVATE_KEY: ' + (saKey ? '✅ 設定済み (' + saKey.length + '文字)' : '❌ 未設定'));
  Logger.log('INTERVIEWER_EMAILS: ' + (interviewerEmails ? '✅ 設定済み (' + interviewerEmails + ')' : '❌ 未設定'));

  if (saKey) {
    const hasBegin = saKey.includes('-----BEGIN PRIVATE KEY-----');
    const hasEnd = saKey.includes('-----END PRIVATE KEY-----');
    const hasNewline = saKey.includes('\n');
    const hasDoubleEscaped = saKey.includes('\\n');
    Logger.log('  - BEGIN PRIVATE KEY ヘッダー: ' + (hasBegin ? '✅' : '❌ なし'));
    Logger.log('  - END PRIVATE KEY フッター: ' + (hasEnd ? '✅' : '❌ なし'));
    Logger.log('  - 改行文字(\\n): ' + (hasNewline ? '✅ 含む' : '❌ 含まない'));
    Logger.log('  - \\\\n（二重エスケープ）: ' + (hasDoubleEscaped ? '⚠️ 含む → cleanupProperties() を実行してください' : '✅ 問題なし'));
  }
}

/**
 * API経由でのデバッグ情報返却
 */
function debugInfo(assigneeEmail) {
  const props = PropertiesService.getScriptProperties();
  const saEmail = props.getProperty('SERVICE_ACCOUNT_EMAIL');
  const saKey = props.getProperty('SERVICE_ACCOUNT_PRIVATE_KEY');
  const interviewerEmails = props.getProperty('INTERVIEWER_EMAILS');

  const info = {
    service_account_configured: !!(saEmail && saKey),
    service_account_email: saEmail || '未設定',
    private_key_length: saKey ? saKey.length : 0,
    private_key_has_begin: saKey ? saKey.includes('-----BEGIN PRIVATE KEY-----') : false,
    private_key_has_newline: saKey ? saKey.includes('\n') : false,
    private_key_double_escaped: saKey ? saKey.includes('\\n') : false,
    interviewer_emails: interviewerEmails || '未設定',
    assignee_email: assigneeEmail || '未指定',
    timestamp: new Date().toISOString(),
  };

  if (assigneeEmail && saEmail && saKey) {
    try {
      const token = getAccessToken(assigneeEmail);
      info.token_test = '✅ 成功';
      info.token_prefix = token.substring(0, 20) + '...';
    } catch (e) {
      info.token_test = '❌ 失敗: ' + e.message;
    }
  }

  return info;
}

// ─────────────────────────────────────────────────────────────
// スプレッドシート操作
// ─────────────────────────────────────────────────────────────

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getAdMediaReport() {
  var spreadsheetId = getProperty('AD_MEDIA_SPREADSHEET_ID');
  var sheetName = getProperty('AD_MEDIA_SHEET_NAME') || '';
  if (!spreadsheetId) {
    throw new Error('AD_MEDIA_SPREADSHEET_ID が未設定です。Script Properties に設定してください。');
  }

  var ss = SpreadsheetApp.openById(spreadsheetId);
  var sheet = null;
  if (!sheetName) {
    sheet = ss.getSheets()[0];
  } else {
    // 1) 完全一致
    sheet = ss.getSheetByName(sheetName);
    // 2) 前後空白を除去して一致（半角/全角スペース）
    if (!sheet) {
      var target = String(sheetName).replace(/^[\s　]+|[\s　]+$/g, '');
      var sheets = ss.getSheets();
      for (var si = 0; si < sheets.length; si++) {
        var cand = String(sheets[si].getName()).replace(/^[\s　]+|[\s　]+$/g, '');
        if (cand === target) {
          sheet = sheets[si];
          break;
        }
      }
    }
    // 3) それでも見つからない場合は空白無視で一致
    if (!sheet) {
      var targetNoSpace = String(sheetName).replace(/[\s　]/g, '');
      var sheets2 = ss.getSheets();
      for (var sj = 0; sj < sheets2.length; sj++) {
        var candNoSpace = String(sheets2[sj].getName()).replace(/[\s　]/g, '');
        if (candNoSpace === targetNoSpace) {
          sheet = sheets2[sj];
          break;
        }
      }
    }
  }
  if (!sheet) {
    var available = ss.getSheets().map(function(s) { return s.getName(); }).join(', ');
    throw new Error('指定シートが見つかりません: ' + sheetName + ' / 利用可能: ' + available);
  }

  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return { rows: [], source: { spreadsheetId: spreadsheetId, sheetName: sheet.getName(), fetchedAt: new Date().toISOString() } };
  }

  // ヘッダー行を先頭5行から自動判定（B列開始やタイトル行混在に対応）
  function normalize(v) {
    return String(v || '').replace(/\s/g, '').replace(/　/g, '').trim().toLowerCase();
  }
  function looksLikeHeader(row) {
    var n = row.map(normalize);
    return n.indexOf('タイトル') !== -1 &&
      n.indexOf('地域') !== -1 &&
      (n.indexOf('一週間pv数') !== -1 || n.indexOf('1週間pv数') !== -1 || n.indexOf('weekly_pv') !== -1);
  }
  var headerRowIndex = 0;
  var maxScan = Math.min(5, values.length);
  for (var h = 0; h < maxScan; h++) {
    if (looksLikeHeader(values[h])) {
      headerRowIndex = h;
      break;
    }
  }

  var headers = values[headerRowIndex];
  var normHeaders = headers.map(function(h) {
    return normalize(h);
  });

  function findIndex(candidates) {
    for (var i = 0; i < candidates.length; i++) {
      var key = String(candidates[i]).replace(/\s/g, '').replace(/　/g, '').trim().toLowerCase();
      var idx = normHeaders.indexOf(key);
      if (idx !== -1) return idx;
    }
    return -1;
  }

  // A列に連番などが入っているケースに備え、ヘッダー名ベースで列を特定
  var idxTitle = findIndex(['タイトル', 'title']);
  var idxRegion = findIndex(['地域', 'region']);
  var idxJobType = findIndex(['職種', 'job_type']);
  var idxIndustry = findIndex(['業種', 'industry']);
  var idxStatus = findIndex(['ステータス', 'status']);
  var idxStartDate = findIndex(['募集開始日', '募集開始', '掲載開始日', 'start_date']);
  var idxCountDate = findIndex(['募集数計算日', '計測日', '集計日', 'count_date']);
  var idxWeeklyApps = findIndex(['一週間応募数', '1週間応募数', '7日応募数', 'weekly_applications']);
  var idxWeeklyPv = findIndex(['一週間pv数', '一週間PV数', '1週間pv数', '1週間PV数', '7日pv数', 'weekly_pv']);
  var idxWeeklySaves = findIndex(['一週間保存数', '1週間保存数', '7日保存数', 'weekly_saves']);

  function asNumber(v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return v;
    var cleaned = String(v).replace(/,/g, '').trim();
    var n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  function asDateString(v) {
    if (!v) return '';
    if (Object.prototype.toString.call(v) === '[object Date]') {
      return Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd');
    }
    return String(v);
  }

  var rows = [];
  for (var r = headerRowIndex + 1; r < values.length; r++) {
    var row = values[r];
    var title = idxTitle >= 0 ? String(row[idxTitle] || '').trim() : '';
    if (!title) continue; // タイトル空行はスキップ

    rows.push({
      title: title,
      region: idxRegion >= 0 ? String(row[idxRegion] || '').trim() : '',
      job_type: idxJobType >= 0 ? String(row[idxJobType] || '').trim() : '',
      industry: idxIndustry >= 0 ? String(row[idxIndustry] || '').trim() : '',
      status: idxStatus >= 0 ? String(row[idxStatus] || '').trim() : '',
      start_date: idxStartDate >= 0 ? asDateString(row[idxStartDate]) : '',
      count_date: idxCountDate >= 0 ? asDateString(row[idxCountDate]) : '',
      weekly_applications: idxWeeklyApps >= 0 ? asNumber(row[idxWeeklyApps]) : 0,
      weekly_pv: idxWeeklyPv >= 0 ? asNumber(row[idxWeeklyPv]) : 0,
      weekly_saves: idxWeeklySaves >= 0 ? asNumber(row[idxWeeklySaves]) : 0
    });
  }

  return {
    rows: rows,
    source: {
      spreadsheetId: spreadsheetId,
      sheetName: sheet.getName(),
      headerRow: headerRowIndex + 1,
      fetchedAt: new Date().toISOString()
    }
  };
}

function createApplicant(applicant) {
  const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  const allValues = sheet.getDataRange().getValues();
  const headers = allValues[0] || [];
  const colIndex = {};
  headers.forEach((h, i) => { colIndex[String(h || '').trim()] = i; });

  const id = 'APP-' + new Date().getTime();
  const name = String(applicant.name || '').trim();
  const phase1Statuses = ['1次面接調整中', '1次面接待ち', '最終面接調整中', '最終面接待ち', '最終合格', 'New', ''];

  // 同名かつPhase1(選考中)が存在する場合は上書き更新
  for (let i = 1; i < allValues.length; i++) {
    const rowName = String(allValues[i][colIndex['name']] || '').trim();
    const rowStatus = String(allValues[i][colIndex['status']] || '').trim();
    if (rowName === name && phase1Statuses.includes(rowStatus)) {
      const rowNum = i + 1;
      const updates = {
        'created_at': new Date(),
        'name': applicant.name,
        'roman_alphabet': applicant.roman_alphabet || '',
        'email': applicant.email,
        'phone': applicant.phone || '',
        'region': applicant.region || '',
        'recruiting_channel': applicant.recruiting_channel || '',
        'referrer_name': applicant.referrer_name || '',
        'status': '1次面接調整中',
        'assignee_email': applicant.assignee_email || '',
        'interview_date': '',
        'meet_url': '',
        'event_id': '',
        'final_assignee_email': '',
        'final_interview_date': '',
        'final_meet_url': '',
        'final_event_id': ''
      };

      let updatedCount = 0;
      for (const [key, value] of Object.entries(updates)) {
        if (colIndex[key] !== undefined) {
          sheet.getRange(rowNum, colIndex[key] + 1).setValue(value);
          updatedCount++;
        }
      }
      SpreadsheetApp.flush();
      Logger.log('[createApplicant] duplicate in phase1 overwritten row=' + rowNum + ' name=' + name);
      const existingId = colIndex['id'] !== undefined ? String(allValues[i][colIndex['id']] || '').trim() : '';
      return { id: existingId || id, status: 'overwritten', row: rowNum, updatedCount };
    }
  }

  const newRow = new Array(headers.length).fill('');
  const rowData = {
    created_at: new Date(),
    id: id,
    name: applicant.name,
    roman_alphabet: applicant.roman_alphabet || '',
    email: applicant.email,
    phone: applicant.phone || '',
    region: applicant.region || '',
    recruiting_channel: applicant.recruiting_channel || '',
    referrer_name: applicant.referrer_name || '',
    status: '1次面接調整中',
    assignee_email: applicant.assignee_email || '',
    interview_date: '',
    meet_url: '',
    event_id: ''
  };
  Object.keys(rowData).forEach(function(key) {
    if (colIndex[key] !== undefined) {
      newRow[colIndex[key]] = rowData[key];
    }
  });
  sheet.appendRow(newRow);
  return { id, status: 'success' };
}

function getApplicants() {
  const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません。setup() を実行してください。');
  const data = sheet.getDataRange().getValues();
  const headers = data.shift();

  // interview_date が入っていて status が「New」「1次面接調整中」のものは
  // 「1次面接待ち」に自動補正する（スプレッドシートも同時に更新）
  // final_interview_date が入っていて status が「最終面接調整中」のものは「最終面接待ち」に自動補正
  const statusColIdx         = headers.indexOf('status');
  const interviewColIdx      = headers.indexOf('interview_date');
  const finalInterviewColIdx = headers.indexOf('final_interview_date');

  return data.map((row, rowIndex) => {
    const obj = {};
    headers.forEach((h, i) => { 
      let key = String(h || '').trim();
      // 前方互換性・日本語対応のためのマッピング
      if (key === '採用媒体' || key === 'recruiting channel') key = 'recruiting_channel';
      obj[key] = row[i]; 
    });

    const currentStatus = statusColIdx >= 0 ? String(row[statusColIdx] || '').trim() : '';

    // 1次面接: interview_date ありかつ まだ早段階なら「1次面接待ち」に
    const hasInterviewDate = interviewColIdx >= 0 && row[interviewColIdx] && String(row[interviewColIdx]).trim() !== '';
    if (hasInterviewDate && ['New', '1次面接調整中', ''].includes(currentStatus)) {
      sheet.getRange(rowIndex + 2, statusColIdx + 1).setValue('1次面接待ち');
      obj['status'] = '1次面接待ち';
      Logger.log('[getApplicants] auto 1次面接待ち for id=' + obj['id']);
    }

    // 最終面接: final_interview_date ありかつ 最終面接調整中なら「最終面接待ち」に
    const updatedStatus = String(obj['status'] || '').trim();
    const hasFinalDate  = finalInterviewColIdx >= 0 && row[finalInterviewColIdx] && String(row[finalInterviewColIdx]).trim() !== '';
    if (hasFinalDate && updatedStatus === '最終面接調整中') {
      sheet.getRange(rowIndex + 2, statusColIdx + 1).setValue('最終面接待ち');
      obj['status'] = '最終面接待ち';
      Logger.log('[getApplicants] auto 最終面接待ち for id=' + obj['id']);
    }

    return obj;
  });
}

function getStaff() {
  const sheet = getSpreadsheet().getSheetByName(STAFF_SHEET_NAME);
  if (!sheet) throw new Error('Staff シートが見つかりません。setup() を実行してください。');
  const data = sheet.getDataRange().getValues();
  const headers = data.shift();
  return data.map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function getMembers() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(MEMBERS_SHEET_NAME) || ss.getSheetByName('members');
  if (!sheet) {
    var allSheets = ss.getSheets();
    for (var i = 0; i < allSheets.length; i++) {
      if (String(allSheets[i].getName() || '').trim().toLowerCase() === 'members') {
        sheet = allSheets[i];
        break;
      }
    }
  }
  if (!sheet) {
    throw new Error('Members シートが見つかりません。シート名を "Members"（または "members"）にしてください。');
  }

  var data = sheet.getDataRange().getValues();
  if (data.length === 0) return [];

  function normalizeCell_(v) {
    return String(v || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  }

  function detectRole_(s) {
    if (!s) return '';
    if (s.indexOf('副') !== -1 && s.indexOf('リーダ') !== -1) return 'subLeader';
    if (s.indexOf('リーダ') !== -1) return 'leader';
    if (s.indexOf('メンバー') !== -1) return 'member';
    return '';
  }

  function splitNames_(text) {
    if (!text) return [];
    var out = [];
    var parts = String(text).split(/[、,\/\n]/);
    for (var i = 0; i < parts.length; i++) {
      var name = String(parts[i] || '').trim();
      if (name) out.push(name);
    }
    return out;
  }

  function extractNames_(cells) {
    var out = [];
    for (var i = 0; i < cells.length; i++) {
      var v = normalizeCell_(cells[i]);
      if (!v) continue;
      var names = splitNames_(v);
      for (var p = 0; p < names.length; p++) {
        out.push(names[p]);
      }
    }
    return out;
  }

  function ensureTeam_(teamMap, teamOrder, teamName) {
    if (!teamMap[teamName]) {
      teamMap[teamName] = {
        teamName: teamName,
        leader: '',
        subLeader: '',
        members: []
      };
      teamOrder.push(teamName);
    }
    return teamMap[teamName];
  }

  function pushByRole_(teamObj, role, names) {
    if (!names || names.length === 0) return;
    if (role === 'leader') {
      teamObj.leader = names[0];
      return;
    }
    if (role === 'subLeader') {
      teamObj.subLeader = names[0];
      return;
    }
    for (var i = 0; i < names.length; i++) {
      if (teamObj.members.indexOf(names[i]) === -1) teamObj.members.push(names[i]);
    }
  }

  function parseColumnLayout_(rows) {
    var map = {};
    var order = [];
    var maxCols = 0;
    for (var r = 0; r < rows.length; r++) {
      if (rows[r].length > maxCols) maxCols = rows[r].length;
    }

    for (var c = 0; c < maxCols; c++) {
      var teamName = normalizeCell_(rows[0] && rows[0][c]);
      if (!teamName) continue;
      if (teamName === 'チーム名' || /^team\s*name$/i.test(teamName)) continue;
      if (detectRole_(teamName)) continue;

      var teamObj = ensureTeam_(map, order, teamName);
      var mode = '';

      for (var rr = 1; rr < rows.length; rr++) {
        var cell = normalizeCell_(rows[rr][c]);
        if (!cell) continue;

        var role = detectRole_(cell);
        if (role) {
          mode = role === 'member' ? 'member' : role;

          // 「リーダー：山田」のようにラベルと値が同居するケースを処理
          var stripped = normalizeCell_(cell.replace(/^(副?\s*リーダー|メンバー)\s*[:：]?\s*/g, ''));
          if (stripped && stripped !== cell) {
            var embeddedNames = splitNames_(stripped);
            if (embeddedNames.length > 0) pushByRole_(teamObj, mode, embeddedNames);
          }
          continue;
        }

        var inferredRole = mode;
        if (!inferredRole) {
          if (rr === 1 && !teamObj.leader) inferredRole = 'leader';
          else if (rr === 2 && !teamObj.subLeader) inferredRole = 'subLeader';
          else inferredRole = 'member';
        }
        pushByRole_(teamObj, inferredRole, splitNames_(cell));
      }
    }

    return { map: map, order: order };
  }

  function parseRowLayout_(rows) {
    var map = {};
    var order = [];
    var currentTeam = '';
    var currentRole = '';

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var colA = normalizeCell_(row[0]);
      var colB = normalizeCell_(row[1]);

      if (!colA && !colB) continue;

      if (colA && /^チーム/.test(colA)) {
        currentTeam = colA;
        ensureTeam_(map, order, currentTeam);
        currentRole = '';
        var roleOnB = detectRole_(colB);
        if (roleOnB) currentRole = roleOnB;
        continue;
      }

      if (!currentTeam) continue;
      var teamObj = ensureTeam_(map, order, currentTeam);

      var role = detectRole_(colA);
      if (role) {
        currentRole = role;
        pushByRole_(teamObj, role, extractNames_(row.slice(1)));
        continue;
      }

      if (!currentRole) continue;
      pushByRole_(teamObj, currentRole, extractNames_(row.slice(1)));
    }

    return { map: map, order: order };
  }

  function orderTeams_(teamMap, teamOrder) {
    var ordered = [];
    for (var i = 0; i < DEFAULT_TEAM_NAMES.length; i++) {
      if (teamMap[DEFAULT_TEAM_NAMES[i]]) ordered.push(teamMap[DEFAULT_TEAM_NAMES[i]]);
    }
    for (var j = 0; j < teamOrder.length; j++) {
      var t = teamOrder[j];
      if (DEFAULT_TEAM_NAMES.indexOf(t) === -1) ordered.push(teamMap[t]);
    }
    return ordered;
  }

  var parsedByColumn = parseColumnLayout_(data);
  var hasColumnTeams = parsedByColumn.order.length > 0;
  var parsed = hasColumnTeams ? parsedByColumn : parseRowLayout_(data);
  var ordered = orderTeams_(parsed.map, parsed.order);

  // 列レイアウト誤判定対策: 全チーム名が「リーダー/副リーダー/メンバー」になった場合は行レイアウトにフォールバック
  if (hasColumnTeams) {
    var invalidHeaderCount = 0;
    for (var k = 0; k < ordered.length; k++) {
      if (detectRole_(ordered[k].teamName)) invalidHeaderCount++;
    }
    if (ordered.length > 0 && invalidHeaderCount === ordered.length) {
      var fallback = parseRowLayout_(data);
      return orderTeams_(fallback.map, fallback.order);
    }
  }

  return ordered;
}

function updateApplicant(applicantId, data) {
  const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  const allValues = sheet.getDataRange().getValues();
  const headers = allValues[0]; // 1行目がヘッダー

  // ヘッダー名 → 列インデックス（0始まり）のマップを作成
  const colIndex = {};
  headers.forEach((h, i) => { colIndex[String(h).trim()] = i; });

  Logger.log('[updateApplicant] headers=' + JSON.stringify(headers));
  Logger.log('[updateApplicant] applicantId=' + applicantId + ' data=' + JSON.stringify(data));

  // IDが一致する行を検索
  const idCol = colIndex['id'];
  if (idCol === undefined) throw new Error('id 列が見つかりません');

  for (let i = 1; i < allValues.length; i++) {
    if (String(allValues[i][idCol]).trim() === String(applicantId).trim()) {
      const rowNum = i + 1; // シートは1始まり
      const previousStatus = colIndex['status'] !== undefined
        ? String(allValues[i][colIndex['status']] || '').trim()
        : '';
      const newStatus = data && data.status !== undefined && data.status !== null
        ? String(data.status).trim()
        : '';

      // ヘッダーに存在する列のみ更新（ハードコード廃止）
      const updates = {
        'status':           data.status,
        'motivation':       data.motivation,
        'grit':             data.grit,
        'client_aptitude':  data.client_aptitude,
        'intelligence_ai':  data.intelligence_ai,
        'vexum_fit':        data.vexum_fit,
        'attributes':       Array.isArray(data.attributes) ? JSON.stringify(data.attributes) : (data.attributes || ''),
        'notes':            data.notes,
        'name':             data.name,
        'email':            data.email,
        'phone':            data.phone,
        'university':       data.university,
        'graduate_year':    data.graduate_year,
        'grade':            data.grade,
        'recruiting_channel': data.recruiting_channel,
        'assigned_team':    data.assigned_team,
        'motivation_score':   data.motivation_score,
        'grit_score':         data.grit_score,
        'client_aptitude_score': data.client_aptitude_score,
        'intelligence_ai_score': data.intelligence_ai_score,
        'vexum_fit_score':    data.vexum_fit_score,
      };

      let updatedCount = 0;
      for (const [key, value] of Object.entries(updates)) {
        if (value !== undefined && value !== null && colIndex[key] !== undefined) {
          sheet.getRange(rowNum, colIndex[key] + 1).setValue(value);
          updatedCount++;
          Logger.log('[updateApplicant] set ' + key + '=' + value + ' at col ' + (colIndex[key] + 1));
        } else if (colIndex[key] === undefined) {
          Logger.log('[updateApplicant] WARNING: column "' + key + '" not found in headers');
        }
      }

      SpreadsheetApp.flush(); // 確実に書き込みを確定
      var transitionNotifications = null;
      var contractNotification = null;
      if (newStatus === '最終合格' && previousStatus !== '最終合格') {
        contractNotification = notifyContractRequestByApplicantId(applicantId, null);
      }
      var rejectionEmailSchedule = null;
      if (
        (newStatus === '1次不合格' || newStatus === '最終不合格') &&
        previousStatus !== newStatus
      ) {
        rejectionEmailSchedule = scheduleRejectionEmail(applicantId);
      }
      if (newStatus === '社員情報登録中' && previousStatus !== '社員情報登録中') {
        var scheduledCol = ensureApplicantColumn_(sheet, headers, 'team_assignment_scheduled_for');
        var scheduleAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        sheet.getRange(rowNum, scheduledCol + 1).setValue(scheduleAt);
        Logger.log('[updateApplicant] scheduled team assignment for ' + applicantId + ' at ' + scheduleAt.toISOString());
        
        transitionNotifications = notifyOnboardingTransitionByApplicantId_(applicantId, {
          assignedTeam: data.assigned_team || ''
        });
      }
      Logger.log('[updateApplicant] 完了: ' + updatedCount + ' 列を更新しました (row=' + rowNum + ')');
      return {
        status: 'updated',
        row: rowNum,
        updatedCount,
        transitionNotifications: transitionNotifications,
        contractNotification: contractNotification,
        rejectionEmailSchedule: rejectionEmailSchedule
      };
    }
  }

  Logger.log('[updateApplicant] ERROR: Applicant ID not found: ' + applicantId);
  throw new Error('Applicant ID not found: ' + applicantId);
}

// ─────────────────────────────────────────────────────────────
// カレンダー操作（ドメイン全体の委任）
// ─────────────────────────────────────────────────────────────

function getFreeBusySlots(emails, timeMin, timeMax) {
  Logger.log('[getFreeBusySlots] emails=' + JSON.stringify(emails));
  Logger.log('[getFreeBusySlots] timeMin=' + timeMin + ' timeMax=' + timeMax);

  if (!emails || emails.length === 0) {
    throw new Error('emails リストが空です。');
  }

  const results = {};

  emails.forEach(function(email) {
    try {
      const token = getAccessToken(email);

      // ─── 1. 通常の時間帯 FreeBusy 取得 ─────────────────────────
      const payload = { timeMin: timeMin, timeMax: timeMax, items: [{ id: email }] };
      Logger.log('[getFreeBusySlots] FreeBusy リクエスト: ' + email);

      const res = UrlFetchApp.fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      const rawText = res.getContentText();
      Logger.log('[getFreeBusySlots] FreeBusy レスポンス[' + email + ']: ' + rawText);

      const result = JSON.parse(rawText);
      if (result.error) {
        Logger.log('[getFreeBusySlots ERROR] APIエラー[' + email + ']: ' + result.error.message);
        // 失敗時は「全時間埋まり」扱い（空き期待できないため）
        results[email] = [{ start: timeMin, end: timeMax }];
        return;
      }

      const busySlots = (result.calendars[email] && result.calendars[email].busy) || [];
      Logger.log('[getFreeBusySlots] ' + email + ' FreeBusy件数=' + busySlots.length);

      // ─── 2. 終日イベントを Calendar Events API で取得 ──────────
      // freeBusy では終日イベントが返ってこないケースがあるため、
      // Events API で singleEvents=true かつ isAllDay フィルタをかけて追加取得する
      try {
        const eventsUrl = 'https://www.googleapis.com/calendar/v3/calendars/'
          + encodeURIComponent(email)
          + '/events?singleEvents=true&orderBy=startTime'
          + '&timeMin=' + encodeURIComponent(timeMin)
          + '&timeMax=' + encodeURIComponent(timeMax)
          + '&maxResults=2500';

        const eventsRes = UrlFetchApp.fetch(eventsUrl, {
          method: 'get',
          headers: { Authorization: 'Bearer ' + token },
          muteHttpExceptions: true
        });
        const eventsData = JSON.parse(eventsRes.getContentText());

        if (!eventsData.error && eventsData.items) {
          eventsData.items.forEach(function(ev) {
            // start.date が存在するもの = 終日イベント（start.dateTime は時間指定イベント）
            if (ev.start && ev.start.date && !ev.start.dateTime) {
              const dayStr = ev.start.date; // 例: "2026-02-24"
              const endDayStr = ev.end && ev.end.date ? ev.end.date : dayStr;

              // その日の 00:00:00 〜 24:00:00 JST (= UTC -9h) をbusyとして追加
              // start.date は日付文字列なので、YYYY-MM-DDT00:00:00+09:00 として扱う
              const startMs  = new Date(dayStr + 'T00:00:00+09:00').getTime();
              const endMs    = new Date(endDayStr + 'T00:00:00+09:00').getTime(); // 終日イベントのendは翌日

              busySlots.push({
                start: new Date(startMs).toISOString(),
                end:   new Date(endMs).toISOString()
              });
              Logger.log('[getFreeBusySlots] 終日イベント検出: ' + email + ' day=' + dayStr + '〜' + endDayStr + ' title=' + (ev.summary || '(無題)'));
            }
          });
        } else if (eventsData.error) {
          Logger.log('[getFreeBusySlots] Events API エラー[' + email + ']: ' + eventsData.error.message);
        }
      } catch (evErr) {
        // 終日イベント取得失敗は警告に留め、FreeBusyの結果は使う
        Logger.log('[getFreeBusySlots] 終日イベント取得失敗（無視）[' + email + ']: ' + evErr.toString());
      }

      results[email] = busySlots;
    } catch (e) {
      Logger.log('[getFreeBusySlots EXCEPTION] ' + email + ': ' + e.toString());
      // 例外時も「全時間埋まり」扱い
      results[email] = [{ start: timeMin, end: timeMax }];
    }
  });
  const stats = {};
  emails.forEach(e => stats[e] = 0);
  try {
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    const applicants = getApplicants();
    applicants.forEach(a => {
      // 1次面接担当者のみの回数をカウント
      if (a.assignee_email && stats[a.assignee_email] !== undefined && a.interview_date) {
        const d = new Date(a.interview_date);
        if (!isNaN(d.getTime()) && d >= oneMonthAgo) {
          stats[a.assignee_email]++;
        }
      }
    });
  } catch (e) {
    Logger.log('[getFreeBusySlots] 過去の面接回数取得失敗: ' + e);
  }

  Logger.log('[getFreeBusySlots] 完了: ' + JSON.stringify(results));
  return {
    interviewers: emails,
    busySlots: results,
    stats: stats
  };
}



function bookEvent(applicantId, assigneeEmail, startTime, endTime, applicantInfo, interviewType, adminEmail) {
  Logger.log('[bookEvent] applicantId=' + applicantId + ' assignee=' + assigneeEmail + ' type=' + interviewType);

  const isFinal = (interviewType === 'final');

  // 実時間とブロック時間
  const actualStart = new Date(startTime);
  const actualEnd = new Date(endTime);

  // 当日予約は禁止。翌日朝(09:00 JST)以降のみ予約可
  const tomorrowJst = Utilities.formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000), 'Asia/Tokyo', 'yyyy-MM-dd');
  const earliestJst = new Date(tomorrowJst + 'T09:00:00+09:00');
  if (actualStart.getTime() < earliestJst.getTime()) {
    throw new Error('当日の予約はできません。翌日の朝9:00以降の枠をご選択ください。');
  }

  const blockStart = new Date(actualStart.getTime() - 15 * 60000);
  const blockEnd = new Date(actualEnd.getTime() + 15 * 60000);

  // ─────────────────────────────────────────────────────────────
  // 【重要】最終バリデーション：予約作成の直前に再度空きを確認
  // ─────────────────────────────────────────────────────────────
  const checkToken = getAccessToken(assigneeEmail);
  const fbRes = UrlFetchApp.fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + checkToken },
    payload: JSON.stringify({ timeMin: blockStart.toISOString(), timeMax: blockEnd.toISOString(), items: [{ id: assigneeEmail }] }),
    muteHttpExceptions: true
  });
  const fbData = JSON.parse(fbRes.getContentText());
  const busySlots = (fbData.calendars && fbData.calendars[assigneeEmail] && fbData.calendars[assigneeEmail].busy) || [];
  
  if (busySlots.length > 0) {
    throw new Error('タッチの差でこの枠の予約が埋まってしまいました。別の日程を選択してください。');
  }

  const token = getAccessToken(assigneeEmail);
  const url = 'https://www.googleapis.com/calendar/v3/calendars/'
    + encodeURIComponent(assigneeEmail)
    + '/events?conferenceDataVersion=1&sendUpdates=all';

  const eventTitle = isFinal
    ? '【最終面接】' + applicantInfo.name + 'さん'
    : '【1次面接】' + applicantInfo.name + 'さん';

  // メインの面接イベント（応募者も招待）
  const event = {
    summary: eventTitle,
    description: '応募者: ' + applicantInfo.name + '\nEmail: ' + applicantInfo.email,
    start: { dateTime: startTime, timeZone: 'Asia/Tokyo' },
    end: { dateTime: endTime, timeZone: 'Asia/Tokyo' },
    attendees: [
      { email: assigneeEmail }
    ],
    conferenceData: {
      createRequest: {
        requestId: 'ats-' + Date.now(),
        conferenceSolutionKey: { type: 'hangoutsMeet' }
      }
    }
  };

  if (applicantInfo && applicantInfo.email) {
    event.attendees.push({ email: applicantInfo.email });
  }
  if (adminEmail) {
    event.attendees.push({ email: adminEmail });
  }

  Logger.log('[bookEvent] posting event: ' + eventTitle);
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(event),
    muteHttpExceptions: true
  });

  const result = JSON.parse(res.getContentText());
  Logger.log('[bookEvent] result: ' + JSON.stringify(result));

  if (result.error) {
    throw new Error('Calendar API Error [' + result.error.code + ']: ' + result.error.message
      + ' / errors: ' + JSON.stringify(result.error.errors));
  }


  // スプレッドシート更新（TEST- から始まるIDはスキップ）
  if (applicantId && !applicantId.startsWith('TEST-')) {
    const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const colIndex = {};
    headers.forEach((h, i) => { colIndex[String(h).trim()] = i; });

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][colIndex['id'] ?? 0]).trim() === String(applicantId).trim()) {
        const rowNum = i + 1;

        if (isFinal) {
          // 最終面接列（R列以降）に書き込む
          const newStatus = '最終面接待ち';
          const finalApplicantReminderCol = ensureApplicantColumn_(sheet, headers, 'final_interview_applicant_reminder_sent_at');
          const finalNoShowRequestCol = ensureApplicantColumn_(sheet, headers, 'final_no_show_request_sent_at');
          if (colIndex['status'] !== undefined)                sheet.getRange(rowNum, colIndex['status'] + 1).setValue(newStatus);
          if (colIndex['final_assignee_email'] !== undefined)  sheet.getRange(rowNum, colIndex['final_assignee_email'] + 1).setValue(assigneeEmail);
          if (colIndex['final_interview_date'] !== undefined)  sheet.getRange(rowNum, colIndex['final_interview_date'] + 1).setValue(startTime);
          if (colIndex['final_meet_url'] !== undefined)        sheet.getRange(rowNum, colIndex['final_meet_url'] + 1).setValue(result.hangoutLink || '');
          if (colIndex['final_event_id'] !== undefined)        sheet.getRange(rowNum, colIndex['final_event_id'] + 1).setValue(result.id);
          // 再日程調整時に最終面接リマインドが再度動くように送信済みフラグを戻す
          if (colIndex['final_notification_sent'] !== undefined) sheet.getRange(rowNum, colIndex['final_notification_sent'] + 1).setValue('false');
          sheet.getRange(rowNum, finalApplicantReminderCol + 1).setValue('');
          sheet.getRange(rowNum, finalNoShowRequestCol + 1).setValue('');
        } else {
          // 1次面接列
          const newStatus = '1次面接待ち';
          const firstApplicantReminderCol = ensureApplicantColumn_(sheet, headers, 'first_interview_applicant_reminder_sent_at');
          const firstNoShowRequestCol = ensureApplicantColumn_(sheet, headers, 'first_no_show_request_sent_at');
          if (colIndex['status'] !== undefined)          sheet.getRange(rowNum, colIndex['status'] + 1).setValue(newStatus);
          if (colIndex['assignee_email'] !== undefined)  sheet.getRange(rowNum, colIndex['assignee_email'] + 1).setValue(assigneeEmail);
          if (colIndex['interview_date'] !== undefined)  sheet.getRange(rowNum, colIndex['interview_date'] + 1).setValue(startTime);
          if (colIndex['meet_url'] !== undefined)        sheet.getRange(rowNum, colIndex['meet_url'] + 1).setValue(result.hangoutLink || '');
          if (colIndex['event_id'] !== undefined)        sheet.getRange(rowNum, colIndex['event_id'] + 1).setValue(result.id);
          // 再日程調整時に1次面接リマインドが再度動くように送信済みフラグを戻す
          if (colIndex['first_interview_notification_sent'] !== undefined) sheet.getRange(rowNum, colIndex['first_interview_notification_sent'] + 1).setValue('false');
          sheet.getRange(rowNum, firstApplicantReminderCol + 1).setValue('');
          sheet.getRange(rowNum, firstNoShowRequestCol + 1).setValue('');
        }

        SpreadsheetApp.flush();
        break;
      }
    }
  }

  return {
    status: 'booked',
    meet_url: result.hangoutLink || '',
    event_id: result.id
  };

  // 応募者に確認メールを送信（予約後）
  if (applicantInfo && applicantInfo.email && result.hangoutLink) {
    try {
      const startDate = new Date(startTime);
      const endDate = new Date(endTime);
      const dateStr = Utilities.formatDate(startDate, 'Asia/Tokyo', 'yyyy年MM月dd日(EEE) HH:mm');
      const endTimeStr = Utilities.formatDate(endDate, 'Asia/Tokyo', 'HH:mm');
      MailApp.sendEmail({
        to: applicantInfo.email,
        subject: '[面接日程確定] ' + dateStr + ' ️ ' + endTimeStr + ' の面接のご案内',
        htmlBody: [
          '<p>' + (applicantInfo.name || '廿名') + ' 様</p>',
          '<p>この度は応募いただき誠にありがとうございます。<br/>以下の日程で面接が確定いたしました。</p>',
          '<table style="border-collapse:collapse;margin:16px 0;">' ,
          '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">日時</td><td style="padding:6px 12px;">' + dateStr + ' 〜 ' + endTimeStr + '</td></tr>',
          '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">形式</td><td style="padding:6px 12px;">オンライン（Google Meet）</td></tr>',
          '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Meet URL</td><td style="padding:6px 12px;"><a href="' + result.hangoutLink + '">' + result.hangoutLink + '</a></td></tr>',
          '</table>',
          '<p>当日は上記のMeetリンクよりご参加ください。</p>',
          '<p>どうぞよろしくお願いたします。</p>'
        ].join('\n')
      });
      Logger.log('[bookEvent] 応募者へ確認メール送信完了: ' + applicantInfo.email);
    } catch (mailErr) {
      Logger.log('[bookEvent] メール送信失敗（予約自体は成功）: ' + mailErr.toString());
    }
  }
}

// ─────────────────────────────────────────────────────────────
// OAuth2 / JWT（ドメイン委任なりすまし）
// ─────────────────────────────────────────────────────────────

function getAccessToken(userEmail) {
  return getServiceAccountAccessToken_(userEmail, [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/calendar.freebusy'
  ]);
}

function getServiceAccountAccessToken_(userEmail, scopesInput) {
  const props = PropertiesService.getScriptProperties();
  const saEmail = props.getProperty('SERVICE_ACCOUNT_EMAIL');
  const rawKey = props.getProperty('SERVICE_ACCOUNT_PRIVATE_KEY');

  if (!saEmail) throw new Error('Script Property "SERVICE_ACCOUNT_EMAIL" が設定されていません');
  if (!rawKey) throw new Error('Script Property "SERVICE_ACCOUNT_PRIVATE_KEY" が設定されていません');

  // Step1: \\n → 実改行に変換（何重エスケープでも対応）
  let saKey = rawKey;
  let prev;
  do {
    prev = saKey;
    saKey = saKey.replace(/\\n/g, '\n');
  } while (saKey !== prev);
  saKey = saKey.replace(/\r/g, '');

  // Step2: PEM形式を再構築（base64部分だけ抽出して正しいヘッダーで囲む）
  // → これにより改行増減・スペース混入など無効なキーによる『無効な引数: key』を完全に解決
  const headerMatch = saKey.match(/-----BEGIN PRIVATE KEY-----/);
  const footerMatch = saKey.match(/-----END PRIVATE KEY-----/);
  if (!headerMatch || !footerMatch) {
    throw new Error('PRIVATE_KEY の形式不正: BEGIN/ENDヘッダーが見つかりません。文字数=' + saKey.length);
  }
  const base64Body = saKey
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s/g, '');  // 全ての空白・改行を除去して純粉base64に
  // 64文字ごと改行を挿入してPEMを再構築
  const chunked = base64Body.match(/.{1,64}/g).join('\n');
  saKey = '-----BEGIN PRIVATE KEY-----\n' + chunked + '\n-----END PRIVATE KEY-----\n';

  Logger.log('[getAccessToken] key 再構築完了 length=' + saKey.length + ' user=' + userEmail);

  const scopes = Array.isArray(scopesInput) ? scopesInput.join(' ') : String(scopesInput || '');
  if (!scopes) throw new Error('OAuth scope が指定されていません');

  const now = Math.floor(Date.now() / 1000);
  const header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: saEmail,
    sub: userEmail,
    scope: scopes,
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  }));

  const sig = Utilities.base64EncodeWebSafe(
    Utilities.computeRsaSha256Signature(header + '.' + claim, saKey)
  );
  const jwt = header + '.' + claim + '.' + sig;

  Logger.log('[getAccessToken] JWT作成完了。トークン取得中...');
  const tokenRes = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    contentType: 'application/x-www-form-urlencoded',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    },
    muteHttpExceptions: true
  });

  const tokenResult = JSON.parse(tokenRes.getContentText());
  Logger.log('[getAccessToken] tokenResult: ' + JSON.stringify(tokenResult));

  if (tokenResult.error) {
    throw new Error('OAuth Error: ' + tokenResult.error + ' - ' + tokenResult.error_description);
  }
  return tokenResult.access_token;
}

// ─────────────────────────────────────────────────────────────
// プロパティ自動整形（一度だけGASエディタで実行してください）
// ─────────────────────────────────────────────────────────────

/**
 * Script Properties の値を読み込んでフォーマットを整えて保存し直す。
 * ハードコーディングは一切せず、管理画面への入力値を正規化するだけ。
 * 
 * 必要な操作：
 * 1. この関数を選択して「実行（▷）」ボタンを押すだけ。
 * 2. その後 GASを「新バージョン」で再デプロイ。
 */
function cleanupProperties() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties();
  let log = '=== cleanupProperties 実行結果 ===\n';

  // 1. PRIVATE_KEY の改行コードを修正（何重エスケープでも対応）
  const rawKey = allProps['SERVICE_ACCOUNT_PRIVATE_KEY'];
  if (rawKey) {
    let fixedKey = rawKey;
    while (fixedKey.includes('\\n')) {
      fixedKey = fixedKey.replace(/\\n/g, '\n');
    }
    props.setProperty('SERVICE_ACCOUNT_PRIVATE_KEY', fixedKey);
    const hasNewline = fixedKey.includes('\n');
    log += 'SERVICE_ACCOUNT_PRIVATE_KEY: ' + (hasNewline ? '✅ 改行コード修正済み' : '⚠️ 改行がまだない - 元のJSONから再コピーしてください') + '\n';
  } else {
    log += 'SERVICE_ACCOUNT_PRIVATE_KEY: ❌ 未設定\n';
  }

  // 2. INTERVIEWER_EMAILS の空白・全角文字・余分なスペースを整理
  const rawEmails = allProps['INTERVIEWER_EMAILS'];
  if (rawEmails) {
    const cleanEmails = rawEmails
      .replace(/　/g, ' ')      // 全角スペースを半角に
      .split(',')
      .map(function(e) { return e.trim(); })
      .filter(function(e) { return e.length > 0; })
      .join(',');
    props.setProperty('INTERVIEWER_EMAILS', cleanEmails);
    log += 'INTERVIEWER_EMAILS: ✅ 整形済み → ' + cleanEmails + '\n';
  } else {
    log += 'INTERVIEWER_EMAILS: ❌ 未設定 - GASのスクリプトプロパティに設定してください\n';
  }

  Logger.log(log);
  Logger.log('✅ 完了。次: 「デプロイ」→「デプロイを管理」→「新バージョンで更新」を実行してください。');
}

// ─────────────────────────────────────────────────────────────
// 初期セットアップ（一度だけ実行）
// ─────────────────────────────────────────────────────────────

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const requiredHeaders = [
    'created_at', 'id', 'name', 'roman_alphabet', 'email', 'phone', 'region', 'recruiting_channel', 'referrer_name',
    'status', 'assignee_email', 'interview_date', 'meet_url', 'event_id',
    'motivation', 'grit', 'client_aptitude', 'intelligence_ai', 'vexum_fit', 'attributes', 'notes',
    'final_assignee_email', 'final_interview_date', 'final_meet_url', 'final_event_id',
    'grit_score', 'graduate_year', 'grade', 'vexum_fit_score', 'motivation_score', 'intelligence_ai_score', 'client_aptitude_score'
  ];

  let appSheet = ss.getSheetByName(APPLICANTS_SHEET_NAME);
  if (!appSheet) {
    appSheet = ss.insertSheet(APPLICANTS_SHEET_NAME);
    appSheet.appendRow(requiredHeaders);
    Logger.log('✅ Applicants シートを作成しました');
  } else {
    // 既存シートのヘッダーを確認して不足分を追加
    const currentHeaders = appSheet.getRange(1, 1, 1, appSheet.getLastColumn()).getValues()[0];
    if (currentHeaders.length < requiredHeaders.length) {
      appSheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
      Logger.log('✅ Applicants シートのヘッダーを更新しました');
    }
  }
  let staffSheet = ss.getSheetByName(STAFF_SHEET_NAME);
  if (!staffSheet) {
    staffSheet = ss.insertSheet(STAFF_SHEET_NAME);
    staffSheet.appendRow(['staff_name', 'staff_email']);
    staffSheet.appendRow(['担当者A', 'admin@example.com']);
    Logger.log('✅ Staff シートを作成しました');
  }

  let kpiSheet = ss.getSheetByName(KPI_SHEET_NAME);
  if (!kpiSheet) {
    kpiSheet = ss.insertSheet(KPI_SHEET_NAME);
    const kpiRows = [
      ['月', '2024/02'],
      ['項目', '目標', '実績', '％'],
      ['応募数'],
      ['一次予約数'],
      ['一次面接数'],
      ['一次合格数'],
      ['最終予約数'],
      ['最終面接数'],
      ['最終合格数'],
      [''],
      ['一次面接設定率'],
      ['一次面接通過率'],
      ['最終面接通過率'],
      ['一次不合格率'],
      ['最終不合格率'],
      ['一次前離脱率']
    ];
    kpiSheet.getRange(1, 1, kpiRows.length, 4).setValues(kpiRows);
    Logger.log('✅ KPI シートを作成しました');
  }

  let teamsSheet = ss.getSheetByName(TEAMS_SHEET_NAME);
  if (!teamsSheet) {
    teamsSheet = ss.insertSheet(TEAMS_SHEET_NAME);
    var teamsRows = [
      ['team_name', 'leader_slack_id'],
      ['チーム後藤', ''],
      ['チーム尾山', ''],
      ['チーム林', ''],
      ['チーム岡田', ''],
      ['チーム東京', '']
    ];
    teamsSheet.getRange(1, 1, teamsRows.length, 2).setValues(teamsRows);
    Logger.log('✅ Teams シートを作成しました。leader_slack_id 列に各リーダーのSlackユーザーIDを入力してください。');
  }

  Logger.log('🎉 セットアップ完了！');
}

/**
 * 応募者データからKPIを算出し、スプレッドシートの「KPI」シートを更新する
 */
function syncKpiSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const appSheet = ss.getSheetByName(APPLICANTS_SHEET_NAME);
  const kpiSheet = ss.getSheetByName(KPI_SHEET_NAME);
  if (!appSheet || !kpiSheet) return { error: 'Sheet not found' };

  const appData = appSheet.getDataRange().getValues();
  const headers = appData.shift();
  const createdAtIdx = headers.indexOf('created_at');
  const statusIdx = headers.indexOf('status');

  // 月ごとの集計
  const monthlyData = {};
  appData.forEach(row => {
    const date = row[createdAtIdx];
    if (!date || !(date instanceof Date)) return;
    const monthKey = Utilities.formatDate(date, "GMT+9", "yyyy/MM");
    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = {
        all: 0, res1: 0, interview1: 0, pass1: 0, resFinal: 0, interviewFinal: 0, passFinal: 0, 
        fail1: 0, failFinal: 0, dropBefore1: 0
      };
    }
    const stats = monthlyData[monthKey];
    const status = String(row[statusIdx] || '').trim();

    stats.all++;
    if (status !== '1次前連絡不能') stats.res1++;
    if (!['1次面接調整中', '1次前連絡不能'].includes(status)) stats.interview1++;
    if (STATUS_GROUPS.AFTER_1ST_PASS.includes(status)) stats.pass1++;
    if (STATUS_GROUPS.FINAL_RES.includes(status)) stats.resFinal++;
    if (STATUS_GROUPS.FINAL_INTERVIEW.includes(status)) stats.interviewFinal++;
    if (STATUS_GROUPS.PHASE_B.includes(status)) stats.passFinal++;
    
    if (status === '1次不合格') stats.fail1++;
    if (status === '最終不合格') stats.failFinal++;
    if (status === '1次前連絡不能') stats.dropBefore1++;
  });

  // KPIシートの更新
  const kpiData = kpiSheet.getDataRange().getValues();
  const monthRow = kpiData[0]; // 1行目が月ヘッダーを想定
  const currentMonth = Utilities.formatDate(new Date(), "GMT+9", "yyyy/MM");
  
  // 現在の月の列を探す（B列目以降、3列おき「目標/実績/％」を想定）
  let colIdx = -1;
  for (let j = 1; j < monthRow.length; j++) {
    let rawMonth = monthRow[j];
    if (rawMonth) {
      if (rawMonth instanceof Date) {
        rawMonth = Utilities.formatDate(rawMonth, "GMT+9", "yyyy/MM");
      }
      if (String(rawMonth).trim() === currentMonth) {
        colIdx = j + 2; // 「実績」列 (目標=j+1, 実績=j+2)
        break;
      }
    }
  }

  // 見つからなければ新しい列を追加
  if (colIdx === -1) {
    colIdx = kpiSheet.getLastColumn() + 2; 
    kpiSheet.getRange(1, colIdx - 1).setValue(currentMonth);
    kpiSheet.getRange(2, colIdx - 1, 1, 3).setValues([['目標', '実績', '％']]);
  }

  const s = monthlyData[currentMonth] || { all: 0, res1: 0, interview1: 0, pass1: 0, resFinal: 0, interviewFinal: 0, passFinal: 0, fail1: 0, failFinal: 0, dropBefore1: 0 };
  
  // 各項目の行番号を検索して書き込み（項目名でマッチング）
  const updateMap = {
    '応募数': s.all,
    '一次予約数': s.res1,
    '一次面接数': s.interview1,
    '一次合格数': s.pass1,
    '最終予約数': s.resFinal,
    '最終面接数': s.interviewFinal,
    '最終合格数': s.passFinal,
    '一次面接設定率': s.all > 0 ? (s.res1 / s.all) : 0,
    '一次面接通過率': s.interview1 > 0 ? (s.pass1 / s.interview1) : 0,
    '最終面接通過率': s.interviewFinal > 0 ? (s.passFinal / s.interviewFinal) : 0,
    '一次不合格率': s.interview1 > 0 ? (s.fail1 / s.interview1) : 0,
    '最終不合格率': s.interviewFinal > 0 ? (s.failFinal / s.interviewFinal) : 0,
    '一次前離脱率': s.all > 0 ? (s.dropBefore1 / s.all) : 0
  };

  for (let i = 0; i < kpiData.length; i++) {
    const label = String(kpiData[i][0]).trim();
    if (updateMap[label] !== undefined) {
      const cell = kpiSheet.getRange(i + 1, colIdx);
      cell.setValue(updateMap[label]);
      // %の項目ならフォーマット変更
      if (label.includes('率')) {
        cell.setNumberFormat('0.0%');
      }
    }
  }

  return monthlyData;
}

/**
 * KPIシートから各月の目標値を取得する（新：ATS_Goalsシートから取得）
 */
function getKpiGoals() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('ATS_Goals');
  const result = {};

  if (!sheet) {
    // シートが存在しない場合は作成して空にする
    sheet = ss.insertSheet('ATS_Goals');
    sheet.appendRow(['Month', 'Label', 'GoalValue']);
    return {};
  }

  const data = sheet.getDataRange().getValues();
  // 2行目から読み込み
  for (let i = 1; i < data.length; i++) {
    let rawMonth = data[i][0];
    let month = "";
    if (rawMonth instanceof Date) {
      month = Utilities.formatDate(rawMonth, "GMT+9", "yyyy-MM");
    } else {
      month = String(rawMonth).trim();
    }
    
    const label = String(data[i][1]).trim();
    const value = data[i][2];

    if (!month || !label) continue;

    if (!result[month]) result[month] = {};
    result[month][label] = value;
  }
  return result;
}

/**
 * KPIシートに各月の目標値を保存・更新する（新：ATS_Goalsシートに保存）
 * @param {string} monthStr - 'yyyy-MM' 形式
 * @param {object} goals - { '応募数': 100, 'Wantedly': 50, ... }
 */
function setKpiGoals(monthStr, goals) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('ATS_Goals');
  
  // シートがなければ作成
  if (!sheet) {
    sheet = ss.insertSheet('ATS_Goals');
    sheet.appendRow(['Month', 'Label', 'GoalValue']);
  }

  // 既存の該当月のデータをまとめて削除（下から削除して行ズレを防ぐ）
  const data = sheet.getDataRange().getValues();
  for (let i = data.length - 1; i > 0; i--) { 
    let rawMonth = data[i][0];
    let m = "";
    if (rawMonth instanceof Date) {
      m = Utilities.formatDate(rawMonth, "GMT+9", "yyyy-MM");
    } else {
      m = String(rawMonth).trim();
    }
    
    if (m === String(monthStr).trim()) {
      sheet.deleteRow(i + 1);
    }
  }

  // 新しいデータを追加
  for (const [key, value] of Object.entries(goals)) {
    if (value !== '' && value !== null && value !== undefined) {
      // 日付への勝手な自動変換を防ぐためにシングルクォーテーションを付ける
      sheet.appendRow(["'" + monthStr, key, value]);
    }
  }

  SpreadsheetApp.flush();
  return { status: 'success', month: monthStr, updatedKeys: Object.keys(goals) };
}

// ====================================================
// オンボーディング自動化機能 (startOnboarding)
// ====================================================
// ====================================================
function startOnboarding(applicantId, adminEmail, adminSlackId) {
  var targetObj = {};
  try {
    Logger.log('[INFO] startOnboarding applicantId=' + applicantId + ' adminEmail=' + (adminEmail || '(none)'));
    const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const colIndex = {};
    headers.forEach((h, i) => { colIndex[String(h).trim()] = i; });

    let targetRow = null;
    for (let i = 1; i < data.length; i++) {
       if (String(data[i][colIndex['id'] ?? 0]).trim() === String(applicantId).trim()) {
           targetRow = i + 1;
           headers.forEach((h, j) => { targetObj[h] = data[i][j]; });
           break;
       }
    }

    if (!targetRow) {
      throw new Error('指定された応募者が見つかりません: ' + applicantId);
    }

    var fullNameJa = (targetObj['name'] || '').toString().trim();
    // note: In page.tsx and getApplicants, it's mapped to roman_alphabet (but user said CDE, maybe D is 'roman_alphabet')
    var fullNameRomaji = (targetObj['roman_alphabet'] || '').toString().trim();
    var personalEmail = (targetObj['email'] || '').toString().trim();

    if (!fullNameRomaji) {
       throw new Error('名前（ローマ字）が登録されていません。');
    }

    var partsJa = fullNameJa.split(/[\s　]+/);
    var lastNameJa = partsJa[0] || '';
    var firstNameJa = partsJa[1] || '';

    var partsRomaji = fullNameRomaji.split(/[\s　]+/);
    var lastNameRomaji = partsRomaji[0] || '';
    var firstNameRomaji = partsRomaji[1] || '';

    Logger.log('[INFO] オンボーディング開始: ' + firstNameRomaji + ' ' + lastNameRomaji);

    var email = generateEmailAddress(firstNameRomaji, lastNameRomaji, adminEmail);
    var password = generatePassword();
    
    // AdminDirectory is an Advanced Service. We need to check if AdminDirectory is enabled in appsscript.json.
    // Assuming the user has it enabled, or they will be prompted.
    var userCreated = createWorkspaceAccount(
      email, firstNameRomaji, lastNameRomaji, firstNameJa, lastNameJa, password, adminEmail
    );

    var slackInvited = inviteToSlack(email);

    var emailResult = sendLoginInfoToPersonalEmail(personalEmail, {
      name: (lastNameJa || lastNameRomaji) + ' ' + (firstNameJa || firstNameRomaji),
      email: email,
      password: password,
      slackInvited: slackInvited
    }, adminEmail);

    if (emailResult.error) {
       throw new Error('Workspaceは作成できましたが、メール送信でエラーが発生しました: ' + emailResult.error);
    }
    var emailSent = emailResult.success;

    logAction('オンボーディング完了', { email, name: fullNameJa, status: 'SUCCESS' });
    
    // リクエスト通り、オンボーディングが完了してもステータスは「社員情報登録中」のままとする
    // (自動で「入社・研修中」などには変更しない)
    return { success: true, workspaceEmail: email, slackInvited, emailSent };
  } catch(error) {
     logAction('オンボーディング失敗', {
       applicantId: applicantId,
       name: String((targetObj && targetObj['name']) || ''),
       personalEmail: String((targetObj && targetObj['email']) || ''),
       romanAlphabet: String((targetObj && targetObj['roman_alphabet']) || ''),
       error: error.message || String(error),
       status: 'ERROR'
     });
     Logger.log('[CRITICAL ERROR] startOnboarding: ' + error.message);
     throw error;
  }
}

function sendLoginInfoToPersonalEmail(personalEmail, creds, adminEmail) {
  var toEmail = personalEmail || adminEmail;
  if (!toEmail) return { success: false, error: "送信先のメールアドレスがありません（個人アドレスも管理者アドレスも未設定）" };

  var subject = '【重要】アカウント発行のお知らせ / Your New Login Information';
  var inviteUrl = getProperty('SLACK_INVITE_URL');
  var portalUrl = getProperty('PORTAL_URL') || getProperty('REGISTRATION_APP_URL') || '';
  if (portalUrl && creds.email) {
    var separator = portalUrl.indexOf('?') !== -1 ? '&' : '?';
    portalUrl += separator + 'email=' + encodeURIComponent(creds.email);
  }
  var slackInstruction = '';

  if (creds.slackInvited) {
    slackInstruction = '2. Slack から招待メールが届いている場合は「参加」ボタンを押してください\n' +
                       '   (届いていない場合は、ログイン後に管理者に連絡するか、以下の招待リンクを試してください)';
  } else {
    slackInstruction = '2. 以下のリンクから Slack ワークスペースに参加してください\n' +
                       '   > Slack 参加リンク:\n' +
                       '   ' + (inviteUrl || '（管理者に招待リンクを確認してください）');
  }

  var body = creds.name + ' さん\n\n' +
    '入社おめでとうございます！\n' +
    '業務で使用する Google Workspace アカウントを発行しました。\n' +
    '以下の情報を使ってログインし、Slack への参加と社員登録を進めてください。\n\n' +
    '※ 各種登録フォームの入力や Slack へのログイン・参加は、必ず今回発行した Google Workspace アカウント（' + creds.email + '）をご利用ください。\n\n' +
    '--------------------------------------------------\n' +
    '■ Google Workspace ログイン情報\n' +
    '--------------------------------------------------\n' +
    'ID (Email): ' + creds.email + '\n' +
    '初期パスワード: ' + creds.password + '\n' +
    'ログインURL: https://accounts.google.com/signin\n\n' +
    '※ 初回ログイン時にパスワードの変更が求められます。\n\n' +
    '--------------------------------------------------\n' +
    '■ 次のステップ\n' +
    '--------------------------------------------------\n' +
    '1. 上記 ID で Google にログインしてください\n' +
    slackInstruction + '\n' +
    '3. 以下のポータルサイトにアクセスし、社員情報を登録してください\n\n' +
    '> オンボーディングポータル:\n' +
    (portalUrl || '（管理者に確認してください）') + '\n\n' +
    '不明な点があれば、このメールに返信するか、Slack で担当者にご連絡ください。\n' +
    'よろしくお願いいたします。';

  try {
    var options = {};
    if (personalEmail && adminEmail && personalEmail !== adminEmail) {
      options.bcc = adminEmail;
    }
    GmailApp.sendEmail(toEmail, subject, body, options);
    Logger.log('[INFO] 個人メール/管理者へ通知送信成功: ' + toEmail);
    return { success: true };
  } catch (e) {
    Logger.log('[ERROR] 個人メール通知送信失敗: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ====================================================
// 不合格通知メール自動送信機能
// ====================================================
function sendRejectionEmail(applicantId) {
  try {
    const sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const colIndex = {};
    headers.forEach((h, i) => { colIndex[String(h).trim()] = i; });

    let targetRow = null;
    let targetObj = {};
    for (let i = 1; i < data.length; i++) {
       if (String(data[i][colIndex['id'] ?? 0]).trim() === String(applicantId).trim()) {
           targetRow = i + 1;
           headers.forEach((h, j) => { targetObj[h] = data[i][j]; });
           break;
       }
    }

    if (!targetRow) {
      throw new Error('指定された応募者が見つかりません: ' + applicantId);
    }

    var fullNameJa = (targetObj['name'] || '').toString().trim();
    var personalEmail = (targetObj['email'] || '').toString().trim();

    if (!personalEmail) {
      throw new Error('メールアドレスが登録されていません。');
    }

    var lastNameJa = fullNameJa.split(/[\s　]+/)[0] || fullNameJa;
    var subject = '【ATS】選考結果のご連絡';
    
    var body = lastNameJa + '様\n\n' +
      '先日は貴重なお時間をいただき、誠にありがとうございました。\n\n' +
      '慎重に選考を重ねてまいりました結果、誠に残念ながら、今回はご希望に添いかねる結果となりました。\n' +
      '限られた採用枠の中で、弊社の現在の事業フェーズや求める要件を総合的に判断した結果、このような結論に至りました。\n' +
      'せっかくのご期待にお応えできず、深くお詫び申し上げます。\n\n' +
      '末筆ながら、' + lastNameJa + '様の今後のより一層のご活躍を心よりお祈り申し上げます。\n\n' +
      '--------------------------------------------------\n' +
      '採用チーム\n' +
      '採用担当\n' +
      '--------------------------------------------------';

    GmailApp.sendEmail(personalEmail, subject, body);
    Logger.log('[INFO] 不合格通知メール送信成功: ' + personalEmail);
    return { success: true };
  } catch (e) {
    Logger.log('[ERROR] 不合格通知メール送信失敗: ' + e.message);
    return { success: false, error: e.message };
  }
}

function ensureApplicantColumn_(sheet, headers, colName) {
  var idx = headers.indexOf(colName);
  if (idx !== -1) return idx;
  idx = headers.length;
  sheet.getRange(1, idx + 1).setValue(colName);
  headers.push(colName);
  return idx;
}

function getNextDay10amJst_(baseDate) {
  var now = baseDate || new Date();
  var tomorrowKey = Utilities.formatDate(
    new Date(now.getTime() + 24 * 60 * 60 * 1000),
    'Asia/Tokyo',
    'yyyy-MM-dd'
  );
  return new Date(tomorrowKey + 'T10:00:00+09:00');
}

function scheduleRejectionEmail(applicantId) {
  var sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) throw new Error('Applicants シートにデータがありません');

  var headers = data[0];
  var idCol = headers.indexOf('id');
  var statusCol = headers.indexOf('status');
  if (idCol === -1) throw new Error('id 列が見つかりません');
  if (statusCol === -1) throw new Error('status 列が見つかりません');

  var scheduledCol = ensureApplicantColumn_(sheet, headers, 'rejection_email_scheduled_for');
  var sentAtCol = ensureApplicantColumn_(sheet, headers, 'rejection_email_sent_at');

  var scheduleAt = getNextDay10amJst_();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idCol]).trim() !== String(applicantId).trim()) continue;

    var status = String(data[i][statusCol] || '').trim();
    if (status !== '1次不合格' && status !== '最終不合格') {
      return {
        success: false,
        skipped: true,
        reason: 'status_not_rejected',
        status: status
      };
    }

    sheet.getRange(i + 1, scheduledCol + 1).setValue(scheduleAt);
    sheet.getRange(i + 1, sentAtCol + 1).setValue('');
    Logger.log('[scheduleRejectionEmail] applicant=' + applicantId + ' scheduled=' + scheduleAt.toISOString());
    return {
      success: true,
      applicantId: applicantId,
      scheduledForIso: scheduleAt.toISOString(),
      scheduledForJst: Utilities.formatDate(scheduleAt, 'Asia/Tokyo', 'yyyy/MM/dd HH:mm')
    };
  }

  throw new Error('指定された応募者が見つかりません: ' + applicantId);
}

function buildContractRequestDataFromApplicant_(targetObj) {
  var fullNameJa = (targetObj['name'] || '').toString().trim();
  var fullNameRomaji = (targetObj['roman_alphabet'] || '').toString().trim();
  var personalEmail = (targetObj['email'] || '').toString().trim();

  var partsJa = fullNameJa.split(/[\s　]+/);
  var lastNameJa = partsJa[0] || '';
  var firstNameJa = partsJa[1] || '';

  var partsRomaji = fullNameRomaji.split(/[\s　]+/);
  var lastNameRomaji = partsRomaji[0] || '';
  var firstNameRomaji = partsRomaji[1] || '';

  return {
    lastNameRomaji: lastNameRomaji,
    firstNameRomaji: firstNameRomaji,
    lastNameJa: lastNameJa,
    firstNameJa: firstNameJa,
    personalEmail: personalEmail
  };
}

function findApplicantById_(applicantId) {
  var sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var colIndex = {};
  for (var h = 0; h < headers.length; h++) colIndex[String(headers[h] || '').trim()] = h;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][colIndex['id']]).trim() === String(applicantId).trim()) {
      var targetObj = {};
      for (var j = 0; j < headers.length; j++) targetObj[headers[j]] = data[i][j];
      return targetObj;
    }
  }
  throw new Error('指定された応募者が見つかりません: ' + applicantId);
}

function notifyContractRequestByApplicantId(applicantId, adminSlackId) {
  var targetObj = findApplicantById_(applicantId);
  var currentStatus = String(targetObj['status'] || '').trim();
  if (currentStatus !== '最終合格') {
    return {
      success: false,
      skipped: true,
      reason: 'status_not_final_passed',
      currentStatus: currentStatus,
      applicant_id: applicantId
    };
  }
  var payload = buildContractRequestDataFromApplicant_(targetObj);
  var ok = notifyAccountant(payload, adminSlackId);
  return { success: !!ok, applicant_id: applicantId };
}

function notifyTeamLeaderByApplicantId(applicantId, assignedTeam, comment) {
  var targetObj = findApplicantById_(applicantId);
  var applicantName = String(targetObj['name'] || '').trim() || String(applicantId);
  var teamName = String(assignedTeam || targetObj['assigned_team'] || '').trim();
  if (!teamName) return { success: false, skipped: true, reason: 'assigned_team_not_set', applicant_id: applicantId };

  var teams = getTeams();
  var leaderSlackId = '';
  for (var i = 0; i < teams.length; i++) {
    if (String(teams[i].name || '').trim() === teamName && String(teams[i].slackId || '').trim()) {
      leaderSlackId = String(teams[i].slackId || '').trim();
      break;
    }
  }
  if (!leaderSlackId) return { success: false, skipped: true, reason: 'leader_slack_id_not_found', team: teamName, applicant_id: applicantId };

  var message = "🎉 *新メンバー配属のお知らせ*\n\n"
    + "*" + applicantName + "* さんが *" + teamName + "* に配属予定となりました。\n"
    + "ステータス: 社員情報登録中\n"
    + (comment ? "コメント: " + comment : "");
  var res = sendSlackRequest('chat.postMessage', { channel: leaderSlackId, text: message });
  return { success: !!(res && res.ok), applicant_id: applicantId, team: teamName, leaderSlackId: leaderSlackId, slackResponse: res };
}

function notifyOnboardingTransitionByApplicantId_(applicantId, options) {
  var opt = options || {};
  var result = { applicant_id: applicantId };
  try {
    result.teamLeaderNotification = notifyTeamLeaderByApplicantId(applicantId, opt.assignedTeam || '', opt.comment || '');
  } catch (e2) {
    result.teamLeaderNotification = { success: false, error: e2.toString() };
  }
  Logger.log('[notifyOnboardingTransitionByApplicantId_] ' + JSON.stringify(result));
  return result;
}

function notifyAccountant(data, adminSlackId) {
  var accountantSlackId = adminSlackId || getProperty('ACCOUNTANT_SLACK_ID');
  if (!accountantSlackId) return false;

  try {
    var blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: '📝 【契約書送付依頼】最終合格', emoji: true }
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: '以下の応募者が最終合格となりました。\n対象者へ契約書の送付手配をお願いいたします。' }
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: '*氏名（日本語）*\n' + (data.lastNameJa || '-') + ' ' + (data.firstNameJa || '-') },
          { type: 'mrkdwn', text: '*氏名（ローマ字）*\n' + data.firstNameRomaji + ' ' + data.lastNameRomaji }
        ]
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: '*個人メールアドレス*\n' + (data.personalEmail || '（未入力）') }
        ]
      }
    ];

    var fallbackText = '契約書送付依頼: ' + (data.lastNameJa || '') + ' ' + (data.firstNameJa || '');

    var result = sendSlackRequest('chat.postMessage', {
      channel: accountantSlackId,
      text: fallbackText,
      blocks: blocks
    });

    return result.ok;
  } catch (error) {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────
// 最終面接調整中 Slack通知
// ─────────────────────────────────────────────────────────────
function notifyFinalInterview(applicantId, finalLinks, channelId) {
  var slackChannel = channelId || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!slackChannel) return { success: false, error: 'Slack通知チャンネルが設定されていません。SLACK_FINAL_INTERVIEW_CHANNEL を設定してください。' };

  // 応募者データ取得
  var applicants = getApplicants();
  var applicant = null;
  for (var i = 0; i < applicants.length; i++) {
    if (String(applicants[i].id).trim() === String(applicantId).trim()) {
      applicant = applicants[i];
      break;
    }
  }
  if (!applicant) return { success: false, error: '応募者が見つかりません: ' + applicantId };

  // スコア表示用ヘルパー（★で表示）
  function starRating(score) {
    var s = parseInt(score) || 0;
    if (s === 0) return '未採点';
    var stars = '';
    for (var i = 0; i < 5; i++) stars += (i < s ? '★' : '☆');
    return stars + ' (' + s + '/5)';
  }

  // 属性パース
  var attrs = '';
  try {
    var parsed = JSON.parse(applicant.attributes || '[]');
    attrs = Array.isArray(parsed) ? parsed.join(', ') : (applicant.attributes || '未設定');
  } catch (e) {
    attrs = applicant.attributes || '未設定';
  }

  // 評価コメント（Slackの1ブロック制限3000文字以内になるよう、安全のため最大2900文字）
  function truncate(text, max) {
    if (!text) return '未入力';
    return text.length > max ? text.substring(0, max) + '...' : text;
  }

  // リンクセクション構築
  var linkText = '';
  if (finalLinks && Array.isArray(finalLinks)) {
    for (var j = 0; j < finalLinks.length; j++) {
      linkText += '*' + finalLinks[j].label + '*\n```' + finalLinks[j].url + '```\n';
    }
  }

  var blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: '🎯 【最終面接調整依頼】媒体で最終面接リンクを送信してください', emoji: true }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '以下の応募者が1次面接を通過しました。\n*応募媒体経由で最終面接の日程調整リンクを送信してください。*' }
    },
    { type: 'divider' },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*👤 氏名*\n' + (applicant.name || '-') },
        { type: 'mrkdwn', text: '*🎓 大学・学年*\n' + (applicant.grade || '-') }
      ]
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*📧 メール*\n' + (applicant.email || '-') },
        { type: 'mrkdwn', text: '*📱 電話*\n' + (applicant.phone || '-') }
      ]
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*🌏 地域*\n' + (applicant.region || '-') },
        { type: 'mrkdwn', text: '*📢 採用媒体*\n' + (applicant.recruiting_channel || '-') }
      ]
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*🏷️ 属性*\n' + attrs },
        { type: 'mrkdwn', text: '*🎓 卒業予定*\n' + (applicant.graduate_year || '-') }
      ]
    },
    { type: 'divider' },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*📊 1次面接 評価スコア*' }
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*原動力・主体性*\n' + starRating(applicant.motivation_score) },
        { type: 'mrkdwn', text: '*グリット力*\n' + starRating(applicant.grit_score) }
      ]
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*クライアントワーク適性*\n' + starRating(applicant.client_aptitude_score) },
        { type: 'mrkdwn', text: '*地頭・AI感度*\n' + starRating(applicant.intelligence_ai_score) }
      ]
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: '*カルチャーフィット*\n' + starRating(applicant.vexum_fit_score) }
      ]
    },
    { type: 'divider' },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*📝 評価コメント詳細*' }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*【原動力・主体性】*\n' + truncate(applicant.motivation, 2900) }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*【グリット力】*\n' + truncate(applicant.grit, 2900) }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*【クライアントワーク適性】*\n' + truncate(applicant.client_aptitude, 2900) }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*【地頭・AI感度】*\n' + truncate(applicant.intelligence_ai, 2900) }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*【カルチャーフィット】*\n' + truncate(applicant.vexum_fit, 2900) }
    }
  ];

  // 備考があれば追加
  if (applicant.notes) {
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: '*💬 備考*\n' + truncate(applicant.notes, 200) }
    });
  }

  // 最終面接リンク
  if (linkText) {
    blocks.push({ type: 'divider' });
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: '*🔗 最終面接調整リンク*\n以下のリンクを応募者に送信してください:\n\n' + linkText }
    });
  }

  var fallbackText = '【最終面接調整依頼】' + (applicant.name || '') + '（' + (applicant.recruiting_channel || '') + '）';

  try {
    var result = sendSlackRequest('chat.postMessage', {
      channel: slackChannel,
      text: fallbackText,
      blocks: blocks
    });
    Logger.log('[notifyFinalInterview] Slack result: ' + JSON.stringify(result));
    return { success: result.ok, channel: slackChannel };
  } catch (error) {
    Logger.log('[notifyFinalInterview] Error: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

// ─────────────────────────────────────────────────────────────
// チーム管理（Teamsシートから取得）
// ─────────────────────────────────────────────────────────────
function getTeams() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TEAMS_SHEET_NAME);
  if (!sheet) return [];
  ensureTeamPreset_(sheet);
  var data = sheet.getDataRange().getValues();
  var teams = [];
  for (var i = 1; i < data.length; i++) {
    if (data[i][0]) {
      teams.push({ name: String(data[i][0]).trim(), slackId: String(data[i][1] || '').trim() });
    }
  }
  return teams;
}

function ensureTeamPreset_(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) {
    sheet.getRange(1, 1, 1, 2).setValues([['team_name', 'leader_slack_id']]);
    data = [['team_name', 'leader_slack_id']];
  } else {
    var h1 = String(data[0][0] || '').trim();
    var h2 = String(data[0][1] || '').trim();
    if (h1 !== 'team_name' || h2 !== 'leader_slack_id') {
      sheet.getRange(1, 1, 1, 2).setValues([['team_name', 'leader_slack_id']]);
    }
  }

  for (var i = 0; i < DEFAULT_TEAM_NAMES.length; i++) {
    var rowNum = i + 2;
    var currentName = String((data[rowNum - 1] && data[rowNum - 1][0]) || '').trim();
    if (currentName !== DEFAULT_TEAM_NAMES[i]) {
      sheet.getRange(rowNum, 1).setValue(DEFAULT_TEAM_NAMES[i]);
    }
  }

  var lastRow = sheet.getLastRow();
  for (var r = DEFAULT_TEAM_NAMES.length + 2; r <= lastRow; r++) {
    var extraName = String(sheet.getRange(r, 1).getValue() || '').trim();
    if (extraName) {
      sheet.getRange(r, 1).setValue('');
    }
  }
}

/**
 * テスト用：Teamsシートの内容を確認し、リーダーにテストDMを送信する
 * GASエディタでこの関数を選択 → ▶ 実行 → ログ（Ctrl+Enter）で確認
 */
function testTeamsDM() {
  var teams = getTeams();
  Logger.log('=== Teamsシートの内容 ===');
  Logger.log('チーム数: ' + teams.length);
  for (var i = 0; i < teams.length; i++) {
    Logger.log('  [' + i + '] name="' + teams[i].name + '" slackId="' + teams[i].slackId + '" (長さ:' + teams[i].slackId.length + ')');
  }

  if (teams.length === 0) {
    Logger.log('❌ Teamsシートが空です。シート名が "Teams" であること、1行目がヘッダーであることを確認してください。');
    return;
  }

  // slackIdが入っている最初のチームにテストDM送信
  for (var j = 0; j < teams.length; j++) {
    if (teams[j].slackId && teams[j].slackId.length > 0) {
      Logger.log('📤 テストDM送信中: ' + teams[j].name + ' → ' + teams[j].slackId);
      var result = sendSlackRequest('chat.postMessage', {
        channel: teams[j].slackId,
        text: '🔧 テスト通知です。' + teams[j].name + ' のリーダーへの配属通知が正常に届くか確認しています。'
      });
      Logger.log('📨 Slack応答: ' + JSON.stringify(result));
      if (result.ok) {
        Logger.log('✅ 送信成功！');
      } else {
        Logger.log('❌ 送信失敗: ' + (result.error || JSON.stringify(result)));
      }
      return;
    }
  }
  Logger.log('❌ leader_slack_id が入力されているチームが見つかりません。スプレッドシートのTeamsシートを確認してください。');
}

// ─────────────────────────────────────────────────────────────
// 1次面接 1時間後リマインド通知
// ─────────────────────────────────────────────────────────────

/**
 * テスト用：GASエディタから直接実行して、Slackに「1次面接のステータス更新リマインド」を送信する
 */
function testFirstInterviewNotification() {
  var channel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!channel) {
    Logger.log('❌ SLACK_FIRST_INTERVIEW_CHANNEL（または SLACK_FINAL_INTERVIEW_CHANNEL）が設定されていません');
    return;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idCol = headers.indexOf('id');
  var nameCol = headers.indexOf('name');
  var assigneeCol = headers.indexOf('assignee_email');
  var dateCol = headers.indexOf('interview_date');

  var testApplicant;
  if (data.length > 1) {
    testApplicant = {
      id: data[1][idCol],
      name: data[1][nameCol],
      assignee_email: data[1][assigneeCol],
      interview_date: data[1][dateCol]
    };
    Logger.log('📋 スプレッドシートの1人目の応募者を使用: ' + testApplicant.name);
  } else {
    testApplicant = {
      id: 'TEST-001',
      name: 'テスト太郎',
      assignee_email: 'interviewer@example.com',
      interview_date: new Date().toISOString()
    };
    Logger.log('📋 ダミーデータを使用: ' + testApplicant.name);
  }

  sendFirstInterviewReminderNotification(testApplicant, channel);
  Logger.log('✅ 送信完了');
}

/**
 * トリガーで定期実行する関数（15分や30分おきに実行）
 * 条件:
 * - status が「1次面接待ち」
 * - interview_date から1時間以上経過
 * - まだ通知未送信
 */
function cronCheckFirstInterviews() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return;

  var headers = data[0];
  var idCol = headers.indexOf('id');
  var nameCol = headers.indexOf('name');
  var statusCol = headers.indexOf('status');
  var dateCol = headers.indexOf('interview_date');
  var assigneeCol = headers.indexOf('assignee_email');

  var notifCol = headers.indexOf('first_interview_notification_sent');
  if (notifCol === -1) {
    notifCol = headers.length;
    sheet.getRange(1, notifCol + 1).setValue('first_interview_notification_sent');
    headers.push('first_interview_notification_sent');
  }

  var now = new Date();
  var slackChannel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!slackChannel) {
    Logger.log('[cronCheckFirstInterviews] skip: channel not configured');
    return;
  }
  var thresholdHours = parseFloat(getProperty('FIRST_INTERVIEW_REMINDER_HOURS') || '1');
  if (isNaN(thresholdHours) || thresholdHours <= 0) thresholdHours = 1;
  var thresholdMs = thresholdHours * 60 * 60 * 1000;
  var sentCount = 0;

  for (var i = 1; i < data.length; i++) {
    var status = String(data[i][statusCol] || '').trim();
    var dateStr = data[i][dateCol];
    var sentRaw = String(data[i][notifCol] || '').trim().toLowerCase();
    var sent = sentRaw === 'true' || sentRaw === '1' || sentRaw === 'yes';

    if (status === '1次面接待ち' && !sent && dateStr) {
      var meetTime = parseDateValue_(dateStr);
      if (!meetTime) continue;
      if ((now.getTime() - meetTime.getTime()) > thresholdMs) {
        var applicant = {
          id: data[i][idCol],
          name: data[i][nameCol],
          assignee_email: data[i][assigneeCol],
          interview_date: data[i][dateCol]
        };
        var reminderRes = sendFirstInterviewReminderNotification(applicant, slackChannel);
        if (reminderRes && reminderRes.ok) {
          sheet.getRange(i + 1, notifCol + 1).setValue('true');
          sentCount++;
        } else {
          Logger.log('[cronCheckFirstInterviews] notify failed applicantId=' + applicant.id + ' response=' + JSON.stringify(reminderRes));
        }
      }
    }
  }
  Logger.log('[cronCheckFirstInterviews] done thresholdHours=' + thresholdHours + ' sent=' + sentCount);
}

/**
 * 1次面接リマインドの稼働状態を診断
 * - トリガー設定有無
 * - 通知先設定
 * - 現在の通知対象件数
 * GASエディタでこの関数を実行してログを確認してください
 */
function diagnoseCronCheckFirstInterviews() {
  var triggerInfo = [];
  var triggerPermissionError = '';
  try {
    triggerInfo = ScriptApp.getProjectTriggers()
      .filter(function(t) { return t.getHandlerFunction() === 'cronCheckFirstInterviews'; })
      .map(function(t) {
        return {
          eventType: String(t.getEventType()),
          triggerSource: String(t.getTriggerSource()),
          uniqueId: t.getUniqueId()
        };
      });
  } catch (e) {
    triggerPermissionError = e.toString();
  }

  var channel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL') || '';
  var thresholdHours = parseFloat(getProperty('FIRST_INTERVIEW_REMINDER_HOURS') || '1');
  if (isNaN(thresholdHours) || thresholdHours <= 0) thresholdHours = 1;
  var overdueRows = listOverdueFirstInterviews(thresholdHours);
  var unsentRows = overdueRows.filter(function(r) { return !r.first_interview_notification_sent; });

  var diag = {
    hasTrigger: triggerPermissionError ? 'unknown' : (triggerInfo.length > 0),
    triggerCount: triggerPermissionError ? 'unknown' : triggerInfo.length,
    triggers: triggerInfo,
    triggerPermissionError: triggerPermissionError || '',
    notificationChannelConfigured: !!channel,
    notificationChannel: channel || '未設定',
    thresholdHours: thresholdHours,
    overdueCount: overdueRows.length,
    unsentCount: unsentRows.length,
    sampleUnsent: unsentRows.slice(0, 5),
    now: new Date().toISOString()
  };

  Logger.log('[diagnoseCronCheckFirstInterviews] ' + JSON.stringify(diag));
  return diag;
}

/**
 * 1次面接「面接後リマインド」用の定期トリガーを作成（重複は削除）
 * @param {number} everyMinutes 実行間隔（分）。既定15分
 */
function ensureFirstInterviewReminderTrigger(everyMinutes) {
  var handler = 'cronCheckFirstInterviews';
  var minutes = parseInt(everyMinutes || getProperty('FIRST_INTERVIEW_REMINDER_INTERVAL_MINUTES') || '15', 10);
  if (isNaN(minutes) || minutes < 1) minutes = 15;
  if (minutes > 60) minutes = 60;

  var triggers = ScriptApp.getProjectTriggers();
  var deleted = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(triggers[i]);
      deleted++;
    }
  }

  var trigger = ScriptApp.newTrigger(handler)
    .timeBased()
    .everyMinutes(minutes)
    .create();

  var result = {
    handler: handler,
    deleted: deleted,
    createdTriggerId: trigger.getUniqueId(),
    intervalMinutes: minutes
  };
  Logger.log('[ensureFirstInterviewReminderTrigger] ' + JSON.stringify(result));
  return result;
}

function sendFirstInterviewReminderNotification(applicant, slackChannel) {
  var parsedWhen = parseDateValue_(applicant.interview_date);
  var when = parsedWhen
    ? Utilities.formatDate(parsedWhen, 'Asia/Tokyo', 'yyyy/MM/dd HH:mm')
    : '未設定';
  var assignee = applicant.assignee_email || '未設定';
  var text = "⏰ *1次面接後フォローが未対応です*\n"
    + "候補者: *" + (applicant.name || '-') + "*\n"
    + "担当者: `" + assignee + "`\n"
    + "1次面接日時: `" + when + "`\n"
    + "面接終了から1時間以上経過しています。ステータス更新をお願いします。";

  return sendSlackRequest('chat.postMessage', {
    channel: slackChannel,
    text: "1次面接のステータス更新リマインド",
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: text } },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: '1次結果を入力する', emoji: true },
            style: 'primary',
            value: String(applicant.id || ''),
            action_id: 'btn_evaluate_first'
          }
        ]
      },
      { type: 'context', elements: [{ type: 'mrkdwn', text: 'Applicant ID: `' + String(applicant.id || '-') + '`' }] }
    ]
  });
}

/**
 * 手動確認用: しきい値(時間)以上、1次面接後に未更新の候補者を抽出
 * 例: listOverdueFirstInterviews(3)
 */
function listOverdueFirstInterviews(hoursThreshold) {
  var hours = parseFloat(hoursThreshold || '3');
  if (isNaN(hours) || hours <= 0) hours = 3;
  var now = new Date();
  var thresholdMs = hours * 60 * 60 * 1000;

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0];
  var idx = {};
  headers.forEach(function(h, i) { idx[String(h || '').trim()] = i; });

  var out = [];
  for (var i = 1; i < data.length; i++) {
    var status = String(data[i][idx['status']] || '').trim();
    var interviewDate = data[i][idx['interview_date']];
    if (status !== '1次面接待ち' || !interviewDate) continue;

    var d = parseDateValue_(interviewDate);
    if (!d || isNaN(d.getTime())) continue;
    var elapsedMs = now.getTime() - d.getTime();
    if (elapsedMs <= thresholdMs) continue;

    out.push({
      id: data[i][idx['id']],
      name: data[i][idx['name']],
      assignee_email: data[i][idx['assignee_email']],
      status: status,
      interview_date: interviewDate,
      elapsed_hours: Math.round((elapsedMs / (60 * 60 * 1000)) * 10) / 10,
      first_interview_notification_sent: idx['first_interview_notification_sent'] !== undefined
        ? data[i][idx['first_interview_notification_sent']]
        : ''
    });
  }
  Logger.log('[listOverdueFirstInterviews] hours=' + hours + ' count=' + out.length + ' data=' + JSON.stringify(out));
  return out;
}

/**
 * 手動再通知: 既に3時間以上経過している候補者をSlackへ一括通知
 * @param {number} hoursThreshold - しきい値(時間)。デフォルト3
 * @param {boolean} includeAlreadySent - trueなら送信済みフラグがtrueでも再送
 */
function sendBackfillFirstInterviewReminders(hoursThreshold, includeAlreadySent) {
  var rows = listOverdueFirstInterviews(hoursThreshold);
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idx = {};
  headers.forEach(function(h, i) { idx[String(h || '').trim()] = i; });

  var notifCol = idx['first_interview_notification_sent'];
  if (notifCol === undefined) {
    notifCol = headers.length;
    sheet.getRange(1, notifCol + 1).setValue('first_interview_notification_sent');
    headers.push('first_interview_notification_sent');
    idx['first_interview_notification_sent'] = notifCol;
  }

  var slackChannel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!slackChannel) throw new Error('SLACK_FIRST_INTERVIEW_CHANNEL または SLACK_FINAL_INTERVIEW_CHANNEL を設定してください。');

  var sentCount = 0;
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!includeAlreadySent && row.first_interview_notification_sent) continue;

    var resendRes = sendFirstInterviewReminderNotification(row, slackChannel);
    if (!(resendRes && resendRes.ok)) {
      Logger.log('[sendBackfillFirstInterviewReminders] notify failed applicantId=' + row.id + ' response=' + JSON.stringify(resendRes));
      continue;
    }
    sentCount++;

    // 実データ側へ送信済みを反映
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][idx['id']]).trim() === String(row.id).trim()) {
        sheet.getRange(r + 1, notifCol + 1).setValue('true');
        break;
      }
    }
  }
  Logger.log('[sendBackfillFirstInterviewReminders] total=' + rows.length + ' sent=' + sentCount + ' includeAlreadySent=' + !!includeAlreadySent);
  return { totalCandidates: rows.length, sent: sentCount, includeAlreadySent: !!includeAlreadySent };
}

function parseDateValue_(v) {
  if (!v) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? null : v;
  }
  var s = String(v).trim();
  if (!s) return null;

  // ISO形式（タイムゾーン付き）はそのまま解釈
  if (/^\d{4}-\d{2}-\d{2}T.*([zZ]|[+\-]\d{2}:\d{2})$/.test(s)) {
    var iso = new Date(s);
    return isNaN(iso.getTime()) ? null : iso;
  }

  // "yyyy/MM/dd HH:mm" などタイムゾーンなしはJSTとして扱う
  s = s.replace(/\//g, '-');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    s = s + 'T00:00:00+09:00';
  } else if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/.test(s)) {
    s = s.replace(/\s+/, 'T') + ':00+09:00';
  } else if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(s)) {
    s = s.replace(/\s+/, 'T') + '+09:00';
  }

  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 不合格メールの送信キューを処理する（想定: 15分おき）
 * - status が 1次不合格 / 最終不合格
 * - rejection_email_scheduled_for <= now
 * - rejection_email_sent_at が空
 */
function cronSendScheduledRejectionEmails() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { total: 0, due: 0, sent: 0, failed: 0 };

  var headers = data[0];
  var idCol = headers.indexOf('id');
  var statusCol = headers.indexOf('status');
  var scheduledCol = ensureApplicantColumn_(sheet, headers, 'rejection_email_scheduled_for');
  var sentAtCol = ensureApplicantColumn_(sheet, headers, 'rejection_email_sent_at');
  if (idCol === -1 || statusCol === -1) throw new Error('id/status 列が見つかりません');

  var now = new Date();
  var due = 0;
  var sent = 0;
  var failed = 0;

  for (var i = 1; i < data.length; i++) {
    var id = String(data[i][idCol] || '').trim();
    if (!id) continue;

    var status = String(data[i][statusCol] || '').trim();
    if (status !== '1次不合格' && status !== '最終不合格') continue;

    var sentAtRaw = String(data[i][sentAtCol] || '').trim();
    if (sentAtRaw) continue;

    var scheduledAt = parseDateValue_(data[i][scheduledCol]);
    if (!scheduledAt) continue;
    if (scheduledAt.getTime() > now.getTime()) continue;
    due++;

    var res = sendRejectionEmail(id);
    if (res && res.success) {
      sheet.getRange(i + 1, sentAtCol + 1).setValue(new Date());
      sent++;
    } else {
      failed++;
      Logger.log('[cronSendScheduledRejectionEmails] send failed applicantId=' + id + ' result=' + JSON.stringify(res));
    }
  }

  Logger.log('[cronSendScheduledRejectionEmails] due=' + due + ' sent=' + sent + ' failed=' + failed);
  return { total: data.length - 1, due: due, sent: sent, failed: failed };
}

/**
 * 「社員情報登録中」へ変更してから1日経過した応募者のステータスを配属先チーム名に自動更新するバッチ処理
 */
function cronProcessTeamAssignments() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { total: 0, processed: 0, skipped: 0 };

  var headers = data[0];
  var idCol = headers.indexOf('id');
  var statusCol = headers.indexOf('status');
  var teamCol = headers.indexOf('assigned_team');
  var scheduledCol = ensureApplicantColumn_(sheet, headers, 'team_assignment_scheduled_for');
  var assignedAtCol = ensureApplicantColumn_(sheet, headers, 'team_assigned_at');

  if (idCol === -1 || statusCol === -1) throw new Error('id/status 列が見つかりません');

  var now = new Date();
  var processed = 0;
  var skipped = 0;

  for (var i = 1; i < data.length; i++) {
    var id = String(data[i][idCol] || '').trim();
    if (!id) continue;

    var status = String(data[i][statusCol] || '').trim();
    if (status !== '社員情報登録中') continue;

    var scheduledAt = parseDateValue_(data[i][scheduledCol]);
    if (!scheduledAt) continue;
    
    // 予定時刻を過ぎているか判定
    if (scheduledAt.getTime() > now.getTime()) {
      skipped++;
      continue;
    }

    var assignedTeam = String(data[i][teamCol] || '').trim();
    var newStatus = assignedTeam || '配属先未定';

    // ステータスをアサイン先チーム名に更新し、予定日時をクリア、配属確定日時を記録
    sheet.getRange(i + 1, statusCol + 1).setValue(newStatus);
    sheet.getRange(i + 1, scheduledCol + 1).setValue('');
    sheet.getRange(i + 1, assignedAtCol + 1).setValue(now);
    processed++;

    Logger.log('[cronProcessTeamAssignments] Updated applicant ' + id + ' to ' + newStatus);
  }

  Logger.log('[cronProcessTeamAssignments] processed=' + processed + ' skipped=' + skipped);
  return { total: data.length - 1, processed: processed, skipped: skipped };
}

/**
 * 毎週日曜10時に実行し、直近1週間でチーム配属されたメンバーの名刺発行依頼をSlackに通知するバッチ処理
 */
function cronRequestBusinessCards() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { total: 0, sent: 0, skipped: 0 };

  var headers = data[0];
  var idCol = headers.indexOf('id');
  var nameCol = headers.indexOf('name');
  var romanAlphabetCol = headers.indexOf('roman_alphabet');
  var teamCol = headers.indexOf('assigned_team');
  var assignedAtCol = headers.indexOf('team_assigned_at');
  
  if (idCol === -1 || nameCol === -1 || assignedAtCol === -1 || teamCol === -1) {
    Logger.log('[cronRequestBusinessCards] 必要な列が存在しないためスキップします (team_assigned_atなどが無いか、まだ一度も処理されていません)');
    return { error: 'Missing required columns' };
  }
  
  var requestedAtCol = ensureApplicantColumn_(sheet, headers, 'business_card_requested_at');

  var now = new Date();
  var oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  var targetMembersByTeam = {};
  var matchCount = 0;

  for (var i = 1; i < data.length; i++) {
    var id = String(data[i][idCol] || '').trim();
    if (!id) continue;

    var assignedAt = parseDateValue_(data[i][assignedAtCol]);
    if (!assignedAt) continue;

    var requestedAtRaw = String(data[i][requestedAtCol] || '').trim();
    if (requestedAtRaw) continue; // 既に依頼済み

    // 配属日時が1週間以内か判定
    if (assignedAt.getTime() < oneWeekAgo.getTime() || assignedAt.getTime() > now.getTime()) {
      continue;
    }

    var team = String(data[i][teamCol] || '').trim() || '配属先未定';
    var name = String(data[i][nameCol] || '').trim() || '名前なし';
    var romanAlphabet = romanAlphabetCol > -1 ? String(data[i][romanAlphabetCol] || '').trim() : '';
    if (!targetMembersByTeam[team]) {
      targetMembersByTeam[team] = [];
    }
    targetMembersByTeam[team].push({
      row: i + 1,
      id: id,
      name: name,
      romanAlphabet: romanAlphabet,
      team: team
    });
    matchCount++;
  }

  if (matchCount === 0) {
    Logger.log('[cronRequestBusinessCards] 直近1週間の新規配属メンバー（未依頼）はいませんでした。');
    return { result: 'no_targets' };
  }

  // Slackメッセージ構築
  var blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: "📇 【名刺発行依頼】新規配属メンバー", emoji: true }
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: "以下のメンバーが直近1週間で各チームへ配属されました。\\n名刺の発行手続きをお願いいたします。" }
    }
  ];

  for (var teamName in targetMembersByTeam) {
    if (!targetMembersByTeam.hasOwnProperty(teamName)) continue;
    
    var membersList = targetMembersByTeam[teamName].map(function(m) {
      var lines = [
        "• *氏名* " + m.name,
        "  *ローマ字* " + (m.romanAlphabet || '未登録')
      ];
      return lines.join("\\n");
    }).join("\\n");

    blocks.push({ type: "divider" });
    blocks.push({
      type: "section",
      text: { type: "mrkdwn", text: "*■ " + teamName + "*\\n" + membersList }
    });
  }

  // Slackへ送信
  var channel = getProperty('SLACK_BUSINESS_CARD_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!channel) {
    Logger.log('[cronRequestBusinessCards] エラー: SLACK_BUSINESS_CARD_CHANNEL が設定されていません。');
    return { error: 'Channel not configured' };
  }

  var res = sendSlackRequest('chat.postMessage', {
    channel: channel,
    blocks: blocks,
    text: "名刺発行依頼: " + matchCount + "名の新規配属メンバーがいます。"
  });

  if (res && res.ok) {
    // 成功したら依頼済み日時を記録
    for (var t in targetMembersByTeam) {
      if (!targetMembersByTeam.hasOwnProperty(t)) continue;
      var mems = targetMembersByTeam[t];
      for (var j = 0; j < mems.length; j++) {
        sheet.getRange(mems[j].row, requestedAtCol + 1).setValue(now);
      }
    }
    Logger.log('[cronRequestBusinessCards] ' + matchCount + '名の依頼をSlackへ送信完了しました。');
    return { success: true, count: matchCount };
  } else {
    Logger.log('[cronRequestBusinessCards] Slack通知に失敗しました: ' + JSON.stringify(res));
    return { success: false, error: 'Slack api error', details: res };
  }
}

function recreateScheduledRejectionEmailTrigger() {
  var handler = 'cronSendScheduledRejectionEmails';
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  var trigger = ScriptApp.newTrigger(handler).timeBased().everyMinutes(15).create();
  Logger.log('[recreateScheduledRejectionEmailTrigger] created trigger=' + trigger.getUniqueId());
  return {
    success: true,
    handler: handler,
    triggerId: trigger.getUniqueId(),
    schedule: 'every 15 minutes'
  };
}

function sendApplicantInterviewReminderEmail_(applicant, isFinal) {
  var email = String(applicant.email || '').trim();
  if (!email) return { success: false, skipped: true, reason: 'email_not_set' };

  var when = parseDateValue_(isFinal ? applicant.final_interview_date : applicant.interview_date);
  if (!when) return { success: false, skipped: true, reason: 'interview_date_invalid' };

  var meetUrl = String(isFinal ? applicant.final_meet_url : applicant.meet_url || '').trim();
  var dateStr = Utilities.formatDate(when, 'Asia/Tokyo', 'yyyy年MM月dd日(EEE) HH:mm');
  var interviewLabel = isFinal ? '最終面接' : '1次面接';
  var fullNameJa = String(applicant.name || '').trim();
  var lastNameJa = fullNameJa.split(/[\s　]+/)[0] || fullNameJa || '応募者';
  var subject = '【ATS】明日の' + interviewLabel + 'のご案内';

  var html = [
    '<p>' + lastNameJa + ' 様</p>',
    '<p>お世話になっております。採用チームです。</p>',
    '<p>明日は <strong>' + interviewLabel + '</strong> を予定しておりますので、前日リマインドのご連絡です。</p>',
    '<table style="border-collapse:collapse;margin:16px 0;">',
    '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">日時</td><td style="padding:6px 12px;">' + dateStr + '</td></tr>',
    '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">形式</td><td style="padding:6px 12px;">オンライン（Google Meet）</td></tr>',
    '  <tr><td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Meet URL</td><td style="padding:6px 12px;">' + (meetUrl ? '<a href="' + meetUrl + '">' + meetUrl + '</a>' : '未設定') + '</td></tr>',
    '</table>',
    '<p>お時間になりましたら、上記リンクよりご参加ください。</p>',
    '<p>どうぞよろしくお願いいたします。</p>',
    '<p>--------------------------------------------------<br/>採用チーム<br/>ATS System<br/>--------------------------------------------------</p>'
  ].join('\n');

  MailApp.sendEmail({
    to: email,
    subject: subject,
    htmlBody: html
  });

  Logger.log('[sendApplicantInterviewReminderEmail_] sent type=' + interviewLabel + ' email=' + email);
  return { success: true, email: email, interviewType: interviewLabel };
}

function cronSendApplicantInterviewReminders() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { firstDue: 0, firstSent: 0, finalDue: 0, finalSent: 0, failed: 0 };

  var headers = data[0];
  var idx = {};
  headers.forEach(function(h, i) { idx[String(h || '').trim()] = i; });

  var firstSentCol = ensureApplicantColumn_(sheet, headers, 'first_interview_applicant_reminder_sent_at');
  var finalSentCol = ensureApplicantColumn_(sheet, headers, 'final_interview_applicant_reminder_sent_at');
  idx['first_interview_applicant_reminder_sent_at'] = firstSentCol;
  idx['final_interview_applicant_reminder_sent_at'] = finalSentCol;

  var tomorrowKey = Utilities.formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000), 'Asia/Tokyo', 'yyyy-MM-dd');
  var firstDue = 0;
  var firstSent = 0;
  var finalDue = 0;
  var finalSent = 0;
  var failed = 0;

  function toObj_(row) {
    var out = {};
    for (var i = 0; i < headers.length; i++) out[headers[i]] = row[i];
    return out;
  }

  function isTomorrowJst_(v) {
    var d = parseDateValue_(v);
    if (!d) return false;
    return Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd') === tomorrowKey;
  }

  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    var applicant = toObj_(row);

    if (isTomorrowJst_(row[idx['interview_date']])) {
      firstDue++;
      if (!String(row[firstSentCol] || '').trim()) {
        var firstRes = sendApplicantInterviewReminderEmail_(applicant, false);
        if (firstRes && firstRes.success) {
          sheet.getRange(r + 1, firstSentCol + 1).setValue(new Date());
          firstSent++;
        } else if (!(firstRes && firstRes.skipped)) {
          failed++;
        }
      }
    }

    if (isTomorrowJst_(row[idx['final_interview_date']])) {
      finalDue++;
      if (!String(row[finalSentCol] || '').trim()) {
        var finalRes = sendApplicantInterviewReminderEmail_(applicant, true);
        if (finalRes && finalRes.success) {
          sheet.getRange(r + 1, finalSentCol + 1).setValue(new Date());
          finalSent++;
        } else if (!(finalRes && finalRes.skipped)) {
          failed++;
        }
      }
    }
  }

  Logger.log('[cronSendApplicantInterviewReminders] firstDue=' + firstDue + ' firstSent=' + firstSent + ' finalDue=' + finalDue + ' finalSent=' + finalSent + ' failed=' + failed);
  return { firstDue: firstDue, firstSent: firstSent, finalDue: finalDue, finalSent: finalSent, failed: failed, tomorrowKey: tomorrowKey };
}

function ensureDailyApplicantInterviewReminderTrigger() {
  var handler = 'cronSendApplicantInterviewReminders';
  var triggers = ScriptApp.getProjectTriggers();
  var deleted = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(triggers[i]);
      deleted++;
    }
  }

  var trigger = ScriptApp.newTrigger(handler)
    .timeBased()
    .atHour(19)
    .everyDays(1)
    .inTimezone('Asia/Tokyo')
    .create();

  var result = {
    handler: handler,
    deleted: deleted,
    createdTriggerId: trigger.getUniqueId(),
    timezone: 'Asia/Tokyo',
    hour: 19
  };
  Logger.log('[ensureDailyApplicantInterviewReminderTrigger] ' + JSON.stringify(result));
  return result;
}

function sendNoShowCheckRequestByApplicantId(applicantId, interviewType) {
  var normalizedType = String(interviewType || 'first').trim().toLowerCase() === 'final' ? 'final' : 'first';
  var applicant = findApplicantById_(applicantId);
  var interviewDate = normalizedType === 'final' ? applicant['final_interview_date'] : applicant['interview_date'];
  var meetUrl = normalizedType === 'final' ? applicant['final_meet_url'] : applicant['meet_url'];
  var interviewer = normalizedType === 'final' ? applicant['final_assignee_email'] : applicant['assignee_email'];
  var sentAtColName = normalizedType === 'final' ? 'final_no_show_request_sent_at' : 'first_no_show_request_sent_at';
  var interviewLabel = normalizedType === 'final' ? '最終面接' : '1次面接';

  var parsedDate = parseDateValue_(interviewDate);
  if (!parsedDate) throw new Error(interviewLabel + ' の日時が未設定です。');

  var channel = getProperty('SLACK_APPLICANT_CONFIRM_CHANNEL')
    || getProperty('SLACK_FIRST_INTERVIEW_CHANNEL')
    || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!channel) throw new Error('Slack 通知チャンネルが設定されていません。SLACK_APPLICANT_CONFIRM_CHANNEL を設定してください。');

  var sheet = getSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var sentAtCol = ensureApplicantColumn_(sheet, headers, sentAtColName);
  var idCol = headers.indexOf('id');
  var rowNum = -1;
  var sentAtRaw = '';
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idCol] || '').trim() === String(applicantId).trim()) {
      rowNum = i + 1;
      sentAtRaw = String(data[i][sentAtCol] || '').trim();
      break;
    }
  }
  if (rowNum === -1) throw new Error('指定された応募者が見つかりません: ' + applicantId);
  if (sentAtRaw) {
    return {
      success: true,
      skipped: true,
      reason: 'already_sent',
      applicantId: applicantId,
      interviewType: normalizedType,
      sentAt: sentAtRaw
    };
  }

  var when = Utilities.formatDate(parsedDate, 'Asia/Tokyo', 'yyyy/MM/dd(EEE) HH:mm');
  var text = [
    '【各種依頼】応募者確認依頼',
    '対象: *' + (applicant['name'] || '-') + '*',
    '媒体: `' + (applicant['recruiting_channel'] || '未設定') + '`',
    '面接種別: `' + interviewLabel + '`',
    '予定時刻: `' + when + '`',
    '担当者: `' + (interviewer || '未設定') + '`',
    '個人メール: `' + (applicant['email'] || '未設定') + '`',
    '電話番号: `' + (applicant['phone'] || '未設定') + '`',
    'Meet: ' + (meetUrl || '-'),
    '',
    '応募者が面接に入室していないため、連絡確認をお願いします。'
  ].join('\n');

  var response = sendSlackRequest('chat.postMessage', {
    channel: channel,
    text: '【各種依頼】応募者確認依頼',
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: '📨 各種依頼: 応募者確認依頼', emoji: true } },
      { type: 'section', text: { type: 'mrkdwn', text: text } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: 'Applicant ID: `' + String(applicantId) + '` / type: `' + normalizedType + '`' }] }
    ]
  });

  if (!response || !response.ok) {
    throw new Error('Slack送信に失敗しました: ' + JSON.stringify(response));
  }

  sheet.getRange(rowNum, sentAtCol + 1).setValue(new Date());
  Logger.log('[sendNoShowCheckRequestByApplicantId] applicantId=' + applicantId + ' type=' + normalizedType + ' channel=' + channel);
  return {
    success: true,
    applicantId: applicantId,
    interviewType: normalizedType,
    channel: channel,
    sentAtJst: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm')
  };
}

/**
 * 毎晩22:00に実行する想定:
 * 翌日の1次面接/最終面接の予定をSlackへ通知する
 * - 1次: SLACK_FIRST_INTERVIEW_CHANNEL
 * - 最終: SLACK_FINAL_INTERVIEW_CHANNEL
 */
function cronNotifyTomorrowInterviews() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  if (!sheet) throw new Error('Applicants シートが見つかりません');

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { firstCount: 0, finalCount: 0 };

  var headers = data[0];
  var idx = {};
  headers.forEach(function(h, i) { idx[String(h || '').trim()] = i; });

  function val(row, key) {
    var i = idx[key];
    return i === undefined ? '' : row[i];
  }

  // 1次チャンネル未設定時は最終チャンネルへフォールバック
  var firstChannel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  var finalChannel = getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');

  var tomorrowKey = Utilities.formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000), 'Asia/Tokyo', 'yyyy-MM-dd');

  function isTomorrowJst(v) {
    var d = parseDateValue_(v);
    if (!d) return false;
    return Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd') === tomorrowKey;
  }

  var firstRows = [];
  var finalRows = [];
  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    if (isTomorrowJst(val(row, 'interview_date'))) {
      firstRows.push({
        id: val(row, 'id'),
        name: val(row, 'name'),
        interviewer: val(row, 'assignee_email'),
        time: val(row, 'interview_date'),
        meet: val(row, 'meet_url')
      });
    }
    if (isTomorrowJst(val(row, 'final_interview_date'))) {
      finalRows.push({
        id: val(row, 'id'),
        name: val(row, 'name'),
        interviewer: val(row, 'final_assignee_email'),
        time: val(row, 'final_interview_date'),
        meet: val(row, 'final_meet_url')
      });
    }
  }

  function formatTime(v) {
    if (!v) return '-';
    var d = parseDateValue_(v);
    if (!d || isNaN(d.getTime())) return String(v);
    return Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy/MM/dd(EEE) HH:mm');
  }

  function buildText(title, rows) {
    if (!rows.length) return '明日の予定はありません。';
    var maxChars = 2800; // Slack section text上限(3000)より少し小さめ
    var lines = ['*' + title + '*', '対象件数: ' + rows.length + '件', ''];
    var added = 0;
    for (var i = 0; i < rows.length; i++) {
      var it = rows[i];
      var block = [
        (i + 1) + '. *' + (it.name || '-') + '*',
        '担当: `' + (it.interviewer || '-') + '`',
        '時間: `' + formatTime(it.time) + '`',
        'Meet: ' + (it.meet || '-'),
        'ID: `' + (it.id || '-') + '`',
        ''
      ];
      var nextText = lines.concat(block).join('\n');
      if (nextText.length > maxChars) break;
      lines = lines.concat(block);
      added++;
    }
    var omitted = rows.length - added;
    if (omitted > 0) {
      lines.push('…他 ' + omitted + '件（詳細はATSで確認）');
    }
    return lines.join('\n');
  }

  var firstError = '';
  var finalError = '';
  if (firstChannel) {
    var firstRes = sendSlackRequest('chat.postMessage', {
      channel: firstChannel,
      text: '【明日の1次面接リマインド】',
      blocks: [
        { type: 'header', text: { type: 'plain_text', text: '📅 明日の1次面接リマインド', emoji: true } },
        { type: 'section', text: { type: 'mrkdwn', text: buildText('1次面接予定', firstRows) } }
      ]
    });
    Logger.log('[cronNotifyTomorrowInterviews] first notify response=' + JSON.stringify(firstRes));
    if (!firstRes || !firstRes.ok) {
      // 1次チャンネルが見つからない場合は最終チャンネルへフォールバック送信
      if (
        firstRes &&
        String(firstRes.error || '') === 'channel_not_found' &&
        finalChannel &&
        String(finalChannel) !== String(firstChannel)
      ) {
        var fallbackRes = sendSlackRequest('chat.postMessage', {
          channel: finalChannel,
          text: '【明日の1次面接リマインド】',
          blocks: [
            { type: 'header', text: { type: 'plain_text', text: '📅 明日の1次面接リマインド', emoji: true } },
            { type: 'section', text: { type: 'mrkdwn', text: buildText('1次面接予定', firstRows) } }
          ]
        });
        Logger.log('[cronNotifyTomorrowInterviews] first fallback notify response=' + JSON.stringify(fallbackRes));
        if (fallbackRes && fallbackRes.ok) {
          firstRes = fallbackRes;
        } else {
          firstError = '1次前日リマインド送信失敗(フォールバック含む): ' + JSON.stringify({ primary: firstRes, fallback: fallbackRes });
        }
      } else {
        firstError = '1次前日リマインド送信失敗: ' + JSON.stringify(firstRes);
      }
      Logger.log('[cronNotifyTomorrowInterviews] ' + firstError);
    }
  } else {
    Logger.log('[cronNotifyTomorrowInterviews] skip first notify: channel not configured');
  }

  if (finalChannel) {
    var finalRes = sendSlackRequest('chat.postMessage', {
      channel: finalChannel,
      text: '【明日の最終面接リマインド】',
      blocks: [
        { type: 'header', text: { type: 'plain_text', text: '📅 明日の最終面接リマインド', emoji: true } },
        { type: 'section', text: { type: 'mrkdwn', text: buildText('最終面接予定', finalRows) } }
      ]
    });
    Logger.log('[cronNotifyTomorrowInterviews] final notify response=' + JSON.stringify(finalRes));
    if (!finalRes || !finalRes.ok) {
      finalError = '最終前日リマインド送信失敗: ' + JSON.stringify(finalRes);
      Logger.log('[cronNotifyTomorrowInterviews] ' + finalError);
    }
  } else {
    Logger.log('[cronNotifyTomorrowInterviews] skip final notify: channel not configured');
  }

  Logger.log('[cronNotifyTomorrowInterviews] first=' + firstRows.length + ' final=' + finalRows.length);
  return {
    firstCount: firstRows.length,
    finalCount: finalRows.length,
    sentFirst: !!firstChannel,
    sentFinal: !!finalChannel,
    tomorrowKey: tomorrowKey,
    firstChannel: firstChannel || '',
    finalChannel: finalChannel || '',
    firstError: firstError,
    finalError: finalError
  };
}

/**
 * テスト用: 明日面接リマインドを今すぐ手動実行
 */
function testNotifyTomorrowInterviewsNow() {
  var result = cronNotifyTomorrowInterviews();
  Logger.log('[testNotifyTomorrowInterviewsNow] ' + JSON.stringify(result));
  return result;
}

/**
 * テスト用: 1回だけ実行される単発トリガーを作成
 * 例) scheduleOneTimeTomorrowReminderTest(1) -> 1分後に1回だけ実行
 */
function scheduleOneTimeTomorrowReminderTest(minutesFromNow) {
  var mins = parseInt(minutesFromNow || '1', 10);
  if (isNaN(mins) || mins < 1) mins = 1;

  var runAt = new Date(Date.now() + mins * 60 * 1000);
  var trigger = ScriptApp.newTrigger('cronNotifyTomorrowInterviews')
    .timeBased()
    .at(runAt)
    .create();

  var info = {
    message: '単発トリガーを作成しました',
    handler: 'cronNotifyTomorrowInterviews',
    runAt: runAt.toISOString(),
    triggerId: trigger.getUniqueId()
  };
  Logger.log('[scheduleOneTimeTomorrowReminderTest] ' + JSON.stringify(info));
  return info;
}

/**
 * 毎日22:00(JST)の定期トリガーを作成（重複トリガーは削除して1本化）
 */
function ensureDailyTomorrowInterviewReminderTrigger() {
  var handler = 'cronNotifyTomorrowInterviews';
  var triggers = ScriptApp.getProjectTriggers();
  var deleted = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(triggers[i]);
      deleted++;
    }
  }

  var trigger = ScriptApp.newTrigger(handler)
    .timeBased()
    .atHour(22)
    .everyDays(1)
    .inTimezone('Asia/Tokyo')
    .create();

  var result = {
    handler: handler,
    deleted: deleted,
    createdTriggerId: trigger.getUniqueId(),
    timezone: 'Asia/Tokyo',
    hour: 22
  };
  Logger.log('[ensureDailyTomorrowInterviewReminderTrigger] ' + JSON.stringify(result));
  return result;
}

/**
 * 前日リマインドの設定状態を診断
 */
function diagnoseTomorrowInterviewReminder() {
  var handler = 'cronNotifyTomorrowInterviews';
  var triggers = [];
  try {
    triggers = ScriptApp.getProjectTriggers()
      .filter(function(t) { return t.getHandlerFunction() === handler; })
      .map(function(t) {
        return {
          eventType: String(t.getEventType()),
          triggerSource: String(t.getTriggerSource()),
          uniqueId: t.getUniqueId()
        };
      });
  } catch (e) {
    triggers = [{ error: e.toString() }];
  }

  var firstChannel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL');
  var finalChannel = getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  var tomorrowKey = Utilities.formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000), 'Asia/Tokyo', 'yyyy-MM-dd');
  var firstCount = 0;
  var finalCount = 0;
  var sample = [];
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
    if (sheet) {
      var data = sheet.getDataRange().getValues();
      if (data.length > 1) {
        var headers = data[0];
        var idx = {};
        headers.forEach(function(h, i) { idx[String(h || '').trim()] = i; });
        for (var r = 1; r < data.length; r++) {
          var row = data[r];
          var firstDate = parseDateValue_(idx['interview_date'] === undefined ? '' : row[idx['interview_date']]);
          var finalDate = parseDateValue_(idx['final_interview_date'] === undefined ? '' : row[idx['final_interview_date']]);
          var firstHit = firstDate && Utilities.formatDate(firstDate, 'Asia/Tokyo', 'yyyy-MM-dd') === tomorrowKey;
          var finalHit = finalDate && Utilities.formatDate(finalDate, 'Asia/Tokyo', 'yyyy-MM-dd') === tomorrowKey;
          if (firstHit) firstCount++;
          if (finalHit) finalCount++;
          if ((firstHit || finalHit) && sample.length < 5) {
            sample.push({
              id: idx['id'] === undefined ? '' : row[idx['id']],
              name: idx['name'] === undefined ? '' : row[idx['name']],
              interview_date: idx['interview_date'] === undefined ? '' : row[idx['interview_date']],
              final_interview_date: idx['final_interview_date'] === undefined ? '' : row[idx['final_interview_date']]
            });
          }
        }
      }
    }
  } catch (scanErr) {
    sample = [{ error: scanErr.toString() }];
  }

  var diag = {
    hasDailyTrigger: triggers.length > 0 && !triggers[0].error,
    triggerCount: triggers.length,
    triggers: triggers,
    firstChannelConfigured: !!firstChannel,
    finalChannelConfigured: !!finalChannel,
    firstChannel: firstChannel || '未設定',
    finalChannel: finalChannel || '未設定',
    tomorrowKey: tomorrowKey,
    tomorrowFirstCount: firstCount,
    tomorrowFinalCount: finalCount,
    sampleTomorrowRows: sample,
    now: new Date().toISOString()
  };
  Logger.log('[diagnoseTomorrowInterviewReminder] ' + JSON.stringify(diag));
  return diag;
}

// ─────────────────────────────────────────────────────────────
// 最終面接結果 Slackモーダルインタラクション＆1時間後通知
// ─────────────────────────────────────────────────────────────

/**
 * テスト用：GASエディタから直接実行して、Slackに「合否入力ボタン」の通知を送信する
 * 実行方法：GASエディタで この関数を選択 → ▶ 実行
 */
function testFinalInterviewNotification() {
  var channel = getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!channel) {
    Logger.log('❌ SLACK_FINAL_INTERVIEW_CHANNEL が設定されていません');
    return;
  }

  // スプレッドシートから最初の応募者を取得してテスト
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idCol = headers.indexOf('id');
  var nameCol = headers.indexOf('name');

  var testApplicant;
  if (data.length > 1) {
    testApplicant = { id: data[1][idCol], name: data[1][nameCol] };
    Logger.log('📋 スプレッドシートの1人目の応募者を使用: ' + testApplicant.name);
  } else {
    testApplicant = { id: 'TEST-001', name: 'テスト太郎' };
    Logger.log('📋 ダミーデータを使用: ' + testApplicant.name);
  }

  Logger.log('📤 Slack通知を送信中...');
  sendFinalNotification(testApplicant, channel);
  Logger.log('✅ 送信完了！Slackのチャンネルを確認してください。ボタンを押すとモーダルが開きます。');
}

// トリガーで定期実行する関数（15分や30分おきに実行）
function cronCheckFinalInterviews() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return;
  var headers = data[0];
  var idCol = headers.indexOf('id');
  var nameCol = headers.indexOf('name');
  var statusCol = headers.indexOf('status');
  var dateCol = headers.indexOf('final_interview_date');

  var notifCol = headers.indexOf('final_notification_sent');
  if (notifCol === -1) {
    notifCol = headers.length;
    sheet.getRange(1, notifCol + 1).setValue('final_notification_sent');
    headers.push('final_notification_sent');
  }

  var now = new Date();
  var slackChannel = getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (!slackChannel) return;

  for (var i = 1; i < data.length; i++) {
    var status = data[i][statusCol];
    var dateStr = data[i][dateCol];
    var sent = data[i][notifCol];

    // ステータスが「最終面接待ち」で、まだ通知を送っておらず、日時が設定されているもの
    if (status === '最終面接待ち' && !sent && dateStr) {
      var meetTime = new Date(dateStr);
      // 面接開始時刻から1時間経過しているか？ ( 1時間 = 3600000 ms )
      if ((now.getTime() - meetTime.getTime()) > 60 * 60 * 1000) {
        var applicant = { id: data[i][idCol], name: data[i][nameCol] };
        
        sendFinalNotification(applicant, slackChannel);
        // 通知送信済みフラグを立てる
        sheet.getRange(i + 1, notifCol + 1).setValue('true');
      }
    }
  }
}

function sendFinalNotification(applicant, slackChannel) {
  var text = "面接お疲れ様でした！\n本日の最終面接(" + applicant.name + " 様)はいかがでしたか？\n以下のボタンから合否と配属候補チームを入力してください。";
  var blocks = [
    {
      "type": "section",
      "text": { "type": "mrkdwn", "text": text }
    },
    {
      "type": "actions",
      "elements": [
        {
          "type": "button",
          "text": { "type": "plain_text", "text": "合否・配属を入力する", "emoji": true },
          "style": "primary",
          "value": String(applicant.id),
          "action_id": "btn_evaluate_final"
        }
      ]
    }
  ];
  sendSlackRequest('chat.postMessage', {
    channel: slackChannel,
    blocks: blocks,
    text: "最終面接結果の入力依頼"
  });
}

function handleSlackInteraction(payload) {
  try {
    Logger.log('[handleSlackInteraction] type=' + payload.type + ' payload=' + JSON.stringify(payload));
    if (payload.type === 'interactive_message' || payload.type === 'block_actions') {
      if (!payload.actions || !payload.actions.length) {
        Logger.log('[handleSlackInteraction] actions が空です');
        return ContentService.createTextOutput('');
      }
      var actionId = payload.actions[0].action_id;
      if (actionId === 'btn_evaluate_first') {
        return openFirstEvaluationModal(payload);
      }
      if (actionId === 'btn_evaluate_final') {
        var applicantId = payload.actions[0].value;
        return openEvaluationModal(payload.trigger_id, applicantId);
      }
    } else if (payload.type === 'view_submission') {
      var dedupe = reserveSlackViewSubmission_(payload);
      if (dedupe.isDuplicate) {
        Logger.log('[handleSlackInteraction] duplicate view_submission skipped key=' + dedupe.key);
        return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
      }
      if (payload.view.callback_id === 'modal_evaluate_first') {
        return processFirstEvaluationSubmission(payload);
      }
      if (payload.view.callback_id === 'modal_evaluate_final') {
        return processEvaluationSubmission(payload);
      }
    }
    return ContentService.createTextOutput('');
  } catch (e) {
    Logger.log('[handleSlackInteraction] error: ' + e);
    return ContentService.createTextOutput(e.toString());
  }
}

function reserveSlackViewSubmission_(payload) {
  var view = (payload && payload.view) ? payload.view : {};
  var callbackId = String(view.callback_id || '');
  var viewId = String(view.id || '');
  var viewHash = String(view.hash || '');
  var metadata = String(view.private_metadata || '');
  var userId = String((payload && payload.user && payload.user.id) || '');
  var source = [callbackId, viewId, viewHash, metadata, userId].join('|');
  var key = 'slack_view_submission:' + Utilities.base64EncodeWebSafe(source).replace(/=+$/, '');

  var lock = LockService.getScriptLock();
  lock.waitLock(3000);
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get(key)) return { isDuplicate: true, key: key };
    cache.put(key, '1', 60 * 30); // 30分間は同一submissionを拒否
    return { isDuplicate: false, key: key };
  } finally {
    lock.releaseLock();
  }
}

function openFirstEvaluationModal(payload) {
  var triggerId = payload && payload.trigger_id ? payload.trigger_id : '';
  var applicantId = payload && payload.actions && payload.actions[0] ? payload.actions[0].value : '';
  if (!triggerId) throw new Error('trigger_id が取得できませんでした。');
  if (!applicantId) throw new Error('applicant_id(value) が取得できませんでした。');

  var view = {
    "type": "modal",
    "callback_id": "modal_evaluate_first",
    "private_metadata": applicantId,
    "title": { "type": "plain_text", "text": "1次面接結果の入力" },
    "submit": { "type": "plain_text", "text": "ATSに送信" },
    "close": { "type": "plain_text", "text": "キャンセル" },
    "blocks": [
      {
        "type": "input",
        "block_id": "blk_result",
        "element": {
          "type": "static_select",
          "action_id": "act_result",
          "placeholder": { "type": "plain_text", "text": "選択してください" },
          "options": [
            { "text": { "type": "plain_text", "text": "✅ 合格（最終面接調整へ進む）" }, "value": "最終面接調整中" },
            { "text": { "type": "plain_text", "text": "❌ 不合格" }, "value": "1次不合格" },
            { "text": { "type": "plain_text", "text": "⚠️ 連絡不能" }, "value": "1次前連絡不能" }
          ]
        },
        "label": { "type": "plain_text", "text": "1次面接結果" }
      },
      {
        "type": "input",
        "block_id": "blk_transcript_url",
        "optional": true,
        "element": {
          "type": "plain_text_input",
          "action_id": "act_transcript_url",
          "placeholder": { "type": "plain_text", "text": "https://docs.google.com/document/d/..." }
        },
        "label": { "type": "plain_text", "text": "文字起こしURL（Google Docs）" }
      },
      {
        "type": "input",
        "block_id": "blk_comment",
        "optional": true,
        "element": {
          "type": "plain_text_input",
          "action_id": "act_comment",
          "multiline": true,
          "placeholder": { "type": "plain_text", "text": "評価コメント・補足" }
        },
        "label": { "type": "plain_text", "text": "面接官コメント" }
      }
    ]
  };

  var resp = sendSlackRequest('views.open', { trigger_id: triggerId, view: view });
  if (!resp || !resp.ok) {
    throw new Error('views.open failed: ' + JSON.stringify(resp));
  }
  Logger.log('views.open(first) response: ' + JSON.stringify(resp));
  return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
}

function processFirstEvaluationSubmission(payload) {
  var applicantId = payload.view.private_metadata;
  var values = payload.view.state.values;

  var newStatus = values.blk_result.act_result.selected_option.value;
  var transcriptUrl = (values.blk_transcript_url.act_transcript_url.value || '').trim();
  var comment = (values.blk_comment.act_comment.value || '').trim();

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var colIndex = {};
  for (var h = 0; h < headers.length; h++) colIndex[String(headers[h] || '').trim()] = h;

  var applicantName = '不明';
  var rowNum = -1;
  var previousStatus = '';
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][colIndex['id']]).trim() === String(applicantId).trim()) {
      rowNum = i + 1;
      applicantName = data[i][colIndex['name']] || '不明';
      previousStatus = String(data[i][colIndex['status']] || '').trim();
      break;
    }
  }
  if (rowNum === -1) {
    Logger.log('[processFirstEvaluationSubmission] applicant not found: ' + applicantId);
    return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
  }

  // 1) ステータス・コメント更新
  if (colIndex['status'] !== undefined) {
    sheet.getRange(rowNum, colIndex['status'] + 1).setValue(newStatus);
  }
  if (colIndex['notes'] !== undefined) {
    var existingNotes = data[rowNum - 1][colIndex['notes']] || '';
    var noteLines = [
      '【1次面接結果（Slack）】',
      '結果: ' + newStatus,
      'コメント: ' + (comment || 'なし')
    ];
    if (transcriptUrl) noteLines.push('文字起こしURL: ' + transcriptUrl);
    var merged = existingNotes ? String(existingNotes) + '\n\n' + noteLines.join('\n') : noteLines.join('\n');
    sheet.getRange(rowNum, colIndex['notes'] + 1).setValue(merged);
  }
  if (colIndex['first_interview_notification_sent'] !== undefined) {
    sheet.getRange(rowNum, colIndex['first_interview_notification_sent'] + 1).setValue('true');
  }

  // 2) 文字起こしURLがある場合はAI解析して評価項目を反映
  var aiResult = null;
  var aiError = '';
  if (transcriptUrl) {
    try {
      aiResult = analyzeFirstInterviewFromGoogleDocs(transcriptUrl);
      applyAiEvaluationToApplicantRow(sheet, rowNum, colIndex, aiResult);
      Logger.log('[processFirstEvaluationSubmission] AI analysis applied for applicant=' + applicantId);
    } catch (e) {
      aiError = e.toString();
      Logger.log('[processFirstEvaluationSubmission] AI analysis failed: ' + aiError);
    }
  }

  SpreadsheetApp.flush();

  // 3) 通知
  var channel = getProperty('SLACK_FIRST_INTERVIEW_CHANNEL') || getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (channel) {
    var msg = '✅ ' + applicantName + ' さんの1次面接結果を登録しました。\n(結果: ' + newStatus + ')';
    if (transcriptUrl) {
      msg += aiError
        ? '\n⚠️ 文字起こし解析に失敗しました: ' + aiError
        : '\n🤖 文字起こし解析結果を詳細項目に反映しました。';
    }
    if (newStatus === '最終面接調整中') {
      msg += '\nℹ️ 最終面接調整依頼（notifyFinalInterview）は自動送信されます。';
    }
    sendSlackRequest('chat.postMessage', { channel: channel, text: msg });
  }

  // 4) 不合格時は翌日10:00(JST)にお祈りメール送信予約
  if (newStatus === '1次不合格' && previousStatus !== newStatus) {
    var scheduleResult = scheduleRejectionEmail(applicantId);
    Logger.log('[processFirstEvaluationSubmission] Rejection email scheduled: ' + JSON.stringify(scheduleResult));
  }

  // 5) 1次合格（最終面接調整中）になったら最終面接調整Slack通知を自動送信
  if (newStatus === '最終面接調整中' && previousStatus !== '最終面接調整中') {
    try {
      var autoLinks = buildFinalScheduleLinksForApplicant_(applicantId);
      var notifyRes = notifyFinalInterview(applicantId, autoLinks, null);
      Logger.log('[processFirstEvaluationSubmission] auto notifyFinalInterview: ' + JSON.stringify(notifyRes));
    } catch (nfErr) {
      Logger.log('[processFirstEvaluationSubmission] auto notifyFinalInterview failed: ' + nfErr.toString());
    }
  }

  return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
}

function analyzeFirstInterviewFromGoogleDocs(googleDocsUrl) {
  var transcript = fetchGoogleDocTextForAi_(googleDocsUrl);
  return analyzeFirstInterviewTranscriptWithGemini_(transcript);
}

function fetchGoogleDocTextForAi_(url) {
  var match = String(url || '').match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) throw new Error('Google DocsのURL形式が正しくありません。');
  var docId = match[1];
  var exportUrl = 'https://docs.google.com/document/d/' + docId + '/export?format=txt';

  var res = UrlFetchApp.fetch(exportUrl, { method: 'get', muteHttpExceptions: true, followRedirects: true });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    if (code === 403) throw new Error('Google Docsにアクセスできません。共有設定を確認してください。');
    throw new Error('Google Docs取得エラー: HTTP ' + code);
  }
  var text = res.getContentText() || '';
  if (!text.trim()) throw new Error('文字起こしテキストが空です。');
  return text;
}

function analyzeFirstInterviewTranscriptWithGemini_(transcript) {
  var apiKey = getProperty('GEMINI_API_KEY') || getProperty('GOOGLE_GENAI_API_KEY');
  if (!apiKey) throw new Error('GEMINI_API_KEY が Script Properties に設定されていません。');

  var prompt = [
    'あなたは優秀な採用担当者です。以下は1次面接の文字起こしテキストです。',
    'このテキストを丁寧に読み込み、以下の評価項目を"できる限り詳細に"埋めてください。',
    '判断できない・情報が不足している項目は空文字列 "" にしてください。',
    '',
    '【重要な記述ルール】',
    '- 各評価コメントは最低でも3〜5文程度で、具体的なエピソードや発言を引用しながら詳細に記述してください。',
    '- 「〜と感じた」のような曖昧な表現ではなく、面接内での具体的な発言内容や行動を根拠として記述してください。',
    '- 評価の結論だけでなく、「なぜそう評価したか」の理由も必ず含めてください。',
    '- 良い点と懸念点の両方があれば、両方記述してください。',
    '',
    '必ず以下のJSON形式のみで返答してください（余分な説明文・マークダウン記法は不要です）：',
    '{',
    '  "grade": "大学名と学年（例: 東京大学 3年、慶應義塾大学 M1など）。面接内で言及があれば記載。",',
    '  "graduate_year": "卒業予定年（例: 2026年）。面接内で言及があれば記載。",',
    '  "motivation": "原動力の強さと方向性（軸・主体性）についての詳細な評価。何が本人を動かしているか、将来のビジョンや軸は明確か、主体的に行動した経験はあるか等を、面接中の具体的な発言を引用しながら3〜5文以上で記述。",',
    '  "motivation_score": "1〜5の整数。原動力の強さと方向性のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",',
    '  "grit": "グリット力（粘り強さ・やり抜く力）についての詳細な評価。困難に直面した際の対応や、長期間コミットした経験、挫折からの立ち直りなどを、面接中の具体的なエピソードを引用しながら3〜5文以上で記述。",',
    '  "grit_score": "1〜5の整数。グリット力のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",',
    '  "client_aptitude": "クライアントワーク適性についての詳細な評価。対人コミュニケーション力、傾聴力、相手のニーズを汲み取る力、プレゼン・報告の経験などを、面接中の具体的な発言やエピソードを引用しながら3〜5文以上で記述。",',
    '  "client_aptitude_score": "1〜5の整数。クライアントワーク適性のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",',
    '  "intelligence_ai": "地頭の良さとAIへの感度・関心についての詳細な評価。論理的思考力、構造的な説明力、AIツールの活用経験や学習意欲などを、面接中の具体的な発言を引用しながら3〜5文以上で記述。",',
    '  "intelligence_ai_score": "1〜5の整数。地頭とAIへの感度のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",',
    '  "vexum_fit": "この組織・ポジションへのカルチャーフィットについての詳細な評価。スタートアップ志向、成長意欲、チームワーク、事業への共感度などを、面接中の具体的な発言を引用しながら3〜5文以上で記述。",',
    '  "vexum_fit_score": "1〜5の整数。カルチャーフィットのスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い"',
    '}',
    '',
    '面接の文字起こし：',
    '---',
    String(transcript || '').slice(0, 30000),
    '---'
  ].join('\n');

  var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(apiKey);
  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 4096 }
    })
  });

  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    throw new Error('Gemini APIエラー: HTTP ' + response.getResponseCode());
  }

  var geminiData = JSON.parse(response.getContentText());
  var rawText = '';
  try {
    rawText = geminiData.candidates[0].content.parts[0].text || '';
  } catch (e) {
    throw new Error('Geminiの応答形式が不正です。');
  }
  var jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Gemini応答からJSONを抽出できませんでした。');
  return JSON.parse(jsonMatch[0]);
}

function applyAiEvaluationToApplicantRow(sheet, rowNum, colIndex, ai) {
  if (!ai) return;

  var textKeys = [
    'grade', 'graduate_year',
    'motivation', 'grit', 'client_aptitude', 'intelligence_ai', 'vexum_fit'
  ];
  for (var i = 0; i < textKeys.length; i++) {
    var key = textKeys[i];
    if (colIndex[key] !== undefined && ai[key] !== undefined && ai[key] !== null && String(ai[key]).trim() !== '') {
      sheet.getRange(rowNum, colIndex[key] + 1).setValue(String(ai[key]));
    }
  }

  var scoreKeys = [
    'motivation_score', 'grit_score', 'client_aptitude_score', 'intelligence_ai_score', 'vexum_fit_score'
  ];
  for (var s = 0; s < scoreKeys.length; s++) {
    var scoreKey = scoreKeys[s];
    if (colIndex[scoreKey] !== undefined && ai[scoreKey] !== undefined && ai[scoreKey] !== null && String(ai[scoreKey]).trim() !== '') {
      var scoreNum = parseInt(String(ai[scoreKey]), 10);
      if (!isNaN(scoreNum)) {
        if (scoreNum < 1) scoreNum = 1;
        if (scoreNum > 5) scoreNum = 5;
        sheet.getRange(rowNum, colIndex[scoreKey] + 1).setValue(scoreNum);
      }
    }
  }
}

function buildFinalScheduleLinksForApplicant_(applicantId) {
  var applicants = getApplicants();
  var applicant = null;
  for (var i = 0; i < applicants.length; i++) {
    if (String(applicants[i].id).trim() === String(applicantId).trim()) {
      applicant = applicants[i];
      break;
    }
  }
  if (!applicant) return [];

  var baseUrl = getProperty('FINAL_SCHEDULE_BASE_URL') || getProperty('APP_BASE_URL') || getProperty('PORTAL_URL');
  if (!baseUrl) return [];
  baseUrl = String(baseUrl).replace(/\/+$/, '');

  var interviewers = [
    { label: '担当者A', email: getProperty('FINAL_INTERVIEWER_A') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_A') || '' },
    { label: '担当者B', email: getProperty('FINAL_INTERVIEWER_B') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_B') || '' },
    { label: '担当者C', email: getProperty('FINAL_INTERVIEWER_C') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_C') || '' },
    { label: '担当者D', email: getProperty('FINAL_INTERVIEWER_D') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_D') || '' },
    { label: '担当者E', email: getProperty('FINAL_INTERVIEWER_E') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_E') || '' },
    { label: '担当者F', email: getProperty('FINAL_INTERVIEWER_F') || getProperty('NEXT_PUBLIC_FINAL_INTERVIEWER_F') || '' }
  ].filter(function(p) { return p.email; });
  if (!interviewers.length) return [];

  var region = String(applicant.region || '');
  var eastPrefectures = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川'];
  var isEast = eastPrefectures.some(function(pref) { return region.indexOf(pref) !== -1; }) || ['東北', '関東'].some(function(area) { return region.indexOf(area) !== -1; });
  var targetInterviewers = interviewers.filter(function(p) {
    if (isEast) return p.label === '担当者A' || p.label === '担当者B';
    return p.label !== '担当者A' && p.label !== '担当者B';
  });
  if (!targetInterviewers.length) targetInterviewers = interviewers;

  var areaLabel = isEast ? '北海道・東北・関東エリア' : 'その他エリア';
  var interviewerEmails = targetInterviewers.map(function(p) { return p.email; }).join(',');
  var interviewerNames = targetInterviewers.map(function(p) { return String(p.email).split('@')[0]; }).join(' / ');

  var url = baseUrl + '/schedule/final'
    + '?interviewer_emails=' + encodeURIComponent(interviewerEmails)
    + '&applicant_id=' + encodeURIComponent(String(applicant.id || ''))
    + '&name=' + encodeURIComponent(String(applicant.name || ''))
    + '&email=' + encodeURIComponent(String(applicant.email || ''));

  return [{
    label: areaLabel + ' (' + interviewerNames + ')',
    url: url,
    areaLabel: areaLabel
  }];
}

function buildFirstScheduleLinkForApplicant_(applicantId) {
  var applicants = getApplicants();
  var applicant = null;
  for (var i = 0; i < applicants.length; i++) {
    if (String(applicants[i].id).trim() === String(applicantId).trim()) {
      applicant = applicants[i];
      break;
    }
  }
  if (!applicant) return '';

  var baseUrl = getProperty('APP_BASE_URL') || getProperty('PORTAL_URL') || getProperty('REGISTRATION_APP_URL');
  if (!baseUrl) return '';
  baseUrl = String(baseUrl).replace(/\/+$/, '');

  return baseUrl + '/schedule'
    + '?applicant_id=' + encodeURIComponent(String(applicant.id || ''))
    + '&name=' + encodeURIComponent(String(applicant.name || ''))
    + '&email=' + encodeURIComponent(String(applicant.email || ''));
}

function getRescheduleLinks(applicantId) {
  if (!applicantId) throw new Error('applicant_id is required');
  return {
    applicant_id: String(applicantId),
    first_link: buildFirstScheduleLinkForApplicant_(applicantId),
    final_links: buildFinalScheduleLinksForApplicant_(applicantId)
  };
}

function openEvaluationModal(triggerId, applicantId) {
  // Teamsシートからチーム一覧を動的に取得
  var teams = getTeams();
  var teamOptions = [];
  for (var t = 0; t < teams.length; t++) {
    teamOptions.push({
      "text": { "type": "plain_text", "text": teams[t].name },
      "value": teams[t].name
    });
  }
  // チームが0件の場合はダミーを1つ入れる（Slackは空のoptionsを許さない）
  if (teamOptions.length === 0) {
    teamOptions.push({ "text": { "type": "plain_text", "text": "未設定" }, "value": "未設定" });
  }

  var view = {
    "type": "modal",
    "callback_id": "modal_evaluate_final",
    "private_metadata": applicantId,
    "title": { "type": "plain_text", "text": "最終面接結果の入力" },
    "submit": { "type": "plain_text", "text": "ATSに送信" },
    "close": { "type": "plain_text", "text": "キャンセル" },
    "blocks": [
      {
        "type": "input",
        "block_id": "blk_result",
        "element": {
          "type": "static_select",
          "action_id": "act_result",
          "placeholder": { "type": "plain_text", "text": "選択してください" },
          "options": [
            { "text": { "type": "plain_text", "text": "✅ 最終合格" }, "value": "最終合格" },
            { "text": { "type": "plain_text", "text": "❌ 不合格" }, "value": "最終不合格" }
          ]
        },
        "label": { "type": "plain_text", "text": "合否結果" }
      },
      {
        "type": "input",
        "block_id": "blk_team",
        "optional": true,
        "element": {
          "type": "static_select",
          "action_id": "act_team",
          "placeholder": { "type": "plain_text", "text": "配属先を選択" },
          "options": teamOptions
        },
        "label": { "type": "plain_text", "text": "配属候補チーム" }
      },
      {
        "type": "input",
        "block_id": "blk_comment",
        "optional": true,
        "element": {
          "type": "plain_text_input",
          "action_id": "act_comment",
          "multiline": true,
          "placeholder": { "type": "plain_text", "text": "評価の詳細、フィードバック等" }
        },
        "label": { "type": "plain_text", "text": "面接官コメント" }
      }
    ]
  };
  
  var resp = sendSlackRequest('views.open', { trigger_id: triggerId, view: view });
  Logger.log('views.open response: ' + JSON.stringify(resp));
  return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
}

function processEvaluationSubmission(payload) {
  var applicantId = payload.view.private_metadata;
  var values = payload.view.state.values;
  
  var newStatus = values.blk_result.act_result.selected_option.value;
  var teamName = (values.blk_team.act_team.selected_option && values.blk_team.act_team.selected_option.value) || '';
  var comment = values.blk_comment.act_comment.value || '';
  
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPLICANTS_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idCol = headers.indexOf('id');
  var statusCol = headers.indexOf('status');
  var notesCol = headers.indexOf('notes');
  
  var teamCol = headers.indexOf('assigned_team');
  if (teamCol === -1) {
    teamCol = headers.length;
    sheet.getRange(1, teamCol + 1).setValue('assigned_team');
    headers.push('assigned_team');
  }

  var applicantName = '不明';
  var previousStatus = '';
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idCol]) === String(applicantId)) {
      applicantName = data[i][headers.indexOf('name')];
      previousStatus = statusCol > -1 ? String(data[i][statusCol] || '').trim() : '';
      if (statusCol > -1) sheet.getRange(i + 1, statusCol + 1).setValue(newStatus);
      sheet.getRange(i + 1, teamCol + 1).setValue(teamName);
      if (notesCol > -1) {
        var existingNotes = data[i][notesCol] || '';
        var newNote = existingNotes + "\n\n【最終面接結果】\n結果: " + newStatus + "\n配属候補: " + (teamName || "未定") + "\nコメント: " + comment;
        sheet.getRange(i + 1, notesCol + 1).setValue(newNote);
      }
      SpreadsheetApp.flush();
      break;
    }
  }

  // Submitされた結果を元通知チャンネルに返信
  var channel = getProperty('SLACK_FINAL_INTERVIEW_CHANNEL');
  if (channel) {
    sendSlackRequest('chat.postMessage', {
      channel: channel,
      text: "✅ " + applicantName + " さんの最終面接結果が登録されました。\n(結果: " + newStatus + " / チーム: " + (teamName || "未定") + ")"
    });
  }

  if (newStatus === '最終合格' && previousStatus !== '最終合格') {
    var contractRes = notifyContractRequestByApplicantId(applicantId, null);
    Logger.log('[processEvaluation] contract notification: ' + JSON.stringify(contractRes));
  }

  // 不合格の場合は翌日10:00(JST)にお祈りメール送信予約
  if ((newStatus === '1次不合格' || newStatus === '最終不合格') && previousStatus !== newStatus) {
    var scheduleResult = scheduleRejectionEmail(applicantId);
    Logger.log('[processEvaluation] Rejection email scheduled: ' + JSON.stringify(scheduleResult));
  } else if (newStatus === '社員情報登録中') {
    // 採用（内定）の場合はオンボーディング処理（アカウント作成と内定メール送信）を自動実行
    if (previousStatus === '社員情報登録中') {
      Logger.log('[processEvaluation] Skip onboarding because status already 社員情報登録中. applicantId=' + applicantId);
    } else {
      var transitionRes = notifyOnboardingTransitionByApplicantId_(applicantId, {
        assignedTeam: teamName,
        comment: comment
      });
      Logger.log('[processEvaluation] transition notifications: ' + JSON.stringify(transitionRes));
      try {
        var obResult = startOnboarding(applicantId, null, null);
        Logger.log('[processEvaluation] Onboarding started from Slack: ' + JSON.stringify(obResult));
        if (channel) {
          sendSlackRequest('chat.postMessage', {
            channel: channel,
            text: "✅ *" + applicantName + "* さんのオンボーディング処理（アカウント作成・招待メール送信）が自動完了しました！"
          });
        }
      } catch (obErr) {
        Logger.log('[processEvaluation] Onboarding failed: ' + obErr.toString());
        if (channel) {
          sendSlackRequest('chat.postMessage', {
            channel: channel,
            text: "⚠️ *" + applicantName + "* さんのステータスは「社員情報登録中」に変更されましたが、オンボーディングメールの自動送信に失敗しました。\n`理由: " + obErr.toString() + "`\n必要に応じてダッシュボードから手動でオンボーディング処理を実行してください。"
          });
        }
      }
    }
  }

  return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.JSON);
}

function generateEmailAddress(firstNameRomaji, lastNameRomaji, adminEmail) {
  var domain = getProperty('GOOGLE_DOMAIN');
  if(!domain) throw new Error("GOOGLE_DOMAIN is not set in Script Properties");
  var firstInitial = normalizeRomaji(firstNameRomaji).charAt(0);
  var firstNameFunc = normalizeRomaji(firstNameRomaji);
  var lastName = normalizeRomaji(lastNameRomaji);

  var baseUsername = firstInitial + '.' + lastName;
  var email = baseUsername + '@' + domain;

  if (!isEmailTaken(email, adminEmail)) return email;

  // 被った場合はイニシャルではなくフルネーム（ドット接続）で作成
  var fullNameUsername = firstNameFunc + '.' + lastName;
  var fullNameEmail = fullNameUsername + '@' + domain;

  if (!isEmailTaken(fullNameEmail, adminEmail)) return fullNameEmail;

  // それでも被る場合はエラー（通常はあり得ない想定）
  throw new Error('メールアドレス生成失敗（フルネームでも重複）: ' + fullNameUsername);
}

function isEmailTaken(email, adminEmail) {
  try {
    var response = callAdminDirectoryApi_('get', '/users/' + encodeURIComponent(email), null, adminEmail, true);
    return response.status === 200;
  } catch (e) {
    var msg = (e.message || '').toLowerCase();
    // 英語と日本語のエラー両方に対応
    if (msg.indexOf('not found') !== -1 || msg.indexOf('見つかりません') !== -1 || msg.indexOf('does not exist') !== -1) {
      return false;
    }
    // その他のエラー（権限不足・Advanced Service未設定など）はそのまま表示させる
    throw new Error('Workspace APIエラー: ' + e.message);
  }
}

function createWorkspaceAccount(email, firstName, lastName, firstNameJa, lastNameJa, password, adminEmail) {
  var orgUnitPath = getProperty('ORG_UNIT_PATH') || '/';
  var finalGivenName = firstNameJa || firstName;
  var finalFamilyName = lastNameJa || lastName;

  var userResource = {
    primaryEmail: email,
    name: {
      givenName: finalGivenName,
      familyName: finalFamilyName
    },
    password: password,
    changePasswordAtNextLogin: true,
    orgUnitPath: orgUnitPath
  };

  try {
    Logger.log('[INFO] createWorkspaceAccount request=' + JSON.stringify({
      primaryEmail: userResource.primaryEmail,
      givenName: userResource.name.givenName,
      familyName: userResource.name.familyName,
      orgUnitPath: userResource.orgUnitPath
    }));
    var createdUser = callAdminDirectoryApi_('post', '/users', userResource, adminEmail, false).body;
    Logger.log('[INFO] createWorkspaceAccount success primaryEmail=' + createdUser.primaryEmail);
    return createdUser;
  } catch (error) {
    Logger.log('[ERROR] createWorkspaceAccount: ' + error.message);
    throw new Error('Workspace アカウント作成失敗: ' + error.message);
  }
}

function callAdminDirectoryApi_(method, path, payload, adminEmail, muteHttpExceptions) {
  var actingAdminEmail = getWorkspaceAdminEmail_(adminEmail);
  Logger.log('[INFO] callAdminDirectoryApi method=' + method + ' path=' + path + ' actingAdminEmail=' + actingAdminEmail);
  var token = getAdminAccessToken_(actingAdminEmail);
  var options = {
    method: method,
    headers: {
      Authorization: 'Bearer ' + token
    },
    muteHttpExceptions: true
  };

  if (payload) {
    options.contentType = 'application/json; charset=utf-8';
    options.payload = JSON.stringify(payload);
  }

  var response = UrlFetchApp.fetch('https://admin.googleapis.com/admin/directory/v1' + path, options);
  var status = response.getResponseCode();
  var text = response.getContentText();
  var body = {};

  try {
    body = text ? JSON.parse(text) : {};
  } catch (e) {
    body = { raw: text };
  }

  if (status >= 400) {
    if (muteHttpExceptions && status === 404) {
      return { status: status, body: body };
    }

    var apiMessage = body && body.error && body.error.message ? body.error.message : text;
    var detail = {
      status: status,
      actingAdminEmail: actingAdminEmail,
      serviceAccountEmail: PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT_EMAIL') || '',
      response: body
    };
    Logger.log('[ERROR] callAdminDirectoryApi detail=' + JSON.stringify(detail));
    throw new Error('Workspace APIエラー: ' + apiMessage + ' / detail=' + JSON.stringify(detail));
  }

  return { status: status, body: body };
}

function getAdminAccessToken_(adminEmail) {
  Logger.log('[INFO] getAdminAccessToken adminEmail=' + adminEmail + ' scopes=admin.directory.user');
  return getServiceAccountAccessToken_(adminEmail, [
    'https://www.googleapis.com/auth/admin.directory.user'
  ]);
}

function getWorkspaceAdminEmail_(adminEmail) {
  var resolved = getProperty('ADMIN_EMAIL') || getProperty('WORKSPACE_ADMIN_EMAIL') || getProperty('DEFAULT_ADMIN_EMAIL') || adminEmail || Session.getEffectiveUser().getEmail();
  Logger.log('[INFO] getWorkspaceAdminEmail resolved=' + (resolved || '(empty)'));
  if (!resolved) {
    throw new Error('Workspace 管理者メールが未設定です。Script Properties の ADMIN_EMAIL または WORKSPACE_ADMIN_EMAIL を設定してください。');
  }
  return resolved;
}

function getAdminDirectoryUsers_() {
  if (typeof AdminDirectory === 'undefined' || !AdminDirectory) {
    throw new Error('AdminDirectory Advanced Service が未有効です。Apps Script の「サービス」で Admin SDK API を追加してください。');
  }

  if (!AdminDirectory.Users) {
    throw new Error('AdminDirectory.Users が利用できません。Apps Script の「サービス」で Admin SDK API が正しく追加されているか確認してください。');
  }

  return AdminDirectory.Users;
}

function inviteToSlack(email) {
  var result = inviteToSlackAdmin(email);
  if (result) return true;
  return inviteToSlackFallback(email);
}

function inviteToSlackAdmin(email) {
  try {
    var teamId = getSlackTeamId_();
    if (!teamId) return false;

    var result = sendSlackRequest('admin.users.invite', {
      email: email, team_id: teamId, channel_ids: ''
    }, 'admin');

    return result.ok;
  } catch (e) { return false; }
}

function inviteToSlackFallback(email) {
  try {
    var token = getProperty('SLACK_ADMIN_TOKEN');
    if (!token) return false;

    var url = 'https://slack.com/api/users.admin.invite';
    var options = {
      method: 'post', payload: { token: token, email: email }, muteHttpExceptions: true
    };
    var response = UrlFetchApp.fetch(url, options);
    var result = JSON.parse(response.getContentText());

    if (result.ok) return true;
    if (result.error === 'already_invited' || result.error === 'already_in_team') return true;

    return false;
  } catch (e) { return false; }
}

function getSlackTeamId_() {
  try {
    var result = sendSlackRequest('auth.test', {});
    return result.ok ? result.team_id : null;
  } catch (e) { return null; }
}

function generatePassword(length) {
  if (!length) length = parseInt(getProperty('DEFAULT_PASSWORD_LENGTH') || '12', 10);
  var uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var lowercase = 'abcdefghijklmnopqrstuvwxyz';
  var digits    = '0123456789';
  var symbols   = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  var allChars  = uppercase + lowercase + digits + symbols;
  var password = '';
  password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  password += digits.charAt(Math.floor(Math.random() * digits.length));
  password += symbols.charAt(Math.floor(Math.random() * symbols.length));
  for (var i = 4; i < length; i++) password += allChars.charAt(Math.floor(Math.random() * allChars.length));
  return password.split('').sort(function() { return 0.5 - Math.random(); }).join('');
}

function normalizeRomaji(name) {
  if (!name) return '';
  return name.trim().toLowerCase().replace(/[^a-z]/g, '');
}

function getProperty(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function logAction(action, details) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;
    var logSheet = ss.getSheetByName('処理ログ') || ss.insertSheet('処理ログ');
    if(logSheet.getLastRow() === 0) {
      logSheet.appendRow(['タイムスタンプ', 'アクション', '詳細', 'ステータス']);
    }
    logSheet.appendRow([new Date(), action, JSON.stringify(details, null, 2), details.status || 'OK']);
  } catch (e) {}
}

function sendSlackRequest(endpoint, payload, tokenType) {
  var token = tokenType === 'admin' ? getProperty('SLACK_ADMIN_TOKEN') : getProperty('SLACK_BOT_TOKEN');
  if (!token) throw new Error('Slack token が設定されていません。');
  var url = 'https://slack.com/api/' + endpoint;
  var options = {
    method: 'post', contentType: 'application/json; charset=utf-8',
    headers: { 'Authorization': 'Bearer ' + token },
    payload: JSON.stringify(payload), muteHttpExceptions: true
  };
  var response = UrlFetchApp.fetch(url, options);
  return JSON.parse(response.getContentText());
}
