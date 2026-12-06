/**
 * Google Apps Script Web App for Hostel Tally Khata (হোস্টেল টালি খাতা)
 *
 * Setup steps:
 * 1. Open https://sheets.new to create a Google Sheet.
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any existing code, paste this entire script, and Save.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set "Execute as": Me, and "Who has access": Anyone.
 * 6. Click Deploy, authorize permissions, and copy the Web App URL into the Hostel Khata app!
 */

const OPTIONAL_SECRET = ''; // Optional: set a secret string and match it in the app settings

function verifySecret(provided) {
  if (!OPTIONAL_SECRET) return true;
  return String(provided || '') === OPTIONAL_SECRET;
}

function doGet(e) {
  const secret = e && e.parameter ? e.parameter.secret : '';
  if (!verifySecret(secret)) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = {};
  ss.getSheets().forEach((sheet) => {
    const name = sheet.getName();
    const values = sheet.getDataRange().getValues();
    sheets[name] = values;
  });

  return ContentService.createTextOutput(JSON.stringify({ ok: true, sheets: sheets }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Invalid JSON' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (!verifySecret(payload.secret)) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const incomingSheets = payload.sheets || {};
  const sheetNames = Object.keys(incomingSheets);

  sheetNames.forEach((name) => {
    const spec = incomingSheets[name];
    const headers = spec.headers || [];
    const rows = spec.rows || [];

    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    } else {
      sheet.clearContents();
    }

    const allRows = [headers].concat(rows);
    if (allRows.length > 0 && headers.length > 0) {
      sheet.getRange(1, 1, allRows.length, headers.length).setValues(allRows);
      const headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight('bold');
      headerRange.setFontColor('#ffffff');
      headerRange.setBackground(name === 'Monthly_Summary' ? '#0f766e' : '#1e293b');
      sheet.setFrozenRows(1);
    }
  });

  // Remove default empty "Sheet1" if our khata sheets were created
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, syncedSheets: sheetNames.length, syncedAt: new Date().toISOString() })
  ).setMimeType(ContentService.MimeType.JSON);
}
