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
  ['Q1', 'L7', '¿Cuál es el primer paso al llegar a tu turno?', 'Lavarte las manos y ponerte el uniforme', 'Revisar tu celular', 'Sentarte a esperar indicaciones', 'Servirte de comer', 'A'],
  ['Q2', 'L1', '¿Cuándo es obligatorio lavarse las manos?', 'Antes de tocar alimentos y tras ensuciarse', 'Solo al llegar', 'Solo antes de salir', 'No es obligatorio', 'A'],
  ['Q3', 'L1', '¿Qué significa PEPS en el manejo de inventario?', 'Primero en entrar, primero en salir', 'Pesado extra por semana', 'Producto especial por semana', 'Ninguna de las anteriores', 'A'],
  ['Q4', 'L2', '¿En qué año abrió Flor de Azalea?', '1997', '2005', '2011', '2024', 'A'],
  ['Q5', 'L2', 'Los 4 pilares de la filosofía de la empresa son:', 'Responsabilidad, amabilidad, actitud positiva y calidad', 'Rapidez, precio, publicidad y horario', 'Uniforme, caja, cocina y limpieza', 'Ninguna de las anteriores', 'A'],
  ['Q6', 'L3', '¿Quién da el visto bueno al sabor y controla el inventario en cocina?', 'La cocinera', 'El auxiliar de bebidas', 'El cajero', 'La tortera', 'A'],
  ['Q7', 'L3', 'Las correcciones al personal se hacen…', 'Siempre en privado', 'Delante del cliente', 'Por el grupo de WhatsApp', 'Nunca', 'A'],
  ['Q8', 'L4_SUP', '¿Cuándo debe estar listo el supervisor, con uniforme, para pasar lista?', '10 minutos antes de las 7 am', 'A las 8 am', 'A las 6 pm', 'No hay hora fija', 'A'],
  ['Q9', 'L4_SUP', 'Si falta mercancía, ¿qué debe revisar primero el supervisor?', 'Las cámaras de seguridad', 'Cerrar el local', 'Nada, se ignora', 'Despedir a alguien', 'A'],
  ['Q10', 'L4_COC', '¿Cuánto debe hervir la tinga para los chiles rellenos?', '25 minutos', '5 minutos', '1 hora', 'No se hierve', 'A'],
  ['Q11', 'L4_COC', 'Los martes, ¿cuántos chiles rellenos se preparan?', '50', '10', '100', '5', 'A'],
  ['Q12', 'L4_AUXCOC', '¿Cuántas teleras debe limpiar y cortar el auxiliar cada día?', '150', '20', '50', '300', 'A'],
  ['Q13', 'L4_AUXCOC', 'Para desinfectar el cilantro se usa…', 'Dos gotas de cloro por litro de agua', 'Vinagre puro', 'Solo agua', 'Jabón', 'A'],
  ['Q14', 'L4_BEB', '¿Cuántos litros de agua lleva la base de un vitrolero?', 'Entre 16 y 18 L', '5 L', '30 L', '1 L', 'A'],
  ['Q15', 'L4_BEB', 'En temporada de calor, ¿cuánto hielo se agrega por vitrolero?', 'Dos bolsas de 1 kg', 'Ninguno', 'Media bolsa', 'Cinco bolsas', 'A'],
  ['Q16', 'L4_CAJ', 'En clave de cocina, ¿qué significa "AF"?', 'Agua fresca', 'Aguacate frito', 'Almuerzo familiar', 'Área fría', 'A'],
  ['Q17', 'L4_CAJ', 'Si un pedido es para llevar, ¿cuándo se cobra?', 'Por adelantado', 'Al final', 'Nunca', 'Al día siguiente', 'A'],
  ['Q18', 'L4_TOR', '¿En cuántas partes se corta cada limón?', 'Cuatro', 'Dos', 'Ocho', 'No se corta', 'A'],
  ['Q19', 'L4_TOR', '¿Qué envoltura se usa para mantener el calor de los tacos?', 'Papel aluminio', 'Servitoalla', 'Bolsa de tela', 'Nada', 'A'],
  ['Q20', 'L4_SERV', '¿Cuál es la prioridad número uno en horas pico?', 'Atender el área de consumo', 'Limpiar la cocina', 'Hacer inventario', 'Contestar el teléfono', 'A'],
  ['Q21', 'L4_SERV', 'Los martes y jueves, ¿qué preparación extra hay en cocina?', '50 chiles adicionales', 'Doble de tortillas', 'Nada distinto', 'Cerrar temprano', 'A'],
  ['Q22', 'L5', 'Ante una queja, la regla de oro dice que nunca se debe…', 'Discutir con el cliente', 'Anotar la queja', 'Disculparse', 'Escuchar', 'A'],
  ['Q23', 'L5', 'En vez de decir "no" a un cliente, hay que…', 'Buscar una solución', 'Ignorarlo', 'Llamar al gerente', 'Cerrar la caja', 'A']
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
