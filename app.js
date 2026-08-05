(function () {
  'use strict';

  var LS_BACKEND_URL = 'fda_backend_url';
  var LS_NOMBRE = 'fda_nombre';
  var LS_ROL = 'fda_rol';
  var LS_COMPLETADAS_PREFIX = 'fda_completadas_';

  var state = {
    backendUrl: null,
    nombre: null,
    rol: null,
    lecciones: [],
    quiz: [],
    secuencia: [],
    completadas: [],
    ytApiReady: false,
    players: {},
    quizRespuestas: {}
  };

  var screens = ['loading', 'config', 'login', 'course', 'browse', 'done'];

  function showScreen(name) {
    screens.forEach(function (s) {
      document.getElementById('screen-' + s).classList.toggle('hidden', s !== name);
    });
  }

  // El progreso se guarda por empleado (nombre + rol) para que, si varias
  // personas usan el mismo dispositivo, nadie vea ni continúe el avance
  // de otro compañero.
  function completadasKey() {
    var slug = (state.nombre || '').trim().toLowerCase().replace(/\s+/g, '_');
    return LS_COMPLETADAS_PREFIX + state.rol + '_' + slug;
  }

  function getCompletadas() {
    try {
      return JSON.parse(localStorage.getItem(completadasKey()) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveCompletadas(arr) {
    localStorage.setItem(completadasKey(), JSON.stringify(arr));
  }

  function volverAlInicio() {
    localStorage.removeItem(LS_NOMBRE);
    localStorage.removeItem(LS_ROL);
    state.nombre = null;
    state.rol = null;
    document.getElementById('input-nombre').value = '';
    document.querySelectorAll('.rol-btn').forEach(function (b) { b.classList.remove('selected'); });
    document.getElementById('btn-empezar').disabled = true;
    showScreen('login');
  }

  // ---------- Configuración inicial ----------

  function initConfigScreen() {
    var input = document.getElementById('input-backend-url');
    var error = document.getElementById('config-error');
    document.getElementById('btn-guardar-url').addEventListener('click', function () {
      var url = input.value.trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url)) {
        error.textContent = 'La URL no parece válida. Debe verse como https://script.google.com/macros/s/AAAA.../exec';
        error.classList.remove('hidden');
        return;
      }
      localStorage.setItem(LS_BACKEND_URL, url);
      state.backendUrl = url;
      error.classList.add('hidden');
      arrancar();
    });
  }

  // ---------- Login ----------

  function initLoginScreen() {
    var rolSeleccionado = null;
    var nombreInput = document.getElementById('input-nombre');
    var btnEmpezar = document.getElementById('btn-empezar');
    var loginError = document.getElementById('login-error');

    document.querySelectorAll('.rol-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.rol-btn').forEach(function (b) { b.classList.remove('selected'); });
        btn.classList.add('selected');
        rolSeleccionado = btn.getAttribute('data-rol');
        actualizarBoton();
      });
    });

    nombreInput.addEventListener('input', actualizarBoton);

    function actualizarBoton() {
      var listo = nombreInput.value.trim().length > 1 && !!rolSeleccionado;
      btnEmpezar.disabled = !listo;
    }

    btnEmpezar.addEventListener('click', function () {
      var nombre = nombreInput.value.trim();
      if (nombre.length < 2 || !rolSeleccionado) {
        loginError.textContent = 'Escribe tu nombre y elige tu puesto.';
        loginError.classList.remove('hidden');
        return;
      }
      localStorage.setItem(LS_NOMBRE, nombre);
      localStorage.setItem(LS_ROL, rolSeleccionado);
      state.nombre = nombre;
      state.rol = rolSeleccionado;
      cargarCurso();
    });

    document.getElementById('btn-modo-libre').addEventListener('click', function () {
      abrirModoLibre();
    });
  }

  // ---------- Carga de datos ----------

  function fetchDatosCurso() {
    return fetch(state.backendUrl)
      .then(function (res) { return res.json(); })
      .then(function (data) {
        state.lecciones = data.lecciones || [];
        state.quiz = data.quiz || [];
      });
  }

  function cargarCurso() {
    showScreen('loading');
    fetchDatosCurso()
      .then(function () {
        state.secuencia = computeSecuencia(state.lecciones, state.rol);
        state.completadas = getCompletadas();
        renderCurso();
      })
      .catch(function (err) {
        console.error('Error cargando el curso', err);
        showScreen('login');
        var loginError = document.getElementById('login-error');
        loginError.textContent = 'No se pudo conectar con el backend. Revisa tu conexión e intenta de nuevo.';
        loginError.classList.remove('hidden');
      });
  }

  function computeSecuencia(lecciones, rol) {
    var filtradas;
    if (rol === 'SUPERVISION') {
      filtradas = lecciones.slice();
    } else {
      filtradas = lecciones.filter(function (l) { return !l.rol || l.rol === rol; });
    }
    // Las lecciones de video sin youtube_id todavía no tienen contenido: se
    // omiten de la secuencia (en vez de bloquear el avance) hasta que se
    // llene esa columna en el Sheet.
    filtradas = filtradas.filter(function (l) { return l.tipo !== 'video' || !!l.youtube_id; });
    filtradas.sort(function (a, b) { return Number(a.orden) - Number(b.orden); });
    return filtradas;
  }

  function siguienteLeccionPendiente() {
    for (var i = 0; i < state.secuencia.length; i++) {
      if (state.completadas.indexOf(state.secuencia[i].id) === -1) {
        return state.secuencia[i];
      }
    }
    return null;
  }

  // ---------- Render curso ----------

  function renderCurso() {
    var leccion = siguienteLeccionPendiente();
    if (!leccion) {
      showScreen('done');
      return;
    }
    showScreen('course');
    actualizarBarraProgreso();

    var container = document.getElementById('lesson-container');
    container.innerHTML = '';

    var titulo = document.createElement('div');
    titulo.className = 'leccion-titulo';
    titulo.textContent = leccion.titulo;
    container.appendChild(titulo);

    if (leccion.tipo === 'quiz') {
      var preguntas = state.quiz.filter(function (q) { return q.lesson_id === leccion.id; });
      renderQuizPreguntas(preguntas, container, function (pct) {
        marcarCompletada(leccion.id, pct);
      });
    } else {
      renderVideo(leccion, container);
    }
  }

  function actualizarBarraProgreso() {
    var total = state.secuencia.length;
    var hechas = state.completadas.filter(function (id) {
      return state.secuencia.some(function (l) { return l.id === id; });
    }).length;
    var pct = total ? Math.round((hechas / total) * 100) : 0;
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-text').textContent = hechas + ' de ' + total + ' lecciones completadas';
  }

  function marcarCompletada(leccionId, resultadoQuiz) {
    if (state.completadas.indexOf(leccionId) === -1) {
      state.completadas.push(leccionId);
      saveCompletadas(state.completadas);
    }
    enviarProgreso(leccionId, resultadoQuiz);
    renderCurso();
  }

  function enviarProgreso(leccionId, resultadoQuiz) {
    var payload = {
      nombre_empleado: state.nombre,
      rol: state.rol,
      leccion_id: leccionId,
      resultado_quiz: resultadoQuiz !== undefined ? resultadoQuiz : ''
    };
    fetch(state.backendUrl, {
      method: 'POST',
      body: JSON.stringify(payload)
    }).catch(function (err) {
      console.error('No se pudo registrar el progreso en el backend', err);
    });
  }

  // ---------- Video ----------

  function renderVideo(leccion, container) {
    if (!leccion.youtube_id) {
      var wrap = document.createElement('div');
      wrap.className = 'video-wrap';
      wrap.innerHTML = '<div class="video-placeholder">Este video estará disponible próximamente.</div>';
      container.appendChild(wrap);
      return;
    }

    var preguntas = state.quiz.filter(function (q) { return q.lesson_id === leccion.id; });

    var wrap2 = document.createElement('div');
    wrap2.className = 'video-wrap';
    var playerDiv = document.createElement('div');
    playerDiv.id = 'yt-player';
    wrap2.appendChild(playerDiv);
    container.appendChild(wrap2);

    var aviso = document.createElement('div');
    aviso.className = 'aviso aviso-info';
    aviso.textContent = 'Debes terminar el video para continuar.';
    container.appendChild(aviso);

    var quizContainer = document.createElement('div');
    quizContainer.className = 'hidden';
    container.appendChild(quizContainer);

    var btn = document.createElement('button');
    btn.className = 'btn btn-primario';
    btn.textContent = 'Siguiente';
    btn.disabled = true;
    container.appendChild(btn);

    if (preguntas.length === 0) {
      btn.addEventListener('click', function () { marcarCompletada(leccion.id); });
    } else {
      btn.classList.add('hidden');
    }

    crearReproductor('yt-player', leccion.youtube_id, function onEnded() {
      if (preguntas.length > 0) {
        aviso.textContent = 'Responde estas preguntas para continuar.';
        quizContainer.classList.remove('hidden');
        renderQuizPreguntas(preguntas, quizContainer, function (pct) {
          marcarCompletada(leccion.id, pct);
        });
      } else {
        aviso.classList.add('hidden');
        btn.disabled = false;
      }
    });
  }

  var ytQueue = [];

  window.onYouTubeIframeAPIReady = function () {
    state.ytApiReady = true;
    ytQueue.forEach(function (fn) { fn(); });
    ytQueue = [];
  };

  function crearReproductor(divId, videoId, onEnded) {
    var crear = function () {
      if (state.players[divId] && state.players[divId].destroy) {
        state.players[divId].destroy();
      }
      state.players[divId] = new YT.Player(divId, {
        videoId: videoId,
        playerVars: { rel: 0 },
        events: {
          onStateChange: function (e) {
            if (e.data === YT.PlayerState.ENDED && onEnded) {
              onEnded();
            }
          }
        }
      });
    };
    if (state.ytApiReady && window.YT && window.YT.Player) {
      crear();
    } else {
      ytQueue.push(crear);
    }
  }

  // ---------- Quiz (reutilizable: lección tipo "quiz" o mini-quiz tras un video) ----------

  function renderQuizPreguntas(preguntas, container, onSuccess) {
    var respuestas = {};
    var form = document.createElement('div');

    preguntas.forEach(function (q, idx) {
      var bloque = document.createElement('div');
      bloque.className = 'pregunta';

      var texto = document.createElement('div');
      texto.className = 'pregunta__texto';
      texto.textContent = (idx + 1) + '. ' + q.pregunta;
      bloque.appendChild(texto);

      ['a', 'b', 'c', 'd'].forEach(function (letra) {
        var valor = q['opcion_' + letra];
        if (!valor) return;
        var opcionId = 'q' + idx + '_' + letra + '_' + Math.random().toString(36).slice(2, 7);
        var label = document.createElement('label');
        label.className = 'opcion';
        label.setAttribute('for', opcionId);
        label.innerHTML =
          '<input type="radio" id="' + opcionId + '" name="preg' + idx + '_' + container.children.length + '" value="' + letra.toUpperCase() + '"> ' +
          '<span>' + valor + '</span>';
        label.querySelector('input').addEventListener('change', function () {
          respuestas[idx] = letra.toUpperCase();
        });
        bloque.appendChild(label);
      });

      form.appendChild(bloque);
    });

    container.appendChild(form);

    var resultadoDiv = document.createElement('div');
    container.appendChild(resultadoDiv);

    var btnComprobar = document.createElement('button');
    btnComprobar.className = 'btn btn-secundario';
    btnComprobar.textContent = 'Comprobar respuestas';
    container.appendChild(btnComprobar);

    var btnSiguiente = document.createElement('button');
    btnSiguiente.className = 'btn btn-primario';
    btnSiguiente.textContent = 'Siguiente';
    btnSiguiente.disabled = true;
    container.appendChild(btnSiguiente);

    btnComprobar.addEventListener('click', function () {
      if (Object.keys(respuestas).length < preguntas.length) {
        resultadoDiv.className = 'aviso aviso-error';
        resultadoDiv.textContent = 'Responde todas las preguntas antes de comprobar.';
        return;
      }
      var correctas = 0;
      preguntas.forEach(function (q, idx) {
        var esCorrecta = respuestas[idx] === String(q.correcta).toUpperCase();
        if (esCorrecta) correctas++;
        var opciones = form.querySelectorAll('input[name^="preg' + idx + '_"]');
        opciones.forEach(function (input) {
          var label = input.closest('.opcion');
          label.classList.remove('correcta-marcada', 'incorrecta-marcada');
          if (input.checked) {
            label.classList.add(esCorrecta ? 'correcta-marcada' : 'incorrecta-marcada');
          }
        });
      });

      var pct = preguntas.length ? Math.round((correctas / preguntas.length) * 100) : 100;
      if (correctas === preguntas.length) {
        resultadoDiv.className = 'aviso aviso-info';
        resultadoDiv.textContent = '¡Todo correcto! Ya puedes continuar.';
        btnSiguiente.disabled = false;
      } else {
        resultadoDiv.className = 'aviso aviso-error';
        resultadoDiv.textContent = 'Tienes ' + (preguntas.length - correctas) + ' respuesta(s) incorrecta(s) (en rojo). Corrígelas e inténtalo de nuevo.';
        btnSiguiente.disabled = true;
      }
      btnSiguiente.dataset.resultado = pct;
    });

    btnSiguiente.addEventListener('click', function () {
      onSuccess(btnSiguiente.dataset.resultado + '%');
    });
  }

  // ---------- Modo libre: ver un video suelto sin hacer todo el curso ----------

  function abrirModoLibre() {
    showScreen('browse');
    var content = document.getElementById('browse-content');
    content.innerHTML = 'Cargando…';

    var listo = function () {
      renderBrowseLista();
    };

    if (state.lecciones.length) {
      listo();
    } else {
      fetchDatosCurso().then(listo).catch(function () {
        content.innerHTML = '<div class="aviso aviso-error">No se pudo conectar con el backend.</div>';
      });
    }
  }

  function renderBrowseLista() {
    var content = document.getElementById('browse-content');
    content.innerHTML = '';

    var titulo = document.createElement('h2');
    titulo.textContent = 'Elige un video';
    content.appendChild(titulo);

    var disponibles = state.lecciones
      .filter(function (l) { return l.tipo === 'video' && l.youtube_id; })
      .sort(function (a, b) { return Number(a.orden) - Number(b.orden); });

    if (!disponibles.length) {
      var vacio = document.createElement('div');
      vacio.className = 'aviso aviso-info';
      vacio.textContent = 'Todavía no hay videos disponibles.';
      content.appendChild(vacio);
      return;
    }

    disponibles.forEach(function (l) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'btn btn-secundario';
      item.style.textAlign = 'left';
      item.textContent = l.titulo + (l.rol ? ' (' + l.rol + ')' : '');
      item.addEventListener('click', function () {
        renderBrowseVideo(l);
      });
      content.appendChild(item);
    });
  }

  function renderBrowseVideo(leccion) {
    var content = document.getElementById('browse-content');
    content.innerHTML = '';

    var titulo = document.createElement('div');
    titulo.className = 'leccion-titulo';
    titulo.textContent = leccion.titulo;
    content.appendChild(titulo);

    var wrap = document.createElement('div');
    wrap.className = 'video-wrap';
    var playerDiv = document.createElement('div');
    playerDiv.id = 'yt-player-browse';
    wrap.appendChild(playerDiv);
    content.appendChild(wrap);

    var btnVolver = document.createElement('button');
    btnVolver.className = 'btn btn-secundario';
    btnVolver.textContent = 'Volver a la lista';
    btnVolver.addEventListener('click', renderBrowseLista);
    content.appendChild(btnVolver);

    crearReproductor('yt-player-browse', leccion.youtube_id, null);
  }

  // ---------- Arranque ----------

  function arrancar() {
    state.nombre = localStorage.getItem(LS_NOMBRE);
    state.rol = localStorage.getItem(LS_ROL);
    if (!state.nombre || !state.rol) {
      showScreen('login');
      return;
    }
    cargarCurso();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initConfigScreen();
    initLoginScreen();
    document.getElementById('btn-browse-volver').addEventListener('click', function () {
      showScreen('login');
    });
    document.getElementById('btn-salir-curso').addEventListener('click', volverAlInicio);
    document.getElementById('btn-volver-inicio').addEventListener('click', volverAlInicio);

    state.backendUrl = localStorage.getItem(LS_BACKEND_URL);
    if (!state.backendUrl) {
      showScreen('config');
      return;
    }
    arrancar();
  });
})();
