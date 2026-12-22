/* Chispa · del guion a la creación.
   Convierte un guion escrito como en un taller de vídeo (líneas «## Capítulo», párrafos = escenas)
   en una presentación interactiva: portada, capítulos, una diapositiva por escena y un repaso con huecos. */
const Guion = (() => {
  const C = { teal: '#0F5257', teal2: '#17707A', coral: '#FF6B4A', coralD: '#D14124', sand: '#FFF6EC', ink: '#1E2A32', sun: '#FFC94A', mist: '#E6EFEF', white: '#ffffff' };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const WPM = 150;

  function palabras(t) { return (String(t).match(/\S+/g) || []).length; }

  /* Parte un párrafo en escenas de unas pocas frases. */
  function trocear(par, modo) {
    const frases = (par.match(/[^.!?¡¿…]+[.!?…]+["»”)]*|[^.!?]+$/g) || [par]).map((s) => s.trim()).filter(Boolean);
    if (modo === 'parrafo') return [par.trim()];
    const max = modo === 'frase' ? 1 : 2;
    const out = [];
    for (let i = 0; i < frases.length; i += max) out.push(frases.slice(i, i + max).join(' '));
    return out;
  }

  /* «? ¿Pregunta? | opción | *correcta | opción» */
  function pregunta(linea) {
    const partes = linea.replace(/^\?\s*/, '').split('|').map((x) => x.trim()).filter(Boolean);
    if (partes.length < 3) return null;
    const ops = partes.slice(1).map((t) => ({ t: t.replace(/^\*\s*/, ''), ok: /^\*/.test(t) }));
    if (!ops.some((o) => o.ok)) return null;
    return { enunciado: partes[0], opciones: ops };
  }

  function escenasDe(texto, modo) { return parse(texto, modo).caps.reduce((a, c) => a.concat(c.escenas), []); }

  /* Palabras para buscar una foto o vídeo de una escena. */
  const VACIAS = new Set('porque cuando entonces también durante mientras aunque sobre hasta desde donde cada todos todas estas estos esas esos nuestro nuestra puede pueden hacer tiene tienen será están había'.split(' '));
  function consulta(escena, tema) {
    const ps = (escena.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{5,}/g) || []).filter((w) => !VACIAS.has(w.toLowerCase())).sort((a, b) => b.length - a.length).slice(0, 2);
    return ((tema ? tema + ' ' : '') + ps.join(' ')).trim() || tema || 'naturaleza';
  }

  function parse(texto, modo) {
    const lineas = String(texto || '').replace(/\r/g, '').split('\n');
    let titulo = '';
    const caps = [{ nombre: '', escenas: [] }];
    const preguntas = [];
    let buf = [];
    const flush = () => {
      if (!buf.length) return;
      const par = buf.join(' ').replace(/\s+/g, ' ').trim();
      buf = [];
      if (par) trocear(par, modo).forEach((e) => caps[caps.length - 1].escenas.push(e));
    };
    lineas.forEach((l) => {
      const t = l.trim();
      if (/^#\s+/.test(t) && !/^##/.test(t)) { flush(); if (!titulo) titulo = t.replace(/^#\s+/, ''); return; }
      if (/^\?/.test(t)) { flush(); const q = pregunta(t); if (q) preguntas.push(q); return; }
      if (/^##\s*/.test(t)) { flush(); caps.push({ nombre: t.replace(/^##\s*/, ''), escenas: [] }); return; }
      if (!t) { flush(); return; }
      buf.push(t);
    });
    flush();
    const limpios = caps.filter((c) => c.escenas.length || c.nombre);
    return { titulo: titulo, caps: limpios, preguntas: preguntas };
  }

  /* Elige una palabra con peso para esconderla en un hueco. */
  function hueco(frase) {
    const ps = (frase.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{6,}/g) || []);
    if (!ps.length) return null;
    const w = ps.sort((a, b) => b.length - a.length)[0];
    return { w: w, texto: frase.replace(w, '[' + w + ']') };
  }

  function fuente(len) { return len < 70 ? 40 : len < 130 ? 32 : len < 210 ? 26 : 22; }

  function build(texto, opts) {
    opts = opts || {};
    const modo = opts.modo || 'frases';
    const g = parse(texto, modo);
    const total = g.caps.reduce((a, c) => a + c.escenas.length, 0);
    if (!total) return null;
    const palabrasTot = palabras(texto);
    const mins = Math.max(1, Math.round(palabrasTot / WPM));
    const titulo = opts.titulo || g.titulo || 'Mi guion';
    let n = 0;
    const eid = () => 'g' + (++n) + uid();
    const txt = (text, x, y, w, h, s) => ({ id: eid(), type: 'text', x: x, y: y, w: w, h: h, text: text, style: Object.assign({ fontSize: 22, color: C.ink }, s || {}) });
    const shape = (x, y, w, h, bg, s) => ({ id: eid(), type: 'shape', forma: 'rect', x: x, y: y, w: w, h: h, style: Object.assign({ bg: bg, radius: 18 }, s || {}) });
    const circ = (x, y, d, bg) => ({ id: eid(), type: 'shape', forma: 'circulo', x: x, y: y, w: d, h: d, style: { bg: bg } });
    const btn = (text, x, y, w, bg, color, actions) => ({ id: eid(), type: 'button', x: x, y: y, w: w, h: 52, text: text, style: { bg: bg, color: color, radius: 999, fontSize: 20, bold: true }, actions: actions || [{ trigger: 'click', tipo: 'siguiente' }] });
    const next = (label) => btn(label || 'Siguiente →', 750, 466, 170, C.coralD, C.white);
    const back = () => btn('← Anterior', 40, 466, 160, C.mist, C.teal, [{ trigger: 'click', tipo: 'anterior' }]);
    const pag = (fondo, elementos, tr) => ({ id: uid(), fondo: fondo, elementos: elementos, transicion: tr || 'deslizar' });
    const paginas = [];

    paginas.push(pag({ gradiente: [C.teal, C.teal2] }, [
      circ(690, -90, 380, C.coral), circ(820, 380, 150, C.sun),
      txt('DEL GUION A CHISPA', 70, 110, 520, 30, { color: C.sun, bold: true, fontSize: 18 }),
      txt(titulo, 66, 150, 620, 190, { color: C.white, bold: true, fontSize: titulo.length > 28 ? 52 : 66, font: 'redonda', lineHeight: 1.05 }),
      txt(total + ' escenas · ' + g.caps.filter((c) => c.nombre).length + ' capítulos · unos ' + mins + ' min de lectura', 70, 360, 560, 36, { color: C.mist, fontSize: 22 }),
      btn('Empezar →', 70, 420, 190, C.coralD, C.white)
    ], 'fundido'));

    let k = 0, cap = 0;
    const escenas = [];
    g.caps.forEach((c) => {
      if (c.nombre) {
        cap++;
        paginas.push(pag({ gradiente: [C.coralD, '#E8512F'] }, [
          txt('CAPÍTULO ' + cap, 80, 170, 600, 30, { color: C.white, bold: true, fontSize: 20 }),
          Object.assign(txt(c.nombre, 76, 210, 800, 150, { color: C.white, bold: true, fontSize: c.nombre.length > 30 ? 48 : 64, font: 'redonda', lineHeight: 1.05 }), { rol: 'capitulo' }),
          back(), next()
        ], 'zoom'));
      }
      c.escenas.forEach((e) => {
        k++;
        escenas.push(e);
        const med = opts.medios && opts.medios[k - 1];
        if (med) {
          const f2 = e.length < 90 ? 30 : e.length < 170 ? 26 : 22;
          const banda = e.length < 90 ? 120 : e.length < 170 ? 150 : 190;
          const m = Object.assign(opts.elemento(med, { x: 0, y: 0, w: 960, h: 540, radius: 0 }), { id: eid() });
          const cr = opts.credito(med);
          paginas.push(pag({ color: C.ink }, [
            m,
            shape(0, 0, 960, banda, C.teal, { radius: 0 }),
            Object.assign(txt(e, 36, 14, 888, banda - 28, { color: C.white, fontSize: f2, bold: true, lineHeight: 1.25 }), { rol: 'escena' }),
            txt('Escena ' + k + ' de ' + total + (c.nombre ? ' · ' + c.nombre : ''), 36, banda + 8, 420, 26, { color: C.white, fontSize: 14, bold: true, bg: C.ink })
          ].concat(cr ? [Object.assign(shape(20, 500, 560, 26, C.ink, { radius: 8, color: C.white, fontSize: 14 }), { text: cr }, /^https:\/\//.test(med.enlace || '') ? { actions: [{ trigger: 'click', tipo: 'enlace', valor: med.enlace }] } : {})] : [], [back(), next()]), 'fundido'));
          return;
        }
        const claro = k % 2 === 1;
        const f = fuente(e.length);
        paginas.push(pag({ color: claro ? C.sand : C.white }, [
          shape(0, 0, 14, 540, claro ? C.coralD : C.teal, { radius: 0 }),
          txt('Escena ' + k + ' de ' + total + (c.nombre ? ' · ' + c.nombre : ''), 70, 44, 780, 28, { color: C.teal, bold: true, fontSize: 17 }),
          Object.assign(txt(e, 70, 100, 820, 330, { color: C.ink, fontSize: f, lineHeight: 1.35 }), { rol: 'escena' }),
          back(), next()
        ], k % 3 === 0 ? 'fundido' : 'deslizar'));
      });
    });

    if (g.preguntas.length) {
      paginas.push(pag({ gradiente: [C.coralD, '#E8512F'] }, [
        txt('AHORA TÚ', 80, 170, 600, 30, { color: C.white, bold: true, fontSize: 20 }),
        txt('Pon a prueba lo que has visto', 76, 210, 800, 150, { color: C.white, bold: true, fontSize: 58, font: 'redonda', lineHeight: 1.05 }),
        back(), next('Empezar →')
      ], 'zoom'));
      g.preguntas.forEach((p, i) => {
        const multi = p.opciones.filter((o) => o.ok).length > 1;
        const qEl = { id: eid(), type: 'question', x: 80, y: 96, w: 800, h: 400, style: { bg: C.white, radius: 22, color: C.ink, fontSize: 22, sombra: true }, q: { modo: multi ? 'multiple' : 'unica', enunciado: p.enunciado, opciones: p.opciones, puntos: 10, tiempo: 0 } };
        paginas.push(pag({ color: C.sand }, [qEl, i === g.preguntas.length - 1 && opts.repaso === false ? next('Terminar ✓') : next()]));
      });
    }
    if (opts.repaso !== false) {
      const cand = escenas.map((e) => ({ e: e, h: hueco(e) })).filter((x) => x.h && x.e.length > 40 && x.e.length < 260);
      const paso = Math.max(1, Math.floor(cand.length / 3));
      const elegidas = [];
      for (let i = 0; i < cand.length && elegidas.length < 3; i += paso) elegidas.push(cand[i]);
      const preguntas = elegidas.map((x) => ({
        id: eid(), type: 'question', x: 80, y: 96, w: 800, h: 400,
        style: { bg: C.white, radius: 22, color: C.ink, fontSize: 22, sombra: true },
        q: { modo: 'huecos', enunciado: 'Completa la frase del guion', opciones: [], texto: x.h.texto, puntos: 10, tiempo: 0 }
      }));
      preguntas.forEach((q, i) => paginas.push(pag({ color: C.sand }, [q, i === preguntas.length - 1 ? next('Terminar ✓') : next()])));
    }

    paginas.push(pag({ gradiente: [C.teal, C.teal2] }, [
      txt('¡Guion convertido! 🎉', 60, 160, 840, 90, { color: C.white, bold: true, fontSize: 60, align: 'center', font: 'redonda' }),
      txt('Cambia lo que quieras: doble clic en cualquier texto. Añade imágenes, preguntas y ventanas desde la barra de la izquierda.', 140, 270, 680, 90, { color: C.mist, fontSize: 24, align: 'center' }),
      btn('Celebrar', 390, 390, 180, C.coralD, C.white, [{ trigger: 'click', tipo: 'confeti' }])
    ], 'zoom'));

    return { id: uid(), titulo: titulo, formato: '16:9', tema: { fuente: 'redonda' }, carpeta: '', creada: Date.now(), actualizada: Date.now(), paginas: paginas, _resumen: { escenas: total, capitulos: cap, minutos: mins } };
  }

  const EJEMPLO = '# Cómo nace una nube\n\n## El sol calienta el mar\nEl sol calienta la superficie del océano durante todo el día. El agua se evapora y sube convertida en vapor invisible.\n\n## El aire se enfría\nA medida que sube, el vapor se enfría y se condensa en minúsculas gotas. Millones de gotas juntas forman una nube blanca.\n\n## La lluvia vuelve a casa\nCuando las gotas pesan demasiado, caen en forma de lluvia. Los ríos devuelven el agua al mar y el ciclo empieza otra vez.\n\n? ¿Qué convierte el agua del mar en vapor? | La luna | *El sol | El viento\n? ¿Qué forman millones de gotas juntas? | *Una nube | Un río | Un volcán';

  return { parse: parse, build: build, escenasDe: escenasDe, consulta: consulta, EJEMPLO: EJEMPLO };
})();
