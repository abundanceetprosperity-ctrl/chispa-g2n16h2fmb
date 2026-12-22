/* Chispa · aplicación: rutas, panel, plantillas, asistente, marca, resultados y compartir */
const App = (() => {
  const h = Chispa.h;
  const app = document.getElementById('app');
  const FONT_NAMES = { sistema: 'Moderna', redonda: 'Redondeada', serif: 'Clásica', mono: 'Máquina', impacto: 'Impacto', manuscrita: 'Manuscrita' };
  let current = { destroy: null };

  /* ---------- utilidades de interfaz ---------- */
  function logo(size) {
    const s = size || 30;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('width', s); svg.setAttribute('height', s); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<rect width="32" height="32" rx="9" fill="#0F5257"/><path d="M16 5.5 18.5 13.5 26.5 16 18.5 18.5 16 26.5 13.5 18.5 5.5 16 13.5 13.5Z" fill="#FF6B4A"/><circle cx="24.5" cy="7.5" r="2.3" fill="#FFC94A"/>';
    return svg;
  }
  const brand = (size) => h('span', { class: 'brand' }, logo(size), h('span', { class: 'brand-name', text: 'Chispa' }));
  function toast(msg, ms) {
    let box = document.querySelector('.toasts');
    if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
    const t = h('div', { class: 'toast', text: msg });
    box.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms || 2800);
  }
  function modal(title, body, opts) {
    closeModal();
    const prevFocus = document.activeElement;
    const x = h('button', { class: 'modal-x', 'aria-label': 'Cerrar', text: '×', onclick: closeModal });
    const box = h('div', { class: 'modal' + (opts && opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mdl-t' }, x, h('h2', { id: 'mdl-t', text: title }), h('div', { class: 'modal-b' }, body));
    const ov = h('div', { class: 'modal-ov', onmousedown: (e) => { if (e.target === ov) closeModal(); } }, box);
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
    ov._prev = prevFocus;
    document.body.append(ov);
    const f = box.querySelector('input, button:not(.modal-x), select, textarea, a[href]') || x;
    setTimeout(() => f.focus(), 30);
    return box;
  }
  function closeModal() {
    const ov = document.querySelector('.modal-ov');
    if (!ov) return;
    if (ov._onclose) ov._onclose();
    ov.remove();
    if (ov._prev && ov._prev.focus) ov._prev.focus();
  }
  function confirmar(text, onYes, yesLabel) {
    modal('¿Seguro?', [h('p', { text: text }), h('div', { class: 'modal-actions' }, h('button', { class: 'btn ghost', text: 'Cancelar', onclick: closeModal }), h('button', { class: 'btn danger-solid', text: yesLabel || 'Sí, borrar', onclick: () => { closeModal(); onYes(); } }))]);
  }
  function pedir(title, label, def, onOk) {
    const inp = h('input', { class: 'inp', value: def || '', 'aria-label': label });
    const ok = () => { const v = inp.value.trim(); if (!v) return; closeModal(); onOk(v); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    modal(title, [h('label', { class: 'fld' }, h('span', { class: 'fld-l', text: label }), inp), h('div', { class: 'modal-actions' }, h('button', { class: 'btn ghost', text: 'Cancelar', onclick: closeModal }), h('button', { class: 'btn primary', text: 'Aceptar', onclick: ok }))]);
  }
  function download(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'application/octet-stream' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const slug = (s) => (s || 'chispa').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'chispa';
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'hace un momento';
    if (s < 3600) return 'hace ' + Math.floor(s / 60) + ' min';
    if (s < 86400) return 'hace ' + Math.floor(s / 3600) + ' h';
    if (s < 86400 * 7) return 'hace ' + Math.floor(s / 86400) + ' d';
    return new Date(t).toLocaleDateString('es-ES');
  }
  function readImage(file, max) {
    max = max || 1600;
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(fr.error);
      fr.onload = () => {
        const src = fr.result;
        if (file.size < 350 * 1024 || /svg|gif/.test(file.type)) return res(src);
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
        };
        img.onerror = () => res(src);
        img.src = src;
      };
      fr.readAsDataURL(file);
    });
  }

  /* miniaturas que se adaptan al tamaño de la tarjeta */
  const thumbRO = new ResizeObserver((entries) => entries.forEach((en) => fitThumb(en.target)));
  function fitThumb(box) {
    const pg = box.firstChild, W = +box.dataset.w, H = +box.dataset.h;
    const bw = box.clientWidth, bh = box.clientHeight;
    if (!bw || !bh) return;
    const s = Math.min(bw / W, bh / H);
    pg.style.transform = 'translate(' + (bw - W * s) / 2 + 'px,' + (bh - H * s) / 2 + 'px) scale(' + s + ')';
  }
  function fluidThumb(c, i) {
    const [W, H] = Chispa.sizeOf(c);
    const pg = Chispa.renderPage((c.paginas || [])[i || 0] || { elementos: [] }, c, { mode: 'thumb' });
    pg.style.transformOrigin = '0 0'; pg.style.position = 'absolute'; pg.style.left = '0'; pg.style.top = '0';
    const box = h('div', { class: 'fthumb', 'data-w': W, 'data-h': H }, pg);
    thumbRO.observe(box);
    return box;
  }

  /* ---------- crear ---------- */
  function blank(nombre) {
    return { id: uid(), titulo: nombre || 'Mi creación', formato: '16:9', tema: { fuente: 'sistema' }, carpeta: '', creada: Date.now(), actualizada: Date.now(), paginas: [{ id: uid(), fondo: { color: '#ffffff' }, transicion: 'fundido', elementos: [{ id: uid(), type: 'text', x: 80, y: 200, w: 800, h: 90, text: 'Haz doble clic para escribir tu título', style: { fontSize: 48, bold: true, color: '#1E2A32', align: 'center', font: 'redonda' } }] }] };
  }
  async function fromTemplate(t) {
    const c = clone(t.creacion);
    c.id = uid(); c.titulo = t.nombre; c.carpeta = ''; c.creada = c.actualizada = Date.now(); c.plantilla = t.id;
    c.paginas.forEach((p) => { p.id = uid(); });
    await DB.put(c);
    return c;
  }
  async function createAndOpen(promise) {
    const c = await promise;
    if (!c.id) return;
    await DB.put(c);
    sessionStorage.setItem('chispa_tip', '1');
    location.hash = '#/editor/' + c.id;
  }

  /* ---------- compartir ---------- */
  function b64url(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  async function pack(c) {
    const data = clone(c); delete data.carpeta;
    const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return b64url(new Uint8Array(await new Response(stream).arrayBuffer()));
  }
  async function unpack(code) {
    const stream = new Blob([unb64url(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return JSON.parse(await new Response(stream).text());
  }
  const baseUrl = () => location.href.split('#')[0];
  async function exportHTML(c) {
    const inl = (id) => { const n = document.getElementById(id); return n ? Promise.resolve(n.textContent) : null; };
    const [js, css] = await Promise.all([inl('ch-player-src') || fetch('js/player.js').then((r) => r.text()), inl('ch-player-css') || fetch('css/player.css').then((r) => r.text())]);
    const data = JSON.stringify(c).replace(/</g, '\\u003c');
    const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
    const html = '<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc(c.titulo || 'Creación') + '</title><meta name="generator" content="Chispa">' +
      '<style>html,body{margin:0;height:100%;background:#16232B}#root{position:fixed;inset:0}' + css + '</style></head><body><div id="root"></div>' +
      '<script>' + js.replace(/<\/script/gi, '<\\/script') + '<\/script>' +
      '<script>Chispa.mount(document.getElementById("root"),' + data + ',{askAlias:true});<\/script></body></html>';
    download(slug(c.titulo) + '.html', html, 'text/html');
  }
  function exportJSON(c) { download(slug(c.titulo) + '.chispa.json', JSON.stringify(c), 'application/json'); }

  async function share(c) {
    if (window.CHISPA_DEMO) {
      modal('Compartir «' + (c.titulo || 'Sin título') + '»', [
        h('div', { class: 'share-grid' },
          h('section', { class: 'share-card' }, h('h3', { text: '▶ Presentar' }), h('p', { class: 'muted', text: 'A pantalla completa, con flechas del teclado y lápiz para dibujar.' }), h('a', { class: 'btn primary', href: '#/presentar/' + c.id, onclick: closeModal }, 'Presentar ahora')),
          h('section', { class: 'share-card hl' }, h('h3', { text: '🧪 Versión de prueba' }), h('p', { class: 'muted', text: 'Estás usando Chispa dentro de una página de prueba. Aquí no se pueden descargar archivos ni imprimir, así que el enlace propio, el archivo sin internet, el PDF y la copia editable se activan cuando Chispa se publica en tu propia web.' }))),
      ], { wide: true });
      return;
    }
    const linkOut = h('input', { class: 'inp mono', readonly: true, value: 'Generando enlace…', 'aria-label': 'Enlace para compartir' });
    const embedOut = h('textarea', { class: 'inp mono', readonly: true, rows: 3, 'aria-label': 'Código para insertar' });
    const warn = h('p', { class: 'note', hidden: true });
    const copy = (el, label) => h('button', { class: 'btn sm', onclick: async () => { el.select(); try { await navigator.clipboard.writeText(el.value); } catch (e) { document.execCommand('copy'); } toast(label + ' copiado ✓'); } }, 'Copiar');
    modal('Compartir «' + (c.titulo || 'Sin título') + '»', [
      h('div', { class: 'share-grid' },
        h('section', { class: 'share-card' }, h('h3', { text: '🔗 Enlace' }), h('p', { class: 'muted', text: 'Quien lo abra verá tu creación. La creación viaja dentro del propio enlace: no se sube a ningún servidor.' }), h('div', { class: 'row' }, linkOut, copy(linkOut, 'Enlace')), warn),
        h('section', { class: 'share-card' }, h('h3', { text: '🧩 Insertar en una web' }), h('p', { class: 'muted', text: 'Pega este código en tu web, blog o plataforma de cursos.' }), embedOut, copy(embedOut, 'Código')),
        h('section', { class: 'share-card hl' }, h('h3', { text: '📴 Archivo que funciona sin internet' }), h('p', { class: 'muted', text: 'Un único archivo con todo dentro. Ábrelo en cualquier navegador, aunque no haya conexión. Gratis.' }), h('button', { class: 'btn primary', onclick: () => exportHTML(c).then(() => toast('Archivo descargado ✓')) }, '⬇ Descargar archivo')),
        h('section', { class: 'share-card' }, h('h3', { text: '🖨️ PDF o papel' }), h('p', { class: 'muted', text: 'Una página por diapositiva, sin cortes ni textos montados.' }), h('a', { class: 'btn', href: '#/imprimir/' + c.id, onclick: closeModal }, 'Imprimir o guardar en PDF')),
        h('section', { class: 'share-card' }, h('h3', { text: '💾 Copia editable' }), h('p', { class: 'muted', text: 'Para pasársela a otra persona que use Chispa, o como copia de seguridad.' }), h('button', { class: 'btn', onclick: () => exportJSON(c) }, '⬇ Descargar copia editable')),
        h('section', { class: 'share-card' }, h('h3', { text: '▶ Presentar' }), h('p', { class: 'muted', text: 'A pantalla completa, con flechas del teclado y lápiz para dibujar.' }), h('a', { class: 'btn', href: '#/presentar/' + c.id, onclick: closeModal }, 'Presentar ahora')))
    ], { wide: true });
    try {
      const code = await pack(c);
      const link = baseUrl() + '#/v/' + code;
      linkOut.value = link;
      embedOut.value = '<iframe src="' + link + '" width="960" height="580" style="border:0;max-width:100%;aspect-ratio:16/9.6" allowfullscreen title="' + (c.titulo || 'Chispa').replace(/"/g, '') + '"></iframe>';
      if (link.length > 30000) { warn.hidden = false; warn.textContent = '⚠️ Este enlace es muy largo (' + Math.round(link.length / 1000) + ' mil caracteres) porque lleva imágenes dentro. Puede que algunos programas lo corten: para esta creación es mejor el archivo sin internet.'; }
    } catch (e) {
      linkOut.value = 'Tu navegador no permite crear el enlace. Usa el archivo sin internet.';
    }
  }

  /* ---------- diseño de páginas con barra lateral ---------- */
  function shell(active, content) {
    const nav = [['panel', '🏠', 'Inicio'], ['creaciones', '🗂️', 'Mis creaciones'], ['plantillas', '🧩', 'Plantillas'], ['guion', '🎬', 'Desde un guion'], ['banco', '📚', 'Banco de preguntas'], ['resultados', '📊', 'Resultados'], ['marca', '✦', 'Mi marca']];
    return h('div', { class: 'shell' },
      h('aside', { class: 'side' },
        h('a', { href: '#/', class: 'side-brand', 'aria-label': 'Chispa, página de inicio' }, brand(30)),
        h('nav', { 'aria-label': 'Secciones' }, nav.map(([k, ic, lab]) => h('a', { href: '#/' + k, class: 'side-link' + (active === k ? ' on' : ''), 'aria-current': active === k ? 'page' : null }, h('span', { class: 'side-ic', text: ic }), h('span', { text: lab })))),
        h('div', { class: 'side-foot' }, h('p', { text: 'Tus creaciones se guardan en este navegador. Descarga copias para no perderlas.' }))),
      h('main', { class: 'main', id: 'main' }, content));
  }

  /* ---------- vistas ---------- */
  function landing() {
    const demo = PLANTILLAS[0];
    const P = (i) => PLANTILLAS[i % PLANTILLAS.length];
    const ftile = (t) => h('div', { class: 'ftile' }, h('span', { class: 'ftag', text: (USOS[t.uso] ? USOS[t.uso].n : '') + ' · ' + (TIPOS[t.tipo] || '') }), fluidThumb(t.creacion, 0));
    const fl = h('div', { class: 'float l', 'aria-hidden': 'true' }, [P(1), P(8), P(4)].map(ftile));
    const fr = h('div', { class: 'float r', 'aria-hidden': 'true' }, [P(6), P(2), P(10)].map(ftile));
    const fact = (n, suf, txt) => h('div', { class: 'fact rv' }, h('div', { class: 'odo', 'data-n': String(n) }, suf ? h('span', { class: 'suf', text: suf }) : null), h('span', { text: txt }));
    const feat = (e, t, d) => h('div', { class: 'feat spot rv' }, h('div', { class: 'feat-ic', text: e }), h('h3', { text: t }), h('p', { text: d }));
    const chips = [['Repaso de vocabulario', 'te'], ['Onboarding de equipo', 'co'], ['Escape room', 'su'], ['Quiz de cultura', 'te'], ['Infografía de ventas', 'co'], ['Programa del evento', 'su'], ['Línea del tiempo', 'te'], ['Encuesta en directo', 'co'], ['Tarjetas que giran', 'su'], ['Imagen con puntos', 'te'], ['Presentación de producto', 'co'], ['Bingo de bienvenida', 'su']];
    const mrow = (list, rev) => h('div', { class: 'mrow' + (rev ? ' rev' : '') }, list.concat(list).map(([t, c]) => h('span', { class: 'mc ' + c, text: t })));
    const prog = h('div', { class: 'l-prog', 'aria-hidden': 'true' });
    const root = h('div', { class: 'landing' }, prog,
      h('header', { class: 'l-top' }, h('div', { class: 'l-wrap l-bar' },
        h('a', { href: '#/', class: 'brand', 'aria-label': 'Chispa' }, logo(34), h('span', { class: 'brand-name', text: 'Chispa' })),
        h('nav', { class: 'l-pill', 'aria-label': 'Secciones' },
          h('a', { href: '#/plantillas', text: 'Plantillas' }),
          h('a', { href: '#/plantillas?uso=clase', text: 'Clase' }),
          h('a', { href: '#/plantillas?uso=empresa', text: 'Empresa' }),
          h('a', { href: '#/plantillas?uso=eventos', text: 'Eventos' }),
          h('a', { href: '#/guion', text: 'Desde un guion' }),
          h('a', { href: '#/marca', class: 'new', text: 'Tu marca ✦' })),
        h('div', { class: 'l-acts' }, h('a', { href: '#/panel', class: 'btn ghost sm', text: 'Mi panel' }), h('a', { href: '#/empezar', class: 'btn primary sm', text: 'Crear gratis' })))),
      h('section', { class: 'hero' },
        fl, fr,
        h('div', { class: 'l-wrap' }, h('div', { class: 'hero-c' },
          h('a', { class: 'badge', href: '#/empezar' }, h('i'), 'Nuevo · revisión de accesibilidad incluida'),
          h('h1', {}, h('span', { class: 'l1', text: 'Enciende' }), h('span', { class: 'l2', text: 'tu contenido' })),
          h('p', { class: 'lead', text: 'Presentaciones, juegos, cuestionarios e infografías en las que tu público hace clic, responde y participa. Para clase, para tu empresa o para tu próximo evento.' }),
          h('div', { class: 'hero-cta' }, h('a', { href: '#/empezar', class: 'btn primary lg', text: 'Empieza en 3 pasos →' }), h('a', { href: '#/ver-plantilla/' + demo.id, class: 'btn lg', text: '▶ Ver un ejemplo' })),
          h('div', { class: 'ideas' }, Object.keys(TIPOS).slice(0, 6).map((k) => h('a', { href: '#/plantillas?tipo=' + k, text: TIPOS[k] }))),
          h('p', { class: 'small', text: 'Gratis · Sin registro · Sin anuncios' })))),
      h('div', { class: 'l-wrap' }, h('div', { class: 'facts' },
        fact(PLANTILLAS.length, '', 'plantillas listas para usar'),
        fact(7, '', 'tipos de pregunta con puntos'),
        fact(3, '', 'pasos de la idea a tu creación'),
        fact(0, '€', 'y sin anuncios'))),
      h('div', { class: 'marq', 'aria-hidden': 'true' }, mrow(chips.slice(0, 6).concat(chips.slice(6))), mrow(chips.slice(6).concat(chips.slice(0, 6)), true)),
      h('section', { class: 'sec' }, h('div', { class: 'l-wrap' },
        h('div', { class: 'shead rv' }, h('div', {}, h('p', { class: 'eyebrow', text: 'Para quién' }), h('h2', { text: 'Un sitio para cada idea' })), h('p', { class: 'lead', text: 'Elige dónde lo vas a usar y te enseñamos las plantillas que mejor encajan.' })),
        h('div', { class: 'usos' }, Object.keys(USOS).map((k) => h('a', { href: '#/plantillas?uso=' + k, class: 'uso spot rv uso-' + k }, h('span', { class: 'uso-e', text: USOS[k].e }), h('strong', { text: USOS[k].n }), h('span', { text: USOS[k].d }), h('span', { class: 'go', text: 'Ver plantillas' })))))),
      h('section', { class: 'sec', style: { paddingTop: 0 } }, h('div', { class: 'l-wrap' }, h('div', { class: 'big' },
        h('div', { class: 'center rv' }, h('p', { class: 'eyebrow', text: 'Sin letra pequeña' }), h('h2', { text: 'Todo incluido' }), h('p', { class: 'lead', text: 'Todas las funciones, sin planes de pago y sin letra pequeña.' })),
        h('div', { class: 'feat-grid' },
          feat('📴', 'Funciona sin internet', 'Descarga cualquier creación como un único archivo y ábrela donde quieras, sin conexión.'),
          feat('♿', 'Revisión de accesibilidad', 'Te avisa de imágenes sin descripción, poco contraste o letra pequeña antes de compartir.'),
          feat('🧭', 'Empieza en 3 pasos', 'Elige para qué es, elige una plantilla y cambia los textos. Nada más.'),
          feat('🖨️', 'PDF bien maquetado', 'Una página por diapositiva, sin textos montados ni cortes raros.'),
          feat('✦', 'Tu marca, gratis', 'Tus colores, tu tipografía y tu logo aplicados con un clic.'),
          feat('🎬', 'Del guion a la pantalla', 'Sube tus apuntes (Word o texto) o pega un guion: se convierte en capítulos, escenas, fotos o vídeos libres de derechos y un repaso con huecos.'),
          feat('📚', 'Modo estudio', 'Escucha la lección como un pódcast con voz, practica con tarjetas y verdadero o falso, haz un simulacro con nota y un examen oral en el que respondes hablando.'),
          feat('🎯', '7 tipos de pregunta', 'Opción única y múltiple, verdadero o falso, ordenar, huecos, respuesta corta y encuestas.'))))),
      h('section', { class: 'sec', style: { paddingTop: 0 } }, h('div', { class: 'l-wrap' },
        h('div', { class: 'shead rv' }, h('div', {}, h('p', { class: 'eyebrow', text: 'Cómo funciona' }), h('h2', { text: 'De la idea a la chispa' }))),
        h('div', { class: 'steps-rail' },
          h('div', { class: 'rc rv' }, h('span', { class: 'n', text: '01' }), h('h3', { text: 'Dinos para qué es' }), h('p', { text: 'Clase, empresa o evento. Y qué quieres hacer: presentar, preguntar, jugar…' }),
            h('div', { class: 'viz' }, h('div', { class: 'vchips' }, h('span', { text: 'Clase' }), h('span', { class: 'on', text: 'Empresa' }), h('span', { text: 'Eventos' })), h('div', { class: 'vchips' }, h('span', { class: 'on', text: 'Cuestionario' }), h('span', { text: 'Juego' })))),
          h('div', { class: 'rc rv' }, h('span', { class: 'n', text: '02' }), h('h3', { text: 'Elige una plantilla' }), h('p', { text: 'Diseños ya pensados, con interacciones y preguntas listas.' }),
            h('div', { class: 'viz' }, h('div', { class: 'mini' }, ['#0F5257', '#FF6B4A', '#FFC94A', '#3FB8AF', '#1E2A32', '#FF9B7D'].map((c) => h('i', { style: { background: c } }))))),
          h('div', { class: 'rc rv' }, h('span', { class: 'n', text: '03' }), h('h3', { text: 'Cambia los textos y comparte' }), h('p', { text: 'Doble clic para escribir. Presenta a pantalla completa o compártelo.' }),
            h('div', { class: 'viz' }, h('div', { class: 'mono' }, '¿Cuál es la capital de Francia?', h('span', { class: 'caret' })), h('div', { class: 'bar2' }, h('i'))))))),
      h('section', { class: 'l-wrap' }, h('div', { class: 'cta-band rv' }, h('h2', {}, '¿Lo pruebas? ', h('em', { text: 'Menos de un minuto.' })), h('a', { href: '#/empezar', class: 'btn sun lg', text: 'Crear mi primera Chispa' }))),
      h('div', { class: 'l-wrap' }, h('footer', { class: 'l-foot' }, brand(22), h('span', { text: 'Hecho para enseñar, comunicar y celebrar. Tus datos se quedan en tu navegador.' }))));
    app.append(root);

    // cifras que ruedan
    root.querySelectorAll('.odo').forEach((o) => {
      const suf = o.querySelector('.suf');
      String(o.dataset.n).split('').forEach((d) => {
        const st = h('span', { class: 'stack' }, Array.from({ length: 10 }, (_, i) => h('i', { text: String(i) })));
        st.dataset.d = d;
        o.insertBefore(h('span', { class: 'col' }, st), suf);
      });
    });
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (el) => {
      el.classList.add('in');
      el.querySelectorAll('.stack').forEach((s) => { s.style.transform = 'translateY(-' + s.dataset.d + 'em)'; });
    };
    let io = null;
    if ('IntersectionObserver' in window && !reduce) {
      io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { threshold: 0.15 });
      root.querySelectorAll('.rv').forEach((el) => io.observe(el));
    } else root.querySelectorAll('.rv').forEach(show);

    // paneles que siguen al ratón, luz al pasar y barra de avance
    const onMove = (e) => {
      const tx = (e.clientX / innerWidth - 0.5) * 2, ty = (e.clientY / innerHeight - 0.5) * 2;
      [fl, fr].forEach((f) => { f.style.setProperty('--tx', tx.toFixed(3)); f.style.setProperty('--ty', ty.toFixed(3)); });
      const s = e.target.closest && e.target.closest('.spot');
      if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--mx', (e.clientX - r.left) + 'px'); s.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
    };
    const onScroll = () => { const m = document.documentElement.scrollHeight - innerHeight; prog.style.transform = 'scaleX(' + (m > 0 ? scrollY / m : 0) + ')'; };
    if (!reduce) window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    current.destroy = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', onScroll); if (io) io.disconnect(); };
  }

  /* ---------- del guion a la creación ---------- */
  function desdeGuion() {
    const ta = h('textarea', { class: 'inp guion-ta', rows: 14, placeholder: '# Título de tu guion\n\n## Primer capítulo\nEscribe o pega aquí tus párrafos. Cada párrafo se convierte en una o varias diapositivas.', 'aria-label': 'Guion' });
    const tit = h('input', { class: 'inp', type: 'text', placeholder: 'Título (opcional: se toma de la línea «# …»)', 'aria-label': 'Título' });
    const modo = h('select', { class: 'inp', 'aria-label': 'Cómo partir el guion' },
      h('option', { value: 'frases', text: 'Dos frases por diapositiva' }), h('option', { value: 'frase', text: 'Una frase por diapositiva' }), h('option', { value: 'parrafo', text: 'Un párrafo por diapositiva' }));
    const rep = h('input', { type: 'checkbox', checked: true });
    const info = h('p', { class: 'small guion-info', role: 'status', 'aria-live': 'polite' });
    const conMed = h('input', { type: 'checkbox' });
    const tipoMed = h('select', { class: 'inp', 'aria-label': 'Fotos o vídeos' }, h('option', { value: 'video', text: '🎬 Vídeos' }), h('option', { value: 'foto', text: '🖼️ Fotos' }));
    const tema = h('input', { class: 'inp', type: 'text', placeholder: 'Tema para buscar (opcional; en inglés va mejor): clouds, office…', 'aria-label': 'Tema para las búsquedas' });
    const kpx = h('input', { class: 'inp', type: 'password', placeholder: 'Clave de Pexels', 'aria-label': 'Clave de Pexels', autocomplete: 'off' });
    const kxb = h('input', { class: 'inp', type: 'password', placeholder: 'Clave de Pixabay', 'aria-label': 'Clave de Pixabay', autocomplete: 'off' });
    const bancoMed = h('select', { class: 'inp', 'aria-label': 'Banco de medios' }, h('option', { value: 'todos', text: 'Todos los bancos' }), h('option', { value: 'nasa', text: 'NASA (sin clave)' }), h('option', { value: 'wikimedia', text: 'Wikimedia (sin clave)' }), h('option', { value: 'openverse', text: 'Openverse (sin clave, solo fotos)' }), h('option', { value: 'pexels', text: 'Pexels (con clave)' }), h('option', { value: 'pixabay', text: 'Pixabay (con clave)' }));
    const medBox = h('div', { class: 'guion-med', hidden: true }, tipoMed, bancoMed, tema,
      h('p', { class: 'small' }, 'NASA, Wikimedia y Openverse no piden clave. Para Pexels y Pixabay (opcional), claves gratis: ', h('a', { href: 'https://www.pexels.com/api/', target: '_blank', rel: 'noopener', text: 'Pexels' }), ' · ', h('a', { href: 'https://pixabay.com/api/docs/', target: '_blank', rel: 'noopener', text: 'Pixabay' }), '. Se guardan solo en tu navegador.'), kpx, kxb);
    conMed.addEventListener('change', () => { medBox.hidden = !conMed.checked; });
    Medios.cargar().then((k) => { kpx.value = k.pexels || ''; kxb.value = k.pixabay || ''; });
    /* subir apuntes: .txt, .md o .docx se convierten en guion en este mismo navegador */
    const archivo = h('input', { type: 'file', accept: Apuntes.ACEPTA, hidden: true, 'aria-label': 'Subir apuntes' });
    const cargar = async (f) => {
      if (!f) return;
      info.textContent = 'Leyendo «' + f.name + '»…';
      try {
        const r = await Apuntes.leer(f);
        const poner = () => {
          ta.value = r.texto; tit.value = '';
          upd();
          const g = Guion.parse(r.texto, modo.value);
          toast('Apuntes cargados ✓ ' + (r.truncado ? 'Se ha usado solo el principio (el archivo es muy largo). ' : '') + (g.preguntas.length ? '' : 'Como no traen preguntas, el repaso con huecos y el modo estudio las crearán solos.'), 5200);
        };
        if (ta.value.trim()) { upd(); confirmar('Vas a sustituir el texto que ya tienes por el de «' + f.name + '».', poner, 'Sí, sustituir'); } else poner();
      } catch (e) { upd(); toast(e.corto || 'No he podido leer ese archivo.', 5200); }
      archivo.value = '';
    };
    archivo.addEventListener('change', () => cargar(archivo.files[0]));
    ['dragover', 'dragenter'].forEach((ev) => ta.addEventListener(ev, (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); ta.classList.add('drop'); } }));
    ['dragleave', 'drop'].forEach((ev) => ta.addEventListener(ev, () => ta.classList.remove('drop')));
    ta.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) { e.preventDefault(); cargar(e.dataTransfer.files[0]); } });
    const subir = h('div', { class: 'guion-subir' },
      h('button', { class: 'btn', type: 'button', onclick: () => archivo.click() }, '📄 Subir apuntes'),
      h('span', { class: 'small', text: 'Word (.docx), texto (.txt) o Markdown (.md). También puedes arrastrar el archivo aquí. No sale de tu navegador. Sube solo apuntes tuyos o que tengas permiso para usar.' }), archivo);
    const upd = () => {
      const g = Guion.parse(ta.value, modo.value);
      const esc = g.caps.reduce((a, c) => a + c.escenas.length, 0);
      const pal = (ta.value.match(/\S+/g) || []).length;
      info.textContent = esc ? esc + ' diapositivas de escena · ' + g.caps.filter((c) => c.nombre).length + ' capítulos · unos ' + Math.max(1, Math.round(pal / 150)) + ' min leído en voz alta' : 'Escribe algo para ver cuántas diapositivas saldrán.';
    };
    [ta, modo].forEach((e) => e.addEventListener('input', upd));
    const go = h('button', { class: 'btn primary lg', onclick: async () => {
      const texto = ta.value;
      if (!Guion.escenasDe(texto, modo.value).length) return toast('Escribe o pega primero tu guion.');
      let medios = null;
      if (conMed.checked) {
        const kk = await Medios.cargar();
        kk.pexels = kpx.value.trim(); kk.pixabay = kxb.value.trim();
        await DB.setSet('medios', { pexels: kk.pexels, pixabay: kk.pixabay });
        if ((bancoMed.value === 'pexels' && !kk.pexels) || (bancoMed.value === 'pixabay' && !kk.pixabay)) return toast('Para ese banco pega su clave gratuita, o elige NASA, Wikimedia u Openverse, que no la piden.', 5200);
        const esc = Guion.escenasDe(texto, modo.value);
        go.disabled = true; medios = [];
        let fallos = 0, blq = false;
        for (let i = 0; i < esc.length; i++) {
          info.textContent = 'Buscando ' + (tipoMed.value === 'video' ? 'vídeos' : 'fotos') + ' para la escena ' + (i + 1) + ' de ' + esc.length + '…';
          const q = Guion.consulta(esc[i], tema.value.trim());
          // si la búsqueda completa no da nada, se prueba palabra a palabra y, al final, solo el tema
          const intentos = Array.from(new Set([q].concat(q.split(/\s+/), tema.value.trim() ? [tema.value.trim()] : []))).filter(Boolean);
          let hallado = null, conectado = false;
          for (const iq of intentos) {
            try { const r = await Medios.buscar(iq, tipoMed.value, bancoMed.value, 6); conectado = true; if (r[0]) { hallado = r[0]; break; } } catch (e) { /* siguiente intento */ }
          }
          medios.push(hallado); if (!hallado) fallos++; if (!conectado) blq = true;
        }
        go.disabled = false;
        if (blq && medios.every((m) => !m)) toast('No he podido conectar con los bancos desde aquí. Crearé la presentación sin medios; añádelos desde el editor.', 5200);
        else if (fallos) toast(fallos + ' escena(s) sin medio: puedes añadirlos a mano en el editor.', 4200);
      }
      const ctx = { texto: texto, titulo: tit.value.trim(), modo: modo.value, repaso: rep.checked, tema: tema.value.trim(), tipo: tipoMed.value, banco: bancoMed.value };
      if (medios) { go.disabled = false; return revisar(ctx, medios); }
      const c = Guion.build(texto, { titulo: ctx.titulo, modo: ctx.modo, repaso: ctx.repaso, medios: null, elemento: Medios.elemento, credito: Medios.credito });
      if (!c) return toast('Escribe o pega primero tu guion.');
      delete c._resumen;
      upd();
      createAndOpen(Promise.resolve(c));
    } }, 'Convertir en Chispa →');
    upd();
    app.append(shell('guion', h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('div', {}, h('p', { class: 'eyebrow', text: 'Guion → lección' }), h('h1', { text: 'Del guion a Chispa' }))),
      h('p', { class: 'lead', text: 'Sube tus apuntes o escribe un guion como el de un vídeo: las líneas con ## son capítulos y cada párrafo, una escena. Para las preguntas, escribe una línea por pregunta: ? Pregunta | opción | *la correcta | opción. Chispa lo convierte en una lección interactiva: explicación con vídeos o fotos y, al final, las preguntas.' }),
      h('div', { class: 'guion-grid' },
        h('div', { class: 'guion-col' }, subir, tit, ta, info),
        h('div', { class: 'guion-col side-opts' },
          h('h2', { text: 'Opciones' }),
          h('label', { class: 'fld' }, h('span', { class: 'fld-l', text: 'Cómo partirlo' }), modo),
          h('label', { class: 'chk' }, rep, 'Añadir un repaso con huecos al final'),
          h('label', { class: 'chk' }, conMed, 'Poner un vídeo o foto (Pexels, Pixabay, NASA, Wikimedia, Openverse) en cada diapositiva'), medBox,
          h('div', { class: 'note', text: 'Tu guion no sale de tu navegador; solo se envían a los bancos de medios las palabras de búsqueda.' }),
          h('button', { class: 'btn', onclick: () => { ta.value = Guion.EJEMPLO; upd(); } }, '✨ Probar con un ejemplo'),
          go)))));
  }


  /* ---------- revisión escena a escena antes de crear la lección ---------- */
  function revisar(ctx, medios) {
    const esc = Guion.escenasDe(ctx.texto, ctx.modo);
    const BANCOS = [['pexels', 'Pexels'], ['pixabay', 'Pixabay'], ['nasa', 'NASA'], ['wikimedia', 'Wikimedia'], ['openverse', 'Openverse']];
    let tipo = ctx.tipo;
    const tipoSel = h('select', { class: 'inp', 'aria-label': 'Buscar fotos o vídeos' }, h('option', { value: 'video', text: '🎬 Vídeos' }), h('option', { value: 'foto', text: '🖼️ Fotos' }));
    tipoSel.value = tipo;
    tipoSel.addEventListener('change', () => { tipo = tipoSel.value; });
    const cards = esc.map((texto, i) => {
      let lista = [], pos = -1;
      const prev = h('div', { class: 'rv-prev' });
      const estado = h('p', { class: 'small rv-msg', role: 'status', 'aria-live': 'polite' });
      const cred = h('input', { class: 'inp', type: 'text', placeholder: 'Crédito del autor (se escribe en la diapositiva)', 'aria-label': 'Crédito de la escena ' + (i + 1) });
      const tira = h('div', { class: 'med-grid rv-tira', role: 'list', hidden: true });
      const q = h('input', { class: 'inp', type: 'search', value: Guion.consulta(texto, ctx.tema), 'aria-label': 'Búsqueda de la escena ' + (i + 1) });
      const pinta = () => {
        const m = medios[i];
        prev.innerHTML = '';
        if (m) {
          prev.append(h('img', { src: m.thumb || m.src, alt: '' }));
          if (m.tipo === 'video') prev.append(h('span', { class: 'rv-play', text: '▶' }));
        } else prev.append(h('span', { class: 'rv-vacio', text: 'Sin imagen. Busca en un banco o sube la tuya.' }));
        cred.value = m ? (m.cred != null ? m.cred : Medios.credito(m)) : '';
        cred.disabled = !m;
        quitar.disabled = !m;
      };
      cred.addEventListener('input', () => { if (medios[i]) medios[i].cred = cred.value; });
      const poner = (it) => { medios[i] = Object.assign({}, it); pinta(); };
      const buscar = async (banco) => {
        const consulta = q.value.trim();
        if (!consulta) return;
        estado.textContent = 'Buscando…'; tira.hidden = true;
        try {
          const r = await Medios.buscar(consulta, tipo, banco, 8);
          lista = r; pos = -1;
          if (!r.length) { estado.textContent = 'Sin resultados. Prueba otra palabra (mejor en inglés) u otro banco.'; return; }
          estado.textContent = r.length + ' resultados: pulsa uno.';
          tira.innerHTML = ''; tira.hidden = false;
          r.forEach((it, k) => tira.append(h('button', { class: 'med-it', role: 'listitem', title: 'Usar este', onclick: () => { pos = k; poner(it); tira.hidden = true; estado.textContent = ''; } },
            h('img', { src: it.thumb, alt: '', loading: 'lazy' }), h('span', { class: 'med-cr', text: (it.tipo === 'video' ? '🎬 ' : '') + Medios.credito(it) }))));
        } catch (e) {
          estado.textContent = e.message === 'sin-clave' ? 'Ese banco necesita una clave gratuita (se pega en la pantalla anterior). NASA, Wikimedia y Openverse no la piden.' : 'No he podido conectar con el banco (' + e.message + ').';
        }
      };
      const otra = h('button', { class: 'btn sm', onclick: async () => {
        if (!lista.length) await buscar(ctx.banco);
        if (!lista.length) return;
        pos = (pos + 1) % lista.length; poner(lista[pos]); tira.hidden = true;
        estado.textContent = 'Opción ' + (pos + 1) + ' de ' + lista.length + '.';
      } }, 'Otra opción');
      const quitar = h('button', { class: 'btn sm', onclick: () => { medios[i] = null; pinta(); } }, 'Quitar imagen');
      const fi = h('input', { type: 'file', accept: 'image/*', hidden: true });
      fi.addEventListener('change', async () => {
        const f = fi.files[0]; if (!f) return;
        try { const src = await readImage(f); poner({ tipo: 'foto', thumb: src, src: src, autor: '', fuente: 'Propia', alt: 'Imagen propia', cred: '' }); estado.textContent = 'Imagen tuya añadida.'; } catch (e) { estado.textContent = 'No he podido leer esa imagen.'; }
        fi.value = '';
      });
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(ctx.banco); });
      pinta();
      return h('article', { class: 'rv-card' },
        h('div', { class: 'rv-num', text: String(i + 1) }), prev,
        h('p', { class: 'rv-txt', text: texto }),
        h('div', { class: 'rv-row' }, h('span', { class: 'fld-l', text: 'Buscar' }), q,
          BANCOS.map((b) => h('button', { class: 'rv-chip', onclick: () => buscar(b[0]) }, b[1])),
          h('button', { class: 'rv-chip', onclick: () => buscar('todos') }, 'Todos')),
        estado, tira,
        h('label', { class: 'fld' }, h('span', { class: 'fld-l', text: 'Crédito' }), cred),
        h('div', { class: 'rv-row' }, otra, h('button', { class: 'btn sm', onclick: () => fi.click() }, 'Subir foto'), fi, quitar));
    });
    const sin = () => medios.filter((m, i) => i < esc.length && !m).length;
    const crear = h('button', { class: 'btn primary lg', onclick: async () => {
      crear.disabled = true;
      // las fotos de Pixabay se descargan (no se pueden enlazar para siempre)
      let fallos = 0;
      for (let i = 0; i < medios.length; i++) { try { medios[i] = await Medios.preparar(medios[i]); } catch (e) { medios[i] = null; fallos++; } }
      crear.disabled = false;
      if (fallos) toast(fallos + ' foto(s) de Pixabay no se han podido descargar y se han quitado. Puedes elegir otra desde el editor.', 5200);
      const c = Guion.build(ctx.texto, { titulo: ctx.titulo, modo: ctx.modo, repaso: ctx.repaso, medios: medios, elemento: Medios.elemento, credito: (m) => (m.cred != null ? m.cred : Medios.credito(m)) });
      if (!c) return toast('Escribe o pega primero tu guion.');
      delete c._resumen;
      createAndOpen(Promise.resolve(c));
    } }, 'Crear la lección →');
    const volver = h('button', { class: 'btn', onclick: async () => { await route(); const t = document.querySelector('.guion-ta'); if (t) { t.value = ctx.texto; t.dispatchEvent(new Event('input')); } const ti = document.querySelector('.guion-col input[type=text]'); if (ti) ti.value = ctx.titulo; } }, '← Volver al guion');
    app.innerHTML = '';
    app.append(shell('guion', h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('div', {}, h('p', { class: 'eyebrow', text: 'Paso 2 de 2' }), h('h1', { text: 'Revisa las imágenes de cada escena' }))),
      h('p', { class: 'lead', text: 'Chispa ha elegido una imagen para cada escena. Cámbiala si no te convence: busca en otro banco, pulsa «Otra opción» o sube la tuya. Las escenas sin imagen saldrán con fondo de color.' }),
      h('div', { class: 'rv-bar' }, h('span', { class: 'fld-l', text: 'Buscar' }), tipoSel),
      h('div', { class: 'rv-list' }, cards),
      h('div', { class: 'rv-foot' }, volver, crear))));
  }

  async function panelHome() {
    const all = (await DB.all()).sort((a, b) => b.actualizada - a.actualizada);
    const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileIn.addEventListener('change', () => importFile(fileIn.files[0]));
    const big = (e, t, d, href, onclick, cls) => h(href ? 'a' : 'button', { class: 'start ' + (cls || ''), href: href, onclick: onclick }, h('span', { class: 'start-e', text: e }), h('strong', { text: t }), h('span', { text: d }));
    const hour = new Date().getHours();
    app.append(shell('panel', h('div', { class: 'page' },
      h('div', { class: 'hello' }, h('h1', { text: (hour < 14 ? '¡Buenos días!' : hour < 21 ? '¡Buenas tardes!' : '¡Buenas noches!') + ' ¿Qué creamos hoy?' })),
      h('div', { class: 'starts' },
        big('🧭', 'Empieza en 3 pasos', 'Te guiamos de la idea a tu creación', '#/empezar', null, 'main-start'),
        big('🧩', 'Desde una plantilla', PLANTILLAS.length + ' diseños para clase, empresa y eventos', '#/plantillas'),
        big('🎬', 'Desde un guion', 'Pega un guion y se convierte en diapositivas', '#/guion'),
        big('⬆', 'Importar archivo', 'Abre una copia editable de Chispa', null, () => fileIn.click()),
        big('▢', 'Lienzo en blanco', 'Empieza desde cero', null, () => createAndOpen(Promise.resolve(blank())))),
      fileIn,
      h('div', { class: 'sec-head' }, h('h2', { text: 'Recientes' }), all.length ? h('a', { href: '#/creaciones', text: 'Ver todas →' }) : null),
      all.length ? h('div', { class: 'cards' }, all.slice(0, 4).map(creationCard)) : h('div', { class: 'empty' }, h('div', { class: 'empty-e', text: '✨' }), h('p', { text: 'Aún no tienes creaciones. Empieza con el asistente: es lo más rápido.' }), h('a', { class: 'btn primary', href: '#/empezar', text: 'Empieza en 3 pasos' })))));
  }

  async function importFile(f) {
    if (!f) return;
    try {
      const c = JSON.parse(await f.text());
      if (!c || !Array.isArray(c.paginas) || !c.paginas.length) throw new Error('formato');
      c.id = uid(); c.creada = c.actualizada = Date.now(); c.titulo = (c.titulo || 'Importada') + ' (importada)';
      await DB.put(c);
      toast('Creación importada ✓');
      location.hash = '#/editor/' + c.id;
    } catch (e) { toast('Ese archivo no es una copia editable de Chispa'); }
  }

  function creationCard(c) {
    const menu = h('div', { class: 'card-acts' },
      h('a', { class: 'icon-btn', href: '#/ver/' + c.id, title: 'Ver', 'aria-label': 'Ver ' + c.titulo, text: '👁' }),
      h('a', { class: 'icon-btn', href: '#/estudiar/' + c.id, title: 'Modo estudio', 'aria-label': 'Modo estudio de ' + c.titulo, text: '📚' }),
      h('button', { class: 'icon-btn', title: 'Compartir', 'aria-label': 'Compartir ' + c.titulo, text: '↗', onclick: () => share(c) }),
      h('button', { class: 'icon-btn', title: 'Duplicar', 'aria-label': 'Duplicar ' + c.titulo, text: '⧉', onclick: async () => { const d = clone(c); d.id = uid(); d.titulo += ' (copia)'; d.creada = d.actualizada = Date.now(); await DB.put(d); toast('Duplicada ✓'); route(); } }),
      h('button', { class: 'icon-btn', title: 'Mover a carpeta', 'aria-label': 'Mover ' + c.titulo + ' a carpeta', text: '📁', onclick: () => moveDialog(c) }),
      h('button', { class: 'icon-btn danger', title: 'Borrar', 'aria-label': 'Borrar ' + c.titulo, text: '🗑', onclick: () => confirmar('Vas a borrar «' + c.titulo + '». No se puede deshacer.', async () => { await DB.del(c.id); toast('Borrada'); route(); }) }));
    return h('article', { class: 'card' },
      h('a', { href: '#/editor/' + c.id, class: 'card-thumb', 'aria-label': 'Editar ' + c.titulo }, fluidThumb(c, 0)),
      h('div', { class: 'card-b' }, h('a', { href: '#/editor/' + c.id, class: 'card-t', text: c.titulo || 'Sin título' }),
        h('small', { text: (c.carpeta ? '📁 ' + c.carpeta + ' · ' : '') + c.paginas.length + (c.paginas.length === 1 ? ' página' : ' páginas') + ' · ' + ago(c.actualizada) })),
      menu);
  }
  async function moveDialog(c) {
    const folders = await DB.getSet('carpetas', []);
    const sel = h('select', { class: 'inp' }, h('option', { value: '', text: 'Sin carpeta' }), folders.map((f) => h('option', { value: f, text: f, selected: c.carpeta === f })));
    modal('Mover a carpeta', [h('label', { class: 'fld' }, h('span', { class: 'fld-l', text: 'Carpeta' }), sel),
      h('div', { class: 'modal-actions' }, h('button', { class: 'btn ghost', text: '+ Nueva carpeta', onclick: () => pedir('Nueva carpeta', 'Nombre', '', async (n) => { if (!folders.includes(n)) folders.push(n); await DB.setSet('carpetas', folders); c.carpeta = n; await DB.put(c); toast('Movida a ' + n); route(); }) }),
        h('button', { class: 'btn primary', text: 'Mover', onclick: async () => { c.carpeta = sel.value; await DB.put(c); closeModal(); toast('Movida ✓'); route(); } }))]);
  }

  async function creaciones(params) {
    const all = await DB.all();
    const folders = await DB.getSet('carpetas', []);
    let q = '', folder = params.get('carpeta') || '', order = 'recientes';
    const grid = h('div', { class: 'cards' });
    const draw = () => {
      let list = all.filter((c) => (!folder || c.carpeta === folder) && (!q || (c.titulo || '').toLowerCase().includes(q.toLowerCase())));
      list.sort(order === 'nombre' ? (a, b) => (a.titulo || '').localeCompare(b.titulo || '') : (a, b) => b.actualizada - a.actualizada);
      grid.innerHTML = '';
      if (!list.length) grid.append(h('div', { class: 'empty' }, h('p', { text: all.length ? 'Nada por aquí con ese filtro.' : 'Todavía no has creado nada.' })));
      list.forEach((c) => grid.append(creationCard(c)));
    };
    const search = h('input', { class: 'inp search', type: 'search', placeholder: 'Buscar por título…', 'aria-label': 'Buscar creaciones' });
    search.addEventListener('input', () => { q = search.value; draw(); });
    const chips = h('div', { class: 'chips' });
    const drawChips = () => {
      chips.innerHTML = '';
      [''].concat(folders).forEach((f) => chips.append(h('button', { class: 'chip' + (folder === f ? ' on' : ''), onclick: () => { folder = f; drawChips(); draw(); } }, f ? '📁 ' + f : 'Todas')));
      chips.append(h('button', { class: 'chip add', onclick: () => pedir('Nueva carpeta', 'Nombre de la carpeta', '', async (n) => { if (!folders.includes(n)) { folders.push(n); await DB.setSet('carpetas', folders); } folder = n; drawChips(); draw(); }) }, '+ Carpeta'));
      if (folder) chips.append(h('button', { class: 'chip danger', onclick: () => confirmar('¿Borrar la carpeta «' + folder + '»? Las creaciones no se borran: quedan sin carpeta.', async () => { const f = folder; folders.splice(folders.indexOf(f), 1); await DB.setSet('carpetas', folders); for (const c of all.filter((x) => x.carpeta === f)) { c.carpeta = ''; await DB.put(c); } folder = ''; drawChips(); draw(); }, 'Borrar carpeta') }, '🗑 Borrar carpeta'));
    };
    const ord = h('select', { class: 'inp narrow', 'aria-label': 'Ordenar' }, h('option', { value: 'recientes', text: 'Más recientes' }), h('option', { value: 'nombre', text: 'Por nombre' }));
    ord.addEventListener('change', () => { order = ord.value; draw(); });
    drawChips(); draw();
    app.append(shell('creaciones', h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('h1', { text: 'Mis creaciones' }), h('div', { class: 'row' }, search, ord, h('a', { class: 'btn primary', href: '#/empezar', text: '+ Crear' }))),
      chips, grid)));
  }

  function plantillas(params) {
    let uso = params.get('uso') || '', tipo = params.get('tipo') || '', q = '';
    const grid = h('div', { class: 'cards tpl' });
    const draw = () => {
      grid.innerHTML = '';
      const list = PLANTILLAS.filter((t) => (!uso || t.uso === uso) && (!tipo || t.tipo === tipo) && (!q || (t.nombre + ' ' + t.desc).toLowerCase().includes(q.toLowerCase())));
      if (!list.length) grid.append(h('div', { class: 'empty' }, h('p', { text: 'No hay plantillas con ese filtro.' })));
      list.forEach((t) => grid.append(tplCard(t)));
    };
    const search = h('input', { class: 'inp search', type: 'search', placeholder: 'Describe lo que buscas: quiz, agenda, vocabulario…', 'aria-label': 'Buscar plantillas' });
    search.addEventListener('input', () => { q = search.value; draw(); });
    const usoChips = h('div', { class: 'chips' }), tipoChips = h('div', { class: 'chips' });
    const drawChips = () => {
      usoChips.innerHTML = ''; tipoChips.innerHTML = '';
      [['', 'Todas']].concat(Object.keys(USOS).map((k) => [k, USOS[k].e + ' ' + USOS[k].n])).forEach(([k, l]) => usoChips.append(h('button', { class: 'chip big' + (uso === k ? ' on' : ''), onclick: () => { uso = k; drawChips(); draw(); } }, l)));
      [['', 'Todos los tipos']].concat(Object.entries(TIPOS)).forEach(([k, l]) => tipoChips.append(h('button', { class: 'chip' + (tipo === k ? ' on' : ''), onclick: () => { tipo = k; drawChips(); draw(); } }, l)));
    };
    drawChips(); draw();
    app.append(shell('plantillas', h('div', { class: 'page' },
      h('div', { class: 'tpl-hero' }, h('h1', { text: 'Elige cómo empezar' }), search),
      usoChips, tipoChips, grid)));
  }
  function tplCard(t, onPick) {
    return h('article', { class: 'card' },
      h('button', { class: 'card-thumb', 'aria-label': 'Ver plantilla ' + t.nombre, onclick: () => previewTpl(t) }, fluidThumb(t.creacion, 0), h('span', { class: 'tag tag-' + t.uso, text: USOS[t.uso].n })),
      h('div', { class: 'card-b' }, h('strong', { class: 'card-t', text: t.nombre }), h('small', { text: TIPOS[t.tipo] + ' · ' + t.creacion.paginas.length + ' págs.' }), h('p', { class: 'card-d', text: t.desc })),
      h('div', { class: 'card-acts' }, h('button', { class: 'btn sm ghost', onclick: () => previewTpl(t) }, '👁 Ver'), h('button', { class: 'btn sm primary', onclick: () => (onPick ? onPick(t) : createAndOpen(fromTemplate(t))) }, 'Usar')));
  }
  function previewTpl(t) {
    const stage = h('div', { class: 'tpl-preview' });
    const box = modal(t.nombre, [stage, h('div', { class: 'modal-actions' }, h('span', { class: 'muted grow', text: t.desc }), h('button', { class: 'btn primary', onclick: () => { closeModal(); createAndOpen(fromTemplate(t)); } }, 'Usar esta plantilla'))], { wide: true });
    const pl = Chispa.mount(stage, t.creacion, { noSave: true });
    box.parentNode._onclose = () => pl.destroy();
  }

  function wizard() {
    let step = 1, uso = '', tipo = '';
    const body = h('div', { class: 'wiz-body' });
    const bar = h('div', { class: 'wiz-bar' }, h('i'));
    const back = h('button', { class: 'btn ghost sm', onclick: () => { if (step > 1) { step--; draw(); } else location.hash = '#/panel'; } }, '← Atrás');
    const draw = () => {
      body.innerHTML = '';
      bar.firstChild.style.width = (step / 3 * 100) + '%';
      if (step === 1) {
        body.append(h('p', { class: 'wiz-n', text: 'Paso 1 de 3' }), h('h1', { text: '¿Para qué lo vas a usar?' }),
          h('div', { class: 'wiz-grid' }, Object.keys(USOS).map((k) => h('button', { class: 'wiz-card uso-' + k, onclick: () => { uso = k; step = 2; draw(); } }, h('span', { class: 'wiz-e', text: USOS[k].e }), h('strong', { text: USOS[k].n }), h('span', { text: USOS[k].d })))));
      } else if (step === 2) {
        const tipos = [...new Set(PLANTILLAS.filter((t) => t.uso === uso).map((t) => t.tipo))];
        const EM = { presentacion: '🖥️', cuestionario: '❓', juego: '🎮', infografia: '📊', imagen: '🖼️', tarjetas: '🃏', linea: '🕒', encuesta: '🗳️' };
        body.append(h('p', { class: 'wiz-n', text: 'Paso 2 de 3 · ' + USOS[uso].n }), h('h1', { text: '¿Qué quieres crear?' }),
          h('div', { class: 'wiz-grid' }, tipos.map((k) => h('button', { class: 'wiz-card', onclick: () => { tipo = k; step = 3; draw(); } }, h('span', { class: 'wiz-e', text: EM[k] }), h('strong', { text: TIPOS[k] }))),
            h('button', { class: 'wiz-card ghost', onclick: () => createAndOpen(Promise.resolve(blank())) }, h('span', { class: 'wiz-e', text: '▢' }), h('strong', { text: 'Lienzo en blanco' }), h('span', { text: 'Prefiero empezar de cero' }))));
      } else {
        const list = PLANTILLAS.filter((t) => t.uso === uso && t.tipo === tipo);
        body.append(h('p', { class: 'wiz-n', text: 'Paso 3 de 3 · ' + USOS[uso].n + ' · ' + TIPOS[tipo] }), h('h1', { text: 'Elige una plantilla y cambia los textos' }),
          h('div', { class: 'cards tpl' }, list.map((t) => tplCard(t))),
          h('p', { class: 'muted center', text: 'Al abrirla, haz doble clic en cualquier texto para cambiarlo. ¡Así de fácil!' }));
      }
    };
    draw();
    app.append(h('div', { class: 'wiz' }, h('header', { class: 'wiz-top' }, h('a', { href: '#/' }, brand(28)), bar, back), body));
  }

  async function banco() {
    const list = await DB.getSet('banco', []);
    const QN = { unica: 'Opción única', multiple: 'Opción múltiple', vf: 'Verdadero o falso', ordenar: 'Ordenar', huecos: 'Huecos', corta: 'Respuesta corta', encuesta: 'Encuesta' };
    const wrap = h('div', { class: 'bank' });
    const draw = () => {
      wrap.innerHTML = '';
      if (!list.length) return wrap.append(h('div', { class: 'empty' }, h('div', { class: 'empty-e', text: '📚' }), h('p', { text: 'Tu banco está vacío. En el editor, selecciona una pregunta y pulsa «Guardar en el banco de preguntas». Luego podrás reutilizarla en cualquier creación desde el menú Preguntas.' })));
      list.forEach((b, i) => wrap.append(h('div', { class: 'bank-row' }, h('span', { class: 'tag', text: QN[b.q.modo] || '' }), h('strong', { text: b.q.enunciado || '(sin enunciado)' }),
        h('small', { text: b.q.modo === 'vf' ? (b.q.vf ? 'Verdadero' : 'Falso') : b.q.modo === 'huecos' ? b.q.texto : (b.q.opciones || []).map((o) => (o.ok ? '✓ ' : '') + o.t).join(' · ') }),
        h('button', { class: 'icon-btn danger', 'aria-label': 'Borrar pregunta', text: '🗑', onclick: () => confirmar('¿Borrar esta pregunta del banco?', async () => { list.splice(i, 1); await DB.setSet('banco', list); draw(); }) }))));
    };
    draw();
    app.append(shell('banco', h('div', { class: 'page' }, h('div', { class: 'page-head' }, h('h1', { text: 'Banco de preguntas' }), h('span', { class: 'muted', text: list.length + ' guardadas' })), wrap)));
  }

  function resultados() {
    const all = Resultados.all();
    const groups = {};
    all.forEach((r) => { (groups[r.creacionId] = groups[r.creacionId] || { titulo: r.titulo, list: [] }).list.push(r); });
    const content = h('div', { class: 'results' });
    if (!all.length) content.append(h('div', { class: 'empty' }, h('div', { class: 'empty-e', text: '📊' }), h('p', { text: 'Aquí verás las respuestas y puntuaciones de quien juegue a tus creaciones en este dispositivo: por ejemplo, alumnos en el ordenador de clase o asistentes en un puesto de un evento.' })));
    Object.keys(groups).forEach((id) => {
      const g = groups[id];
      const avg = g.list.filter((r) => r.max).reduce((s, r, _, a) => s + r.puntos / r.max / a.length, 0);
      const csv = () => {
        const rows = [['Nombre', 'Fecha', 'Puntos', 'Máximo', 'Porcentaje', 'Respondidas']].concat(g.list.map((r) => [r.alias, new Date(r.fecha).toLocaleString('es-ES'), r.puntos, r.max, r.max ? Math.round(r.puntos / r.max * 100) + '%' : '', r.respondidas + '/' + r.total]));
        download(slug(g.titulo) + '-resultados.csv', '﻿' + rows.map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\n'), 'text/csv');
      };
      content.append(h('section', { class: 'res-card' },
        h('div', { class: 'res-head' }, h('h2', { text: g.titulo }),
          h('div', { class: 'res-stats' }, h('span', {}, h('strong', { text: g.list.length }), ' partidas'), h('span', {}, h('strong', { text: Math.round(avg * 100) + ' %' }), ' acierto medio')),
          h('div', { class: 'row' }, window.CHISPA_DEMO ? '' : h('button', { class: 'btn sm', onclick: csv }, '⬇ Excel (CSV)'), h('button', { class: 'btn sm danger', onclick: () => confirmar('¿Borrar todos los resultados de «' + g.titulo + '»?', () => { Resultados.removeFor(id); route(); }) }, 'Borrar'))),
        h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Nombre', 'Fecha', 'Puntos', 'Acierto', 'Respondidas'].map((t) => h('th', { text: t })))),
          h('tbody', {}, g.list.slice().reverse().map((r) => h('tr', {}, h('td', { text: r.alias }), h('td', { text: new Date(r.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) }), h('td', { text: r.max ? r.puntos + ' / ' + r.max : '—' }),
            h('td', {}, r.max ? h('span', { class: 'meter' }, h('i', { style: { width: Math.round(r.puntos / r.max * 100) + '%' } }), h('b', { text: Math.round(r.puntos / r.max * 100) + ' %' })) : 'Encuesta'), h('td', { text: r.respondidas + ' / ' + r.total }))))),
        surveySummary(g.list)));
    });
    app.append(shell('resultados', h('div', { class: 'page' }, h('div', { class: 'page-head' }, h('h1', { text: 'Resultados' })), content)));
  }
  function surveySummary(list) {
    const counts = {};
    list.forEach((r) => Object.values(r.respuestas || {}).forEach((a) => { const k = a.enunciado; if (!k) return; counts[k] = counts[k] || {}; counts[k][a.respuesta] = (counts[k][a.respuesta] || 0) + 1; }));
    const keys = Object.keys(counts);
    if (!keys.length) return null;
    return h('details', { class: 'res-sum' }, h('summary', { text: 'Ver respuestas por pregunta' }),
      keys.map((k) => { const tot = Object.values(counts[k]).reduce((a, b) => a + b, 0); return h('div', { class: 'res-q' }, h('strong', { text: k }), Object.entries(counts[k]).sort((a, b) => b[1] - a[1]).map(([resp, n]) => h('div', { class: 'res-bar' }, h('span', { class: 'res-l', text: resp || '(vacía)' }), h('span', { class: 'meter' }, h('i', { style: { width: Math.round(n / tot * 100) + '%' } }), h('b', { text: n }))))); }));
  }

  async function marca() {
    const kit = (await DB.getSet('marca', null)) || { colores: ['#0F5257', '#FF6B4A', '#FFC94A', '#1E2A32', '#FFF6EC'], fuente: 'redonda', logo: '' };
    const prev = h('div', { class: 'kit-prev' });
    const drawPrev = () => {
      prev.innerHTML = '';
      prev.style.background = kit.colores[4] || '#fff';
      if (kit.logo) prev.append(h('img', { src: kit.logo, alt: 'Tu logo', class: 'kit-prev-logo' }));
      prev.append(
        h('h3', { style: { color: kit.colores[0], fontFamily: Chispa.FONTS[kit.fuente] }, text: 'Así se verá tu título' }),
        h('p', { style: { color: kit.colores[3], fontFamily: Chispa.FONTS[kit.fuente] }, text: 'Y así un párrafo con tu tipografía.' }),
        h('span', { class: 'kit-prev-btn', style: { background: kit.colores[1], fontFamily: Chispa.FONTS[kit.fuente] }, text: 'Botón' }),
        h('span', { class: 'kit-prev-tag', style: { background: kit.colores[2], color: kit.colores[3] }, text: 'Destacado' }));
    };
    const names = ['Principal', 'Acción', 'Acento', 'Texto', 'Fondo'];
    const cols = h('div', { class: 'kit-cols' }, kit.colores.map((c, i) => { const inp = h('input', { type: 'color', value: c, class: 'col big', 'aria-label': 'Color ' + names[i] }); inp.addEventListener('input', () => { kit.colores[i] = inp.value; drawPrev(); }); return h('label', { class: 'kit-col' }, inp, h('span', { text: names[i] })); }));
    const font = h('div', { class: 'kit-fonts' }, Object.keys(FONT_NAMES).map((k) => h('button', { class: 'kit-font-btn' + (kit.fuente === k ? ' on' : ''), style: { fontFamily: Chispa.FONTS[k] }, onclick: (e) => { kit.fuente = k; font.querySelectorAll('button').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); drawPrev(); } }, 'Aa ' + FONT_NAMES[k])));
    const fi = h('input', { type: 'file', accept: 'image/*', hidden: true });
    fi.addEventListener('change', async () => { if (fi.files[0]) { kit.logo = await readImage(fi.files[0], 600); drawPrev(); } });
    drawPrev();
    app.append(shell('marca', h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('h1', { text: 'Mi marca' }), h('span', { class: 'badge-free', text: 'Gratis' })),
      h('p', { class: 'muted', text: 'Define tus colores, tu tipografía y tu logo. Luego, en el editor, menú «Mi marca» → «Aplicar mi marca» y listo.' }),
      h('div', { class: 'kit' },
        h('div', { class: 'kit-form' },
          h('h3', { text: 'Colores' }), cols,
          h('h3', { text: 'Tipografía' }), font,
          h('h3', { text: 'Logo' }), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => fi.click() }, kit.logo ? 'Cambiar logo' : '⬆ Subir logo'), kit.logo ? h('button', { class: 'btn ghost', onclick: () => { kit.logo = ''; drawPrev(); } }, 'Quitar') : null), fi,
          h('div', { class: 'row top-gap' }, h('button', { class: 'btn primary lg', onclick: async () => { await DB.setSet('marca', kit); toast('Kit de marca guardado ✦'); } }, 'Guardar mi marca'))),
        h('div', {}, h('h3', { text: 'Vista previa' }), prev)))));
  }

  function viewer(c, opts) {
    const stage = h('div', { class: 'viewer-stage' });
    const top = opts.bare ? null : h('header', { class: 'viewer-top' }, h('a', { href: opts.back || '#/panel', class: 'btn ghost sm dark', text: '← Volver' }), h('strong', { text: c.titulo }), h('div', { class: 'grow' }), opts.edit ? h('a', { href: '#/estudiar/' + c.id + '?desde=ver', class: 'btn sm', text: '📚 Modo estudio' }) : null, opts.edit ? h('a', { href: '#/editor/' + c.id, class: 'btn sm sun', text: '✏️ Editar' }) : null);
    app.append(h('div', { class: 'viewer' + (opts.bare ? ' bare' : '') }, top, stage));
    const pl = Chispa.mount(stage, c, Object.assign({ askAlias: true }, opts.player || {}));
    current.destroy = () => pl.destroy();
  }

  async function printView(id) {
    const c = await DB.get(id);
    if (!c) { location.hash = '#/panel'; return; }
    const [W, H] = Chispa.sizeOf(c);
    const landscape = W >= H;
    const width = landscape ? 1000 : 560;
    const style = h('style', { text: '@page{size:A4 ' + (landscape ? 'landscape' : 'portrait') + ';margin:10mm}' });
    const pages = h('div', { class: 'print-pages' }, c.paginas.map((p, i) => h('div', { class: 'print-page' }, Chispa.thumb(c, i, width), h('div', { class: 'print-n', text: c.titulo + ' · ' + (i + 1) + ' / ' + c.paginas.length }))));
    app.append(style, h('div', { class: 'print-bar no-print' }, h('a', { class: 'btn ghost sm', href: '#/editor/' + id, text: '← Volver al editor' }), h('span', { text: 'Vista de impresión: ' + c.paginas.length + ' páginas. En el cuadro de imprimir elige «Guardar como PDF».' }), h('button', { class: 'btn primary', onclick: () => window.print() }, '🖨️ Imprimir / PDF')), pages);
    setTimeout(() => window.print(), 600);
  }

  /* ---------- rutas ---------- */
  async function route() {
    if (current.destroy) { try { current.destroy(); } catch (e) { /* nada */ } current.destroy = null; }
    Editor.close();
    closeModal();
    app.innerHTML = '';
    document.body.className = '';
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    const params = new URLSearchParams(qs || '');
    const parts = path.split('/').filter(Boolean);
    const titles = { panel: 'Inicio', creaciones: 'Mis creaciones', plantillas: 'Plantillas', banco: 'Banco de preguntas', resultados: 'Resultados', marca: 'Mi marca', empezar: 'Empieza en 3 pasos', guion: 'Del guion a Chispa' };
    document.title = (titles[parts[0]] ? titles[parts[0]] + ' · ' : '') + 'Chispa';
    window.scrollTo(0, 0);
    try {
      switch (parts[0]) {
        case undefined: landing(); break;
        case 'panel': await panelHome(); break;
        case 'creaciones': await creaciones(params); break;
        case 'plantillas': plantillas(params); break;
        case 'empezar': wizard(); break;
        case 'guion': desdeGuion(); break;
        case 'banco': await banco(); break;
        case 'resultados': resultados(); break;
        case 'marca': await marca(); break;
        case 'editor': document.body.className = 'is-editor'; await Editor.open(app, parts[1]); break;
        case 'ver': case 'presentar': {
          const c = await DB.get(parts[1]);
          if (!c) { toast('No encontré esa creación'); location.hash = '#/panel'; return; }
          document.title = c.titulo + ' · Chispa';
          document.body.className = 'is-viewer';
          viewer(c, { back: '#/editor/' + c.id, edit: true, bare: parts[0] === 'presentar', player: { start: +params.get('p') || 0, present: parts[0] === 'presentar' } });
          if (parts[0] === 'presentar') { app.append(h('a', { class: 'present-exit', href: '#/editor/' + c.id, text: '✕ Salir' })); }
          break;
        }
        case 'ver-plantilla': {
          const t = PLANTILLAS.find((x) => x.id === parts[1]);
          if (!t) { location.hash = '#/plantillas'; return; }
          document.body.className = 'is-viewer';
          viewer(Object.assign({ id: 'demo-' + t.id, titulo: t.nombre }, t.creacion), { back: '#/plantillas', player: { noSave: true } });
          app.querySelector('.viewer-top').append(h('button', { class: 'btn sm sun', onclick: () => createAndOpen(fromTemplate(t)) }, 'Usar esta plantilla'));
          break;
        }
        case 'v': {
          document.body.className = 'is-viewer';
          let c;
          try { c = await unpack(parts.slice(1).join('/')); } catch (e) { c = null; }
          if (!c || !Array.isArray(c.paginas)) { app.append(h('div', { class: 'empty full' }, h('div', { class: 'empty-e', text: '🔗' }), h('h1', { text: 'Este enlace no funciona' }), h('p', { text: 'Puede que se haya copiado incompleto. Pide a quien te lo envió que lo comparta de nuevo.' }), h('a', { class: 'btn primary', href: '#/', text: 'Conocer Chispa' }))); break; }
          document.title = (c.titulo || 'Creación') + ' · Chispa';
          viewer(c, { bare: true, player: { brandLink: baseUrl() + '#/' } });
          app.append(h('a', { class: 'study-fab', href: '#/e/' + parts.slice(1).join('/'), text: '📚 Modo estudio' }));
          break;
        }
        case 'estudiar': {
          const c = await DB.get(parts[1]);
          if (!c) { toast('No encontré esa creación'); location.hash = '#/panel'; return; }
          document.title = 'Estudiar · ' + c.titulo + ' · Chispa';
          document.body.className = 'is-study';
          const est = Estudio.abrir(app, c, { back: params.get('desde') === 'ver' ? '#/ver/' + c.id : '#/panel' });
          current.destroy = est.destroy;
          break;
        }
        case 'e': {
          document.body.className = 'is-study';
          let c;
          const code = parts.slice(1).join('/');
          try { c = await unpack(code); } catch (e) { c = null; }
          if (!c || !Array.isArray(c.paginas)) { app.append(h('div', { class: 'empty full' }, h('div', { class: 'empty-e', text: '🔗' }), h('h1', { text: 'Este enlace no funciona' }), h('p', { text: 'Puede que se haya copiado incompleto. Pide a quien te lo envió que lo comparta de nuevo.' }))); break; }
          document.title = 'Estudiar · ' + (c.titulo || 'Lección') + ' · Chispa';
          const est = Estudio.abrir(app, c, { back: '#/v/' + code });
          current.destroy = est.destroy;
          break;
        }
        case 'imprimir': document.body.className = 'is-print'; await printView(parts[1]); break;
        default: landing();
      }
    } catch (e) {
      console.error(e);
      app.append(h('div', { class: 'empty full' }, h('h1', { text: 'Algo no ha ido bien' }), h('p', { text: 'Recarga la página. Si sigue pasando, prueba con otro navegador actualizado.' }), h('a', { class: 'btn primary', href: '#/panel', text: 'Ir a mi panel' })));
    }
    const main = document.getElementById('main');
    if (main && !location.hash.startsWith('#/editor')) main.setAttribute('tabindex', '-1');
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', () => Editor.close());

  return { route, toast, modal, closeModal, confirm: confirmar, logo, readImage, share, FONT_NAMES };
})();
App.route();
