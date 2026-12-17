/**
 * RDK Software (Pvt) Ltd — Google Sheets Sync Web App
 *
 * Setup (takes ~2 minutes):
 * 1. Create a new Google Sheet (e.g. "RDK Software — Accounts & Projects").
 * 2. Open Extensions → Apps Script.
 * 3. Delete any sample code and paste this entire file.
 * 4. Click Deploy → New deployment → Select type: "Web app".
 *    - Description: RDK Portal Sync
 *    - Execute as: Me
 *    - Who has access: Anyone (keep the generated URL secret — share only inside the portal)
 * 5. Click Deploy, authorize once, and copy the Web App URL (https://script.google.com/macros/s/.../exec).
 * 6. Paste that URL into the portal's Reports → Google Sheets Sync box (or NEXT_PUBLIC_GSHEETS_WEBHOOK_URL).
 */

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (data.summary) writeSheet(ss, "Summary", data.summary.headers, data.summary.rows);
    if (data.projects) writeSheet(ss, "Projects", data.projects.headers, data.projects.rows);
    if (data.invoices) writeSheet(ss, "Invoices", data.invoices.headers, data.invoices.rows);
    if (data.expenses) writeSheet(ss, "Expenses", data.expenses.headers, data.expenses.rows);
    if (data.investments) {
      writeSheet(ss, "Investments", data.investments.headers, data.investments.rows);
    }
    if (data.reimbursements) {
      writeSheet(ss, "Reimbursements", data.reimbursements.headers, data.reimbursements.rows);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, syncedAt: new Date().toISOString() })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function writeSheet(ss, name, headers, rows) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  sheet.clearContents();
  sheet.clearFormats();

  const all = [headers].concat(rows || []);
  if (all.length > 0 && headers.length > 0) {
    const range = sheet.getRange(1, 1, all.length, headers.length);
    range.setValues(all);
    sheet
      .getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#0B162C")
      .setFontColor("#FFFFFF");
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }
}
