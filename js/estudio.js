/* Chispa · modo estudio.
   Convierte cualquier creación en tres momentos para el estudiante:
   Aprender (la lección leída en voz alta, tipo pódcast), Practicar (tarjetas y verdadero/falso)
   y Examen (simulacro con nota). Todo ocurre en el navegador: sin servidor, sin cuentas, sin coste. */
const Estudio = (() => {
  const h = Chispa.h;
  /* añade hijos ignorando los vacíos (null/false), como hace h() */
  const put = (el, ...k) => el.append(...k.flat(Infinity).filter((x) => x != null && x !== false));
  const WPM = 155;
  const VACIAS = new Set('porque cuando entonces también durante mientras aunque sobre hasta desde donde cada todos todas estas estos esas esos nuestro nuestra puede pueden hacer tiene tienen será están había otra otras otro otros mucho muchos mucha muchas siempre después antes'.split(' '));

  /* ---------- utilidades ---------- */
  const mezcla = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const norm = (s) => limpio(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]/g, '');
  const frases = (t) => (limpio(t).match(/[^.!?¡¿]+[.!?]+|[^.!?]+$/g) || []).map(limpio).filter((f) => f.length > 3);
  const palabras = (t) => (limpio(t).match(/\S+/g) || []).length;
  const minutos = (n) => { const s = Math.max(20, Math.round(n / WPM * 60)); return s < 90 ? s + ' s' : '~' + Math.round(s / 60) + ' min'; };
  const clave = (f) => (f.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{6,}/g) || []).filter((w) => !VACIAS.has(w.toLowerCase())).sort((a, b) => b.length - a.length)[0] || null;

  /* ---------- 1. qué hay dentro de la creación ---------- */
  function contenido(c) {
    const caps = [{ nombre: '', escenas: [] }];
    let cur = caps[0];
    const conRol = c.paginas.some((p) => (p.elementos || []).some((e) => e.rol));
    const RUIDO = /^(escena \d|cap[ií]tulo \d|ahora t[uú]|pon a prueba|cr[eé]dito|del guion a chispa|cambia lo que quieras|¡guion convertido)/i;
    const preguntas = [];
    c.paginas.forEach((p) => {
      const els = (p.elementos || []).slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
      els.forEach((e) => {
        if (e.type === 'question' && e.q) {
          const q = e.q;
          if ((q.modo === 'unica' || q.modo === 'multiple') && (q.opciones || []).some((o) => o.ok)) preguntas.push({ tipo: 'test', enunciado: limpio(q.enunciado), opciones: q.opciones.map((o) => ({ t: limpio(o.t), ok: !!o.ok })), multi: q.modo === 'multiple' });
          else if (q.modo === 'vf') preguntas.push({ tipo: 'vf', enunciado: limpio(q.enunciado), vf: !!q.vf });
          else if (q.modo === 'huecos' && /\[[^\]]+\]/.test(q.texto || '')) preguntas.push({ tipo: 'hueco', frase: limpio(q.texto) });
          return;
        }
        if (conRol) {
          if (e.rol === 'capitulo') { cur = { nombre: limpio(e.text), escenas: [] }; caps.push(cur); }
          else if (e.rol === 'escena') cur.escenas.push(limpio(e.text));
          return;
        }
        const t = limpio(e.type === 'text' ? e.text : '');
        if (t.length >= 30 && !RUIDO.test(t)) cur.escenas.push(t);
      });
    });
    const conTexto = caps.filter((k) => k.escenas.length);
    const todas = conTexto.reduce((a, k) => a.concat(k.escenas), []);
    return { titulo: c.titulo || 'Mi lección', caps: conTexto, escenas: todas, frases: todas.reduce((a, e) => a.concat(frases(e)), []), preguntas: preguntas };
  }

  /* huecos: la palabra más larga y con contenido de una frase */
  function huecoDe(f) { const w = clave(f); return w ? { frase: f, palabra: w, con: f.replace(w, '_____') } : null; }
  const huecoTexto = (txt) => {
    const pal = []; const con = txt.replace(/\[([^\]]+)\]/g, (_, w) => { pal.push(w); return '_____'; });
    return { frase: txt.replace(/\[([^\]]+)\]/g, '$1'), palabra: pal.join(' / '), con: con };
  };

  /* ---------- 2. material de práctica generado ---------- */
  function tarjetas(C, nivel) {
    const out = [];
    C.preguntas.forEach((q) => {
      if (q.tipo === 'test') out.push({ frente: q.enunciado, dorso: q.opciones.filter((o) => o.ok).map((o) => o.t).join(' · ') });
      else if (q.tipo === 'vf') out.push({ frente: q.enunciado + ' ¿Verdadero o falso?', dorso: q.vf ? 'Verdadero' : 'Falso' });
      else if (q.tipo === 'hueco') { const x = huecoTexto(q.frase); out.push({ frente: x.con, dorso: x.palabra, pista: x.palabra }); }
    });
    const maxH = nivel === 'facil' ? 4 : nivel === 'medio' ? 8 : 14;
    C.frases.map(huecoDe).filter(Boolean).slice(0, maxH).forEach((x) => out.push({ frente: x.con, dorso: x.palabra, pista: x.palabra, completa: x.frase }));
    return mezcla(out);
  }

  function verdaderoFalso(C, n) {
    const out = [];
    C.preguntas.forEach((q) => {
      if (q.tipo === 'vf') out.push({ texto: q.enunciado, ok: q.vf });
      if (q.tipo === 'test') {
        const buenas = q.opciones.filter((o) => o.ok), malas = q.opciones.filter((o) => !o.ok);
        if (buenas[0]) out.push({ texto: q.enunciado + ' → ' + buenas[0].t, ok: true, nota: 'Correcto: ' + buenas.map((o) => o.t).join(' · ') });
        if (malas[0]) out.push({ texto: q.enunciado + ' → ' + mezcla(malas)[0].t, ok: false, nota: 'La respuesta era: ' + buenas.map((o) => o.t).join(' · ') });
      }
    });
    const hs = C.frases.map(huecoDe).filter(Boolean);
    hs.forEach((x, i) => {
      if (i % 2 === 0 || hs.length < 2) { out.push({ texto: x.frase, ok: true }); return; }
      // cambia la palabra clave por otra de la lección que termine igual (mismo género y número, más o menos)
      const al = x.frase.indexOf(x.palabra) === 0;
      const distintas = hs.filter((y) => y.palabra.toLowerCase() !== x.palabra.toLowerCase());
      const fin = (w) => w.slice(-2).toLowerCase();
      const otra = mezcla(distintas.filter((y) => fin(y.palabra) === fin(x.palabra) && y.frase.indexOf(y.palabra) !== 0))[0];
      if (!otra || al) return; // sin un cambio creíble, mejor no inventar la frase
      const rep = /^[A-ZÁÉÍÓÚÑ]/.test(x.palabra) ? otra.palabra[0].toUpperCase() + otra.palabra.slice(1) : otra.palabra.toLowerCase();
      out.push({ texto: x.frase.replace(x.palabra, rep), ok: false, nota: 'La frase correcta: ' + x.frase });
    });
    // equilibrio: que no salgan casi todas verdaderas
    const fal = mezcla(out.filter((x) => !x.ok)), ver = mezcla(out.filter((x) => x.ok)).slice(0, Math.max(3, fal.length + 2));
    return mezcla(fal.concat(ver)).slice(0, n);
  }

  /* ---------- 3. guiones del pódcast ---------- */
  const TIPOS = [
    { id: 'dialogo', ic: '💬', n: 'Diálogo', d: 'Dos voces repasan la lección juntas' },
    { id: 'resumen', ic: '⚡', n: 'Resumen', d: 'Solo lo esencial, ideal antes de un examen' },
    { id: 'qa', ic: '❓', n: 'Preguntas y respuestas', d: 'Una voz pregunta, te deja pensar y la otra responde' },
    { id: 'completa', ic: '📖', n: 'Lección completa', d: 'Una sola voz lee todo, con calma' }
  ];
  const PUENTES = ['¿Y qué viene después?', 'Vale, sigamos.', 'Interesante. ¿Y luego?', 'Muy claro.', 'Tiene sentido.'];

  function guion(C, tipo) {
    const S = [];
    const di = (quien, texto) => { if (limpio(texto)) S.push({ quien: quien, texto: limpio(texto) }); };
    const pausa = (s) => S.push({ pausa: s });
    if (tipo === 'resumen') {
      di('A', 'Resumen rápido: ' + C.titulo + '.');
      C.caps.forEach((k) => { if (k.nombre) di('A', k.nombre + '.'); k.escenas.forEach((e) => di('A', frases(e)[0] || e)); });
      di('A', 'Eso es lo esencial. Ahora, a practicar.');
    } else if (tipo === 'completa') {
      di('A', C.titulo + '.');
      C.caps.forEach((k) => { if (k.nombre) di('A', k.nombre + '.'); k.escenas.forEach((e) => frases(e).forEach((f) => di('A', f))); });
      di('A', 'Fin de la lección.');
    } else if (tipo === 'qa') {
      di('A', 'Vamos a repasar ' + C.titulo + ' con preguntas. Intenta responder antes de oír la solución.');
      const qs = [];
      C.preguntas.forEach((q) => {
        if (q.tipo === 'test') qs.push([q.enunciado + (q.multi ? ' Puede haber más de una respuesta.' : '') + ' Opciones: ' + q.opciones.map((o) => o.t).join(', ') + '.', 'La respuesta es: ' + q.opciones.filter((o) => o.ok).map((o) => o.t).join(' y ') + '.']);
        else if (q.tipo === 'vf') qs.push([q.enunciado + ' ¿Verdadero o falso?', q.vf ? 'Verdadero.' : 'Falso.']);
        else if (q.tipo === 'hueco') { const x = huecoTexto(q.frase); qs.push(['Completa la frase: ' + x.con.replace(/_____/g, 'algo'), 'La palabra que falta es ' + x.palabra + '.']); }
      });
      C.frases.map(huecoDe).filter(Boolean).slice(0, Math.max(3, 8 - qs.length)).forEach((x) => qs.push(['¿Qué palabra falta? ' + x.con.replace('_____', 'algo') , x.palabra + '. La frase completa es: ' + x.frase]));
      qs.forEach((q, i) => { di('A', (i === 0 ? 'Primera pregunta. ' : i === qs.length - 1 ? 'Última pregunta. ' : '') + q[0]); pausa(3); di('B', q[1]); });
      di('B', '¿Cuántas acertaste? Si fallaste alguna, vuelve a la lección o prueba las tarjetas.');
    } else {
      di('A', 'Hoy repasamos ' + C.titulo + '.');
      di('B', 'Genial, vamos allá. ¿Por dónde empezamos?');
      let turno = 0, p = 0;
      C.caps.forEach((k, ci) => {
        if (k.nombre) di(ci % 2 ? 'B' : 'A', (ci === 0 ? 'Empecemos por: ' : 'Siguiente tema: ') + k.nombre + '.');
        k.escenas.forEach((e) => frases(e).forEach((f) => { di(turno % 2 ? 'B' : 'A', f); turno++; }));
        if (ci < C.caps.length - 1) di(turno % 2 ? 'B' : 'A', PUENTES[p++ % PUENTES.length]);
      });
      di('A', 'Y hasta aquí el repaso de ' + C.titulo + '.');
      di('B', 'Ahora, a practicar con las tarjetas y el simulacro.');
    }
    return S;
  }

  /* ---------- memoria del estudiante (en este navegador) ---------- */
  const KEY = 'chispa_estudio';
  const leer = (id) => { try { return JSON.parse(localStorage.getItem(KEY) || '{}')[id] || {}; } catch (e) { return {}; } };
  const guardar = (id, d) => { try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); all[id] = Object.assign(all[id] || {}, d); localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* nada */ } };

  /* ======================================================================= */
  function abrir(root, c, opts) {
    opts = opts || {};
    const C = contenido(c);
    const id = c.id || 'sin-id';
    const limpiar = [];
    const parar = () => { while (limpiar.length) { try { limpiar.pop()(); } catch (e) { /* nada */ } } };

    const zona = h('div', { class: 'est-zona' });
    const tabs = [['aprender', '🎧', 'Aprender'], ['practicar', '🧠', 'Practicar'], ['examen', '📝', 'Examen']];
    const tabBtns = tabs.map(([k, ic, n]) => h('button', { class: 'est-tab', role: 'tab', 'data-k': k, onclick: () => ir(k) }, h('span', { 'aria-hidden': 'true', text: ic }), n));
    function ir(k) {
      parar();
      tabBtns.forEach((b) => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      zona.innerHTML = '';
      put(zona, k === 'aprender' ? aprender() : k === 'practicar' ? practicar() : examen());
    }

    const vacio = !C.escenas.length && !C.preguntas.length;
    put(root, h('div', { class: 'est' },
      h('header', { class: 'est-top' },
        opts.back ? h('a', { class: 'btn ghost sm', href: opts.back, text: '← Volver' }) : null,
        h('div', { class: 'est-tit' }, h('small', { text: 'Modo estudio' }), h('strong', { text: C.titulo }))),
      vacio ? h('div', { class: 'empty' }, h('div', { class: 'empty-e', text: '📚' }), h('p', { text: 'Esta creación no tiene todavía textos ni preguntas para estudiar. Añade párrafos y preguntas (o créala desde un guion) y vuelve aquí.' }))
        : [h('nav', { class: 'est-tabs', role: 'tablist', 'aria-label': 'Momentos de estudio' }, tabBtns), zona]));
    if (!vacio) ir(C.escenas.length ? 'aprender' : 'practicar');
    return { destroy: parar };

    /* -------------------- APRENDER: pódcast -------------------- */
    function aprender() {
      if (!C.escenas.length) return h('div', { class: 'empty' }, h('p', { text: 'No hay texto que leer en esta creación. Pasa a Practicar o al Examen.' }));
      const sinVoz = !('speechSynthesis' in window);
      const wrap = h('div', { class: 'est-pod' });
      const elegir = h('div', { class: 'pod-tipos', role: 'radiogroup', 'aria-label': 'Tipo de pódcast' });
      TIPOS.forEach((t, i) => {
        const S = guion(C, t.id);
        const dur = minutos(S.reduce((a, s) => a + (s.texto ? palabras(s.texto) : s.pausa * WPM / 60), 0));
        put(elegir, h('button', { class: 'pod-tipo' + (i === 0 ? ' rec' : ''), role: 'radio', 'aria-checked': 'false', onclick: () => reproducir(t, S) },
          h('span', { class: 'pod-ic', 'aria-hidden': 'true', text: t.ic }),
          h('span', { class: 'pod-tx' }, h('strong', { text: t.n + ' · ' + dur }), h('small', { text: t.d })),
          i === 0 ? h('em', { class: 'pod-rec', text: 'Recomendado' }) : null));
      });
      put(wrap, h('div', { class: 'est-intro' }, h('h2', { text: 'Escucha la lección' }), h('p', { class: 'muted', text: 'Tu navegador la lee en voz alta mientras ves el texto iluminado. Elige cómo quieres escucharla.' })), elegir);
      if (sinVoz) put(wrap, h('p', { class: 'note', text: 'Este navegador no puede leer en voz alta. Prueba con Chrome, Edge o Safari actualizados.' }));
      const sala = h('div', { class: 'pod-sala', hidden: true });
      put(wrap, sala);

      function voces() {
        const vs = sinVoz ? [] : speechSynthesis.getVoices();
        const es = vs.filter((v) => /^es/i.test(v.lang));
        const pref = es.filter((v) => /es[-_]ES/i.test(v.lang)).concat(es.filter((v) => !/es[-_]ES/i.test(v.lang)));
        return pref.length ? pref : vs;
      }

      function reproducir(tipo, S) {
        parar();
        elegir.querySelectorAll('.pod-tipo').forEach((b) => b.setAttribute('aria-checked', b.querySelector('strong').textContent.startsWith(tipo.n) ? 'true' : 'false'));
        sala.hidden = false; sala.innerHTML = '';
        let i = 0, sonando = false, ut = null, espera = null, vel = 1;
        const vs = voces();
        const selA = h('select', { class: 'inp sm', 'aria-label': 'Voz A' }), selB = h('select', { class: 'inp sm', 'aria-label': 'Voz B' });
        vs.forEach((v, k) => { put(selA, h('option', { value: k, text: v.name + ' (' + v.lang + ')' })); put(selB, h('option', { value: k, text: v.name + ' (' + v.lang + ')' })); });
        selB.value = vs.length > 1 ? 1 : 0;
        const velSel = h('select', { class: 'inp sm', 'aria-label': 'Velocidad' }, [0.75, 1, 1.25, 1.5].map((v) => h('option', { value: v, text: v + '×', selected: v === 1 })));
        velSel.addEventListener('change', () => { vel = +velSel.value; if (sonando) decir(i); });
        const btnPlay = h('button', { class: 'pod-play', 'aria-label': 'Reproducir', onclick: () => (sonando ? pausar() : decir(i)) }, '▶');
        const estado = h('span', { class: 'pod-est', 'aria-live': 'polite' });
        const lista = h('ol', { class: 'pod-trans' });
        const filas = S.map((s, k) => {
          if (s.pausa) return lista.appendChild(h('li', { class: 'pod-pausa', text: '⏸ Piensa tu respuesta…' }));
          let pos = 0;
          const spans = s.texto.split(/(\s+)/).map((w) => { const sp = h('span', { text: w }); sp.dataset.a = pos; pos += w.length; sp.dataset.b = pos; return sp; });
          return lista.appendChild(h('li', { class: 'pod-l q' + s.quien, onclick: () => decir(k) }, tipo.id === 'dialogo' || tipo.id === 'qa' ? h('b', { text: s.quien === 'A' ? 'Ana' : 'Leo' }) : null, h('span', { class: 'pod-p' }, spans)));
        });
        put(sala, 
          h('div', { class: 'pod-ctrl' },
            h('div', { class: 'pod-orb', 'aria-hidden': 'true' }),
            h('div', { class: 'pod-btns' },
              h('button', { class: 'btn sm', 'aria-label': 'Anterior', onclick: () => decir(Math.max(0, i - 1)) }, '⏮'), btnPlay,
              h('button', { class: 'btn sm', 'aria-label': 'Siguiente', onclick: () => decir(Math.min(S.length - 1, i + 1)) }, '⏭')),
            estado,
            h('div', { class: 'pod-opts' }, h('label', {}, 'Velocidad ', velSel),
              vs.length ? h('label', {}, tipo.id === 'dialogo' || tipo.id === 'qa' ? 'Voz de Ana ' : 'Voz ', selA) : null,
              vs.length > 1 && (tipo.id === 'dialogo' || tipo.id === 'qa') ? h('label', {}, 'Voz de Leo ', selB) : null)),
          h('h3', { class: 'pod-h', text: 'Transcripción' }), lista);

        function marca(k) {
          filas.forEach((f, j) => f.classList.toggle('on', j === k));
          if (filas[k]) lista.scrollTo({ top: Math.max(0, filas[k].offsetTop - lista.clientHeight / 3), behavior: 'smooth' });
          estado.textContent = (k + 1) + ' / ' + S.length;
        }
        function pausar() {
          sonando = false; clearTimeout(espera); sala.classList.remove('sonando');
          if (!sinVoz) speechSynthesis.cancel();
          btnPlay.textContent = '▶'; btnPlay.setAttribute('aria-label', 'Reproducir');
        }
        function decir(k) {
          clearTimeout(espera);
          if (!sinVoz) speechSynthesis.cancel();
          if (k >= S.length) { pausar(); estado.textContent = 'Terminado ✓'; filas.forEach((f) => f.classList.remove('on')); return; }
          i = k; sonando = true; sala.classList.add('sonando'); marca(k);
          btnPlay.textContent = '⏸'; btnPlay.setAttribute('aria-label', 'Pausa');
          const s = S[k];
          if (s.pausa || sinVoz) { espera = setTimeout(() => { if (sonando) decir(k + 1); }, (s.pausa || Math.max(2, palabras(s.texto) / 2.6)) * 1000 / vel); return; }
          ut = new SpeechSynthesisUtterance(s.texto);
          const v = vs[+(s.quien === 'B' ? selB.value : selA.value)];
          if (v) { ut.voice = v; ut.lang = v.lang; } else ut.lang = 'es-ES';
          ut.rate = vel;
          ut.pitch = s.quien === 'B' && selA.value === selB.value ? 0.8 : 1;
          const spans = filas[k].querySelectorAll('.pod-p span');
          ut.onboundary = (e) => { spans.forEach((sp) => sp.classList.toggle('w', e.charIndex >= +sp.dataset.a && e.charIndex < +sp.dataset.b && sp.textContent.trim() !== '')); };
          ut.onend = () => { spans.forEach((sp) => sp.classList.remove('w')); if (sonando && i === k) decir(k + 1); };
          ut.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') { estado.textContent = 'No he podido leer este fragmento.'; } };
          speechSynthesis.speak(ut);
        }
        limpiar.push(pausar);
        decir(0);
      }
      if (!sinVoz) { const r = () => {}; speechSynthesis.addEventListener('voiceschanged', r); limpiar.push(() => speechSynthesis.removeEventListener('voiceschanged', r)); speechSynthesis.getVoices(); }
      return wrap;
    }

    /* -------------------- PRACTICAR -------------------- */
    function selectorNivel(onChange, ini) {
      const g = h('div', { class: 'est-nivel', role: 'radiogroup', 'aria-label': 'Dificultad' }, h('span', { class: 'fld-l', text: 'Dificultad' }));
      [['facil', 'Fácil'], ['medio', 'Medio'], ['dificil', 'Difícil']].forEach(([k, n]) => put(g, h('button', { class: 'est-niv' + (k === ini ? ' on' : ''), role: 'radio', 'aria-checked': k === ini ? 'true' : 'false', onclick: (e) => {
        g.querySelectorAll('.est-niv').forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); });
        e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-checked', 'true'); onChange(k);
      } }, n)));
      return g;
    }

    function practicar() {
      const wrap = h('div', { class: 'est-prac' });
      const caja = h('div', { class: 'prac-caja' });
      let modo = 'tarjetas', nivel = 'medio';
      const modos = h('div', { class: 'prac-modos' },
        h('button', { class: 'prac-modo on', onclick: (e) => cambia('tarjetas', e) }, h('span', { text: '🗂️' }), h('strong', { text: 'Tarjetas de memoria' }), h('small', { text: 'Pregunta delante, respuesta detrás' })),
        h('button', { class: 'prac-modo', onclick: (e) => cambia('vf', e) }, h('span', { text: '✔️' }), h('strong', { text: 'Verdadero o falso' }), h('small', { text: 'Decide rápido si la frase es cierta' })));
      function cambia(m, e) { modo = m; modos.querySelectorAll('.prac-modo').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); pinta(); }
      function pinta() { parar(); caja.innerHTML = ''; put(caja, modo === 'tarjetas' ? mazo(nivel) : vf(nivel)); }
      put(wrap, h('div', { class: 'est-intro' }, h('h2', { text: 'Practica' }), h('p', { class: 'muted', text: 'Las tarjetas y las frases salen de la propia lección. Repite hasta dominarlas.' })),
        modos, selectorNivel((k) => { nivel = k; pinta(); }, nivel), caja);
      pinta();
      return wrap;
    }

    function mazo(nivel) {
      let cola = tarjetas(C, nivel);
      const total = cola.length;
      if (!total) return h('p', { class: 'muted', text: 'No hay suficiente texto para hacer tarjetas.' });
      let sabidas = 0, girada = false;
      const barra = h('div', { class: 'est-bar' }, h('i'));
      const cont = h('p', { class: 'small est-cont' });
      const frente = h('div', { class: 'fc-cara fc-frente' }), dorso = h('div', { class: 'fc-cara fc-dorso' });
      const carta = h('button', { class: 'fc', 'aria-label': 'Tarjeta: pulsa para darle la vuelta', onclick: () => girar() }, h('div', { class: 'fc-in' }, frente, dorso));
      const acc = h('div', { class: 'fc-acc' });
      const zonaC = h('div', { class: 'fc-zona' }, carta, acc);
      function girar() {
        girada = !girada; carta.classList.toggle('girada', girada);
        acc.innerHTML = '';
        if (girada) put(acc, h('button', { class: 'btn', onclick: () => siguiente(false) }, '🔁 Repasar otra vez'), h('button', { class: 'btn primary', onclick: () => siguiente(true) }, '✓ Me la sé'));
        else put(acc, h('button', { class: 'btn primary', onclick: girar }, 'Dar la vuelta'));
      }
      function pinta() {
        const t = cola[0];
        girada = true; girar();
        frente.innerHTML = ''; dorso.innerHTML = '';
        put(frente, h('small', { text: 'Pregunta' }), h('p', { text: t.frente }), nivel === 'facil' && t.pista ? h('em', { class: 'fc-pista', text: 'Pista: empieza por «' + t.pista[0].toUpperCase() + '» y tiene ' + t.pista.length + ' letras' }) : null);
        put(dorso, h('small', { text: 'Respuesta' }), h('p', { class: 'fc-r', text: t.dorso }), t.completa ? h('em', { class: 'fc-pista', text: t.completa }) : null);
        cont.textContent = 'Dominadas ' + sabidas + ' de ' + total + ' · quedan ' + cola.length;
        barra.firstChild.style.width = Math.round(sabidas / total * 100) + '%';
      }
      function siguiente(sabe) {
        const t = cola.shift();
        if (sabe) sabidas++; else cola.splice(Math.min(cola.length, 2 + Math.floor(Math.random() * 3)), 0, t);
        if (!cola.length) {
          barra.firstChild.style.width = '100%';
          guardar(id, { tarjetas: Date.now() });
          zonaC.innerHTML = '';
          put(zonaC, h('div', { class: 'est-fin' }, h('div', { class: 'est-fin-e', text: '🎉' }), h('h3', { text: '¡Mazo dominado!' }), h('p', { class: 'muted', text: 'Has repasado las ' + total + ' tarjetas. Ahora prueba el verdadero o falso o el simulacro.' }),
            h('button', { class: 'btn primary', onclick: () => { cola = tarjetas(C, nivel); sabidas = 0; zonaC.innerHTML = ''; put(zonaC, carta, acc); pinta(); } }, 'Repetir el mazo')));
          cont.textContent = 'Dominadas ' + total + ' de ' + total;
          return;
        }
        pinta();
      }
      const onKey = (e) => { if (e.target.closest('input,select,textarea')) return; if (e.code === 'Space') { e.preventDefault(); girar(); } };
      document.addEventListener('keydown', onKey); limpiar.push(() => document.removeEventListener('keydown', onKey));
      pinta();
      return h('div', {}, barra, cont, zonaC);
    }

    function vf(nivel) {
      const n = nivel === 'facil' ? 6 : nivel === 'medio' ? 10 : 14;
      const seg = nivel === 'dificil' ? 10 : 0;
      const items = verdaderoFalso(C, n);
      if (!items.length) return h('p', { class: 'muted', text: 'No hay suficiente texto para hacer frases de verdadero o falso.' });
      let k = 0, bien = 0, reloj = null;
      const barra = h('div', { class: 'est-bar' }, h('i'));
      const cont = h('p', { class: 'small est-cont' });
      const caja = h('div', { class: 'vf-caja' });
      limpiar.push(() => clearInterval(reloj));
      function pinta() {
        clearInterval(reloj);
        caja.innerHTML = '';
        if (k >= items.length) {
          const nota = Math.round(bien / items.length * 100);
          put(caja, h('div', { class: 'est-fin' }, h('div', { class: 'est-fin-e', text: nota >= 80 ? '🏆' : nota >= 50 ? '👍' : '💪' }), h('h3', { text: bien + ' de ' + items.length + ' bien (' + nota + ' %)' }),
            h('p', { class: 'muted', text: nota >= 80 ? '¡Muy bien! Estás listo para el simulacro.' : 'Repasa la lección o las tarjetas y vuelve a intentarlo.' }),
            h('button', { class: 'btn primary', onclick: () => { caja.parentNode.replaceWith(vf(nivel)); } }, 'Otra ronda')));
          barra.firstChild.style.width = '100%';
          return;
        }
        const it = items[k];
        cont.textContent = 'Frase ' + (k + 1) + ' de ' + items.length + ' · aciertos: ' + bien;
        barra.firstChild.style.width = Math.round(k / items.length * 100) + '%';
        const fb = h('div', { class: 'vf-fb', role: 'status', 'aria-live': 'polite' });
        const tiempo = seg ? h('span', { class: 'vf-t', text: seg + ' s' }) : null;
        const responde = (r) => {
          clearInterval(reloj);
          botones.forEach((b) => { b.disabled = true; });
          const ok = r === it.ok;
          if (ok) bien++;
          fb.className = 'vf-fb ' + (ok ? 'ok' : 'ko');
          put(fb, h('strong', { text: r === null ? '⏱ Se acabó el tiempo. ' : ok ? '✓ ¡Correcto! ' : '✗ No es así. ' }), 'Era ' + (it.ok ? 'verdadero' : 'falso') + '. ', it.nota && !it.ok ? h('em', { text: it.nota }) : null);
          put(fb, h('button', { class: 'btn primary sm', onclick: () => { k++; pinta(); } }, k === items.length - 1 ? 'Ver resultado' : 'Siguiente →'));
        };
        const botones = [h('button', { class: 'vf-b v', onclick: () => responde(true) }, '✓ Verdadero'), h('button', { class: 'vf-b f', onclick: () => responde(false) }, '✗ Falso')];
        put(caja, h('div', { class: 'vf-card' }, tiempo, h('p', { class: 'vf-tx', text: it.texto })), h('div', { class: 'vf-bs' }, botones), fb);
        if (seg) { let s = seg; reloj = setInterval(() => { s--; tiempo.textContent = s + ' s'; if (s <= 0) responde(null); }, 1000); }
      }
      pinta();
      return h('div', {}, barra, cont, caja);
    }

    /* -------------------- EXAMEN: simulacro -------------------- */
    function bancoExamen(max) {
      const out = [];
      C.preguntas.forEach((q) => {
        if (q.tipo === 'test') out.push({ tipo: q.multi ? 'multi' : 'test', enunciado: q.enunciado, opciones: mezcla(q.opciones) });
        else if (q.tipo === 'vf') out.push({ tipo: 'vf', enunciado: q.enunciado, ok: q.vf });
        else if (q.tipo === 'hueco') { const x = huecoTexto(q.frase); out.push({ tipo: 'escribe', enunciado: x.con, sol: x.palabra, completa: x.frase }); }
      });
      const hs = mezcla(C.frases.map(huecoDe).filter(Boolean));
      const vfs = verdaderoFalso(Object.assign({}, C, { preguntas: [] }), 6);
      let a = 0, b = 0;
      while (out.length < Math.min(max, 8) && (a < hs.length || b < vfs.length)) {
        if (a < hs.length) { const x = hs[a++]; out.push({ tipo: 'escribe', enunciado: x.con, sol: x.palabra, completa: x.frase }); }
        if (out.length < Math.min(max, 8) && b < vfs.length) { const x = vfs[b++]; out.push({ tipo: 'vf', enunciado: x.texto, ok: x.ok, nota: x.nota }); }
      }
      return mezcla(out).slice(0, max);
    }

    function examen() {
      const wrap = h('div', { class: 'est-exa' });
      const mem = leer(id);
      const nombre = h('input', { class: 'inp', type: 'text', placeholder: 'Tu nombre (opcional)', 'aria-label': 'Tu nombre', value: mem.alias || '' });
      const durSel = h('select', { class: 'inp', 'aria-label': 'Tiempo' }, [['0', 'Sin límite de tiempo'], ['300', '5 minutos'], ['600', '10 minutos'], ['1200', '20 minutos']].map(([v, t]) => h('option', { value: v, text: t, selected: v === '600' })));
      const numSel = h('select', { class: 'inp', 'aria-label': 'Número de preguntas' }, [['8', '8 preguntas'], ['12', '12 preguntas'], ['20', 'Hasta 20 preguntas']].map(([v, t]) => h('option', { value: v, text: t, selected: v === '12' })));
      const disponibles = bancoExamen(20).length;
      put(wrap, h('div', { class: 'est-intro' }, h('h2', { text: 'Simulacro de examen' }), h('p', { class: 'muted', text: 'Como el de verdad: preguntas mezcladas, reloj y sin ver las soluciones hasta el final. Al terminar tendrás tu nota sobre 10.' })),
        mem.mejor != null ? h('p', { class: 'exa-mejor' }, '🏅 Tu mejor nota: ', h('strong', { text: String(mem.mejor).replace('.', ',') }), ' · ' + (mem.intentos || 0) + (mem.intentos === 1 ? ' intento' : ' intentos')) : null,
        disponibles ? h('div', { class: 'exa-conf' }, nombre, numSel, durSel, h('button', { class: 'btn primary lg', onclick: () => empezar(bancoExamen(+numSel.value)) }, 'Empezar simulacro →'))
          : h('p', { class: 'muted', text: 'No hay suficientes preguntas ni texto para un simulacro.' }));

      function empezar(items, esRepeticion) {
        parar();
        const alias = limpio(nombre.value);
        if (alias) guardar(id, { alias: alias });
        const resp = items.map(() => null);
        let k = 0, quedan = +durSel.value, reloj = null;
        wrap.innerHTML = '';
        const reloj$ = h('span', { class: 'exa-reloj', 'aria-live': 'off' });
        const cont = h('span', { class: 'exa-cont' });
        const barra = h('div', { class: 'est-bar' }, h('i'));
        const caja = h('div', { class: 'exa-caja' });
        put(wrap, h('div', { class: 'exa-top' }, cont, h('div', { class: 'grow' }), reloj$), barra, caja);
        const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        if (quedan) { reloj$.textContent = '⏱ ' + fmt(quedan); reloj = setInterval(() => { quedan--; reloj$.textContent = '⏱ ' + fmt(Math.max(0, quedan)); reloj$.classList.toggle('poco', quedan <= 30); if (quedan <= 0) terminar(true); }, 1000); }
        limpiar.push(() => clearInterval(reloj));
        const t0 = Date.now();

        function pinta() {
          caja.innerHTML = '';
          const it = items[k];
          cont.textContent = 'Pregunta ' + (k + 1) + ' de ' + items.length;
          barra.firstChild.style.width = Math.round(k / items.length * 100) + '%';
          const card = h('div', { class: 'exa-card' });
          let leerResp = () => null;
          if (it.tipo === 'test' || it.tipo === 'multi' || it.tipo === 'vf') {
            const ops = it.tipo === 'vf' ? [{ t: 'Verdadero' }, { t: 'Falso' }] : it.opciones;
            const multi = it.tipo === 'multi';
            const sel = new Set(resp[k] || []);
            put(card, h('p', { class: 'exa-enun', text: it.enunciado }), multi ? h('p', { class: 'small muted', text: 'Puede haber más de una respuesta correcta.' }) : null);
            const lista = h('div', { class: 'exa-ops', role: multi ? 'group' : 'radiogroup' });
            ops.forEach((o, j) => {
              const b = h('button', { class: 'exa-op' + (sel.has(j) ? ' on' : ''), role: multi ? 'checkbox' : 'radio', 'aria-checked': sel.has(j) ? 'true' : 'false', onclick: () => {
                if (!multi) sel.clear();
                if (sel.has(j)) sel.delete(j); else sel.add(j);
                lista.querySelectorAll('.exa-op').forEach((x, m) => { x.classList.toggle('on', sel.has(m)); x.setAttribute('aria-checked', sel.has(m) ? 'true' : 'false'); });
              } }, h('span', { class: 'exa-l', text: String.fromCharCode(65 + j) }), o.t);
              put(lista, b);
            });
            put(card, lista);
            leerResp = () => (sel.size ? Array.from(sel) : null);
          } else {
            const inp = h('input', { class: 'inp lg', type: 'text', placeholder: 'Escribe la palabra que falta', 'aria-label': 'Respuesta', value: resp[k] || '', autocomplete: 'off' });
            inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') avanzar(); });
            put(card, h('p', { class: 'small muted', text: 'Completa la frase:' }), h('p', { class: 'exa-enun', text: it.enunciado }), inp);
            setTimeout(() => inp.focus(), 30);
            leerResp = () => (limpio(inp.value) || null);
          }
          function avanzar(salto) { resp[k] = salto ? resp[k] : leerResp(); if (k < items.length - 1) { k++; pinta(); } else terminar(false); }
          put(caja, card, h('div', { class: 'exa-nav' },
            k > 0 ? h('button', { class: 'btn', onclick: () => { resp[k] = leerResp(); k--; pinta(); } }, '← Anterior') : h('span'),
            h('div', { class: 'grow' }),
            h('button', { class: 'btn ghost', onclick: () => avanzar(true) }, 'Saltar'),
            h('button', { class: 'btn primary', onclick: () => avanzar(false) }, k === items.length - 1 ? 'Entregar ✓' : 'Siguiente →')));
        }

        function correcta(it, r) {
          if (r == null) return false;
          if (it.tipo === 'vf') return (r[0] === 0) === it.ok;
          if (it.tipo === 'test' || it.tipo === 'multi') { const ok = it.opciones.map((o, j) => (o.ok ? j : -1)).filter((j) => j >= 0); return ok.length === r.length && ok.every((j) => r.includes(j)); }
          return it.sol.split(' / ').map(norm).join(' ') === norm(r) || norm(it.sol) === norm(r);
        }
        const solucion = (it) => (it.tipo === 'vf' ? (it.ok ? 'Verdadero' : 'Falso') : it.tipo === 'escribe' ? it.sol : it.opciones.filter((o) => o.ok).map((o) => o.t).join(' · '));
        const tuya = (it, r) => (r == null ? 'Sin responder' : it.tipo === 'vf' ? (r[0] === 0 ? 'Verdadero' : 'Falso') : it.tipo === 'escribe' ? r : r.map((j) => it.opciones[j].t).join(' · '));

        let entregado = false;
        function terminar(porTiempo) {
          if (entregado) return; // doble clic en «Entregar» o reloj a cero a la vez: solo cuenta una vez
          entregado = true;
          clearInterval(reloj);
          const bienes = items.map((it, j) => correcta(it, resp[j]));
          const aciertos = bienes.filter(Boolean).length;
          const nota = Math.round(aciertos / items.length * 100) / 10;
          const seg = Math.round((Date.now() - t0) / 1000);
          const m = leer(id);
          guardar(id, { mejor: m.mejor == null ? nota : Math.max(m.mejor, nota), intentos: (m.intentos || 0) + 1, ultima: nota });
          try {
            const all = Resultados.all();
            all.push({ id: uid(), creacionId: id + ':simulacro', titulo: C.titulo + ' · Simulacro', alias: alias || 'Anónimo', fecha: Date.now(), puntos: aciertos, max: items.length, respondidas: resp.filter((r) => r != null).length, total: items.length, respuestas: {} });
            Resultados.save(all);
          } catch (e) { /* nada */ }
          const fallos = items.map((it, j) => ({ it: it, r: resp[j], ok: bienes[j] })).filter((x) => !x.ok);
          const msg = nota >= 9 ? '¡Sobresaliente! Lo dominas.' : nota >= 7 ? '¡Notable! Repasa los fallos y a por el 10.' : nota >= 5 ? 'Aprobado. Repasa los fallos con las tarjetas.' : 'Todavía no. Escucha la lección otra vez y repite el simulacro.';
          wrap.innerHTML = '';
          put(wrap, h('div', { class: 'exa-res' },
            h('div', { class: 'exa-nota' + (nota >= 5 ? ' ok' : ' ko') }, h('small', { text: 'Tu nota' }), h('strong', { text: String(nota).replace('.', ',') }), h('span', { text: '/ 10' })),
            h('div', {}, h('h2', { text: msg }), h('p', { class: 'muted', text: aciertos + ' de ' + items.length + ' bien · ' + Math.floor(seg / 60) + ' min ' + (seg % 60) + ' s' + (porTiempo ? ' · se acabó el tiempo' : '') + (esRepeticion ? ' · repaso de fallos' : '') })),
            h('div', { class: 'exa-acc' },
              fallos.length ? h('button', { class: 'btn primary', onclick: () => empezar(mezcla(fallos.map((x) => x.it)), true) }, '🔁 Repetir solo los fallos (' + fallos.length + ')') : null,
              h('button', { class: 'btn', onclick: () => empezar(bancoExamen(+numSel.value)) }, 'Nuevo simulacro'))),
            fallos.length ? h('section', { class: 'exa-fallos' }, h('h3', { text: 'Revisa tus fallos' }),
              fallos.map((x) => h('article', { class: 'exa-fallo' }, h('p', { class: 'exa-enun sm', text: x.it.enunciado }),
                h('p', {}, h('span', { class: 'ko', text: '✗ Tu respuesta: ' }), tuya(x.it, x.r)),
                h('p', {}, h('span', { class: 'ok', text: '✓ Correcta: ' }), solucion(x.it)),
                x.it.completa ? h('p', { class: 'small muted', text: x.it.completa }) : x.it.nota ? h('p', { class: 'small muted', text: x.it.nota }) : null)))
              : h('p', { class: 'exa-perfecto', text: '🎉 Ningún fallo. ¡Perfecto!' }));
        }
        pinta();
      }
      return wrap;
    }
  }

  return { abrir: abrir, contenido: contenido, guion: guion, tarjetas: tarjetas, verdaderoFalso: verdaderoFalso };
})();
