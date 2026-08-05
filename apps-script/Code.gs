/**
 * Backend de Capacitación Flor de Azalea.
 * Fuente de verdad: este Google Sheet (tabs Lecciones / Quiz / Progreso).
 * Despliegue: Web App, Ejecutar como "Yo", Acceso "Cualquiera".
 */

var SHEET_LECCIONES = 'Lecciones';
var SHEET_QUIZ = 'Quiz';
var SHEET_PROGRESO = 'Progreso';

var HEADERS_LECCIONES = ['id', 'orden', 'titulo', 'tipo', 'youtube_id', 'rol'];
var HEADERS_QUIZ = ['quiz_id', 'lesson_id', 'pregunta', 'opcion_a', 'opcion_b', 'opcion_c', 'opcion_d', 'correcta'];
var HEADERS_PROGRESO = ['nombre_empleado', 'rol', 'leccion_id', 'completado_en', 'resultado_quiz'];

var LECCIONES_SEED = [
  ['L1', 1, 'Reglamento Interno', 'video', 'yhGkz6FZAmI', ''],
  ['L2', 2, 'Manual de Bienvenida e Inducción', 'video', 'we604lMy-_E', ''],
  ['L3', 3, 'Manual de Puestos y Funciones', 'video', 'nxo79K2FnCE', ''],
  ['L4_SUP', 4, 'Operaciones — Supervisión', 'video', 'KO6OdP7g-OI', 'SUPERVISION'],
  ['L4_COC', 4, 'Operaciones — Cocinera', 'video', 'kL16vGpzcug', 'COCINERA'],
  ['L4_AUXCOC', 4, 'Operaciones — Aux. Cocina', 'video', 'ImtxLST9UBk', 'AUX_COCINA'],
  ['L4_BEB', 4, 'Operaciones — Aux. Servicio de Bebidas', 'video', 'iGzjviP8n50', 'AUX_BEBIDAS'],
  ['L4_CAJ', 4, 'Operaciones — Cajero(a)', 'video', 'gzBK6F6kXaY', 'CAJERO'],
  ['L4_TOR', 4, 'Operaciones — Tortera', 'video', 'zlSsFOV7Ixs', 'TORTERA'],
  ['L4_SERV', 4, 'Operaciones — Aux. Servicio al Cliente', 'video', 'YS4_YrniC2w', 'AUX_SERVICIO'],
  ['L5', 5, 'Atención y Servicio al Cliente', 'video', 'zm_7Ldx6gkY', ''],
  ['L6_1', 6.1, 'Punto de Venta', 'video', '', ''],
  ['L6_2', 6.2, 'Olla Express', 'video', '', ''],
  ['L6_3', 6.3, 'Herramientas de Cocina', 'video', '', ''],
  ['L7', 7, 'Evaluación Final', 'quiz', '', '']
];

var QUIZ_SEED = [
  ['Q1', 'L7', '¿Cuál es el primer paso al llegar a tu turno?', 'Lavarte las manos y ponerte el uniforme', 'Revisar tu celular', 'Sentarte a esperar indicaciones', 'Servirte de comer', 'A']
];

function ensureSetup_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheetWithHeaders_(ss, SHEET_LECCIONES, HEADERS_LECCIONES, LECCIONES_SEED);
  ensureSheetWithHeaders_(ss, SHEET_QUIZ, HEADERS_QUIZ, QUIZ_SEED);
  ensureSheetWithHeaders_(ss, SHEET_PROGRESO, HEADERS_PROGRESO, []);
}

function ensureSheetWithHeaders_(ss, name, headers, seedRows) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var hasHeaders = headers.every(function (h, i) { return firstRow[i] === h; });
  if (!hasHeaders) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  if (seedRows.length && sheet.getLastRow() < 2) {
    sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
  }
}

function sheetToObjects_(sheet) {
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = values.slice(1).filter(function (row) {
    return row.some(function (cell) { return cell !== ''; });
  });
  return rows.map(function (row) {
    var obj = {};
    headers.forEach(function (h, i) { obj[h] = row[i]; });
    return obj;
  });
}

function doGet(e) {
  ensureSetup_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = {
    lecciones: sheetToObjects_(ss.getSheetByName(SHEET_LECCIONES)),
    quiz: sheetToObjects_(ss.getSheetByName(SHEET_QUIZ))
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  ensureSetup_();
  var data = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_PROGRESO);
  sheet.appendRow([
    data.nombre_empleado || '',
    data.rol || '',
    data.leccion_id || '',
    Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "yyyy-MM-dd'T'HH:mm:ss"),
    data.resultado_quiz !== undefined ? data.resultado_quiz : ''
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
