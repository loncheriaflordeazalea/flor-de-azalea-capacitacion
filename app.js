(function () {
  'use strict';

  var LS_BACKEND_URL = 'fda_backend_url';
  var LS_NOMBRE = 'fda_nombre';
  var LS_ROL = 'fda_rol';
  var LS_COMPLETADAS = 'fda_completadas';

  var ROL_LABELS = {
    SUPERVISION: 'Supervisión',
    COCINERA: 'Cocinera',
    AUX_COCINA: 'Aux. Cocina',
    AUX_BEBIDAS: 'Aux. Bebidas',
    CAJERO: 'Cajero(a)',
    TORTERA: 'Tortera',
    AUX_SERVICIO: 'Aux. Servicio'
  };

  var state = {
    backendUrl: null,
    nombre: null,
    rol: null,
    lecciones: [],
    quiz: [],
    secuencia: [],
    completadas: [],
    ytApiReady: false,
    ytPlayer: null,
    quizRespuestas: {}
  };

  var screens = ['loading', 'config', 'login', 'course', 'done'];

  function showScreen(name) {
    screens.forEach(function (s) {
      document.getElementById('screen-' + s).classList.toggle('hidden', s !== name);
    });
  }

  function getCompletadas() {
    try {
      return JSON.parse(localStorage.getItem(LS_COMPLETADAS) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveCompletadas(arr) {
    localStorage.setItem(LS_COMPLETADAS, JSON.stringify(arr));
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
  }

  // ---------- Carga de datos y secuencia ----------

  function cargarCurso() {
    showScreen('loading');
    fetch(state.backendUrl)
      .then(function (res) { return res.json(); })
      .then(function (data) {
        state.lecciones = data.lecciones || [];
        state.quiz = data.quiz || [];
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
      renderQuiz(leccion, container);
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
    var wrap = document.createElement('div');
    wrap.className = 'video-wrap';

    if (!leccion.youtube_id) {
      wrap.innerHTML = '<div class="video-placeholder">Este video estará disponible próximamente.</div>';
      container.appendChild(wrap);
      var aviso = document.createElement('div');
      aviso.className = 'aviso aviso-info';
      aviso.textContent = 'Avísale a tu supervisor(a) para continuar más tarde con esta lección.';
      container.appendChild(aviso);
      return;
    }

    var playerDiv = document.createElement('div');
    playerDiv.id = 'yt-player';
    wrap.appendChild(playerDiv);
    container.appendChild(wrap);

    var btn = document.createElement('button');
    btn.className = 'btn btn-primario';
    btn.textContent = 'Siguiente';
    btn.disabled = true;
    btn.addEventListener('click', function () {
      marcarCompletada(leccion.id);
    });
    container.appendChild(btn);

    var aviso = document.createElement('div');
    aviso.className = 'aviso aviso-info';
    aviso.textContent = 'Debes terminar el video para continuar.';
    container.appendChild(aviso);

    crearReproductor(leccion.youtube_id, btn);
  }

  var ytQueue = [];

  window.onYouTubeIframeAPIReady = function () {
    state.ytApiReady = true;
    ytQueue.forEach(function (fn) { fn(); });
    ytQueue = [];
  };

  function crearReproductor(videoId, btnSiguiente) {
    var crear = function () {
      if (state.ytPlayer && state.ytPlayer.destroy) {
        state.ytPlayer.destroy();
      }
      state.ytPlayer = new YT.Player('yt-player', {
        videoId: videoId,
        playerVars: { rel: 0 },
        events: {
          onStateChange: function (e) {
            if (e.data === YT.PlayerState.ENDED) {
              btnSiguiente.disabled = false;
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

  // ---------- Quiz ----------

  function renderQuiz(leccion, container) {
    var preguntas = state.quiz.filter(function (q) { return q.lesson_id === leccion.id; });
    state.quizRespuestas = {};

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
        var opcionId = 'q' + idx + '_' + letra;
        var label = document.createElement('label');
        label.className = 'opcion';
        label.setAttribute('for', opcionId);
        label.innerHTML =
          '<input type="radio" id="' + opcionId + '" name="q' + idx + '" value="' + letra.toUpperCase() + '"> ' +
          '<span>' + valor + '</span>';
        label.querySelector('input').addEventListener('change', function () {
          state.quizRespuestas[idx] = letra.toUpperCase();
        });
        bloque.appendChild(label);
      });

      form.appendChild(bloque);
    });

    container.appendChild(form);

    var resultadoDiv = document.createElement('div');
    resultadoDiv.id = 'quiz-resultado';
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
      if (Object.keys(state.quizRespuestas).length < preguntas.length) {
        resultadoDiv.className = 'aviso aviso-error';
        resultadoDiv.textContent = 'Responde todas las preguntas antes de comprobar.';
        return;
      }
      var correctas = 0;
      preguntas.forEach(function (q, idx) {
        var esCorrecta = state.quizRespuestas[idx] === String(q.correcta).toUpperCase();
        if (esCorrecta) correctas++;
        var opciones = form.querySelectorAll('input[name="q' + idx + '"]');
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
        resultadoDiv.textContent = 'Tienes ' + (preguntas.length - correctas) + ' respuesta(s) incorrecta(s) (marcadas en rojo). Corrígelas e inténtalo de nuevo.';
        btnSiguiente.disabled = true;
      }
      btnSiguiente.dataset.resultado = pct;
    });

    btnSiguiente.addEventListener('click', function () {
      marcarCompletada(leccion.id, btnSiguiente.dataset.resultado + '%');
    });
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

    state.backendUrl = localStorage.getItem(LS_BACKEND_URL);
    if (!state.backendUrl) {
      showScreen('config');
      return;
    }
    arrancar();
  });
})();
