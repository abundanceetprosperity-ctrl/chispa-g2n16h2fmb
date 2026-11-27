/* Chispa · banco de fotos y vídeos (Pexels y Pixabay).
   Cada persona pega sus claves gratuitas; se guardan solo en su navegador y nunca viajan en las copias. */
const Medios = (() => {
  const h = Chispa.h;
  let keys = { pexels: '', pixabay: '' };
  let cargadas = false;

  async function cargar() {
    if (cargadas) return keys;
    try { keys = Object.assign(keys, await DB.getSet('medios', {})); } catch (e) { /* nada */ }
    cargadas = true;
    return keys;
  }
  async function guardar() { try { await DB.setSet('medios', { pexels: keys.pexels, pixabay: keys.pixabay }); } catch (e) { /* nada */ } }
  const hayClave = () => !!(keys.pexels || keys.pixabay);

  async function getJson(url, headers) {
    const r = await fetch(url, headers ? { headers: headers } : undefined);
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'clave' : 'http ' + r.status);
    return r.json();
  }

  async function pexels(q, tipo, n) {
    const H = { Authorization: keys.pexels };
    if (tipo === 'video') {
      const d = await getJson('https://api.pexels.com/videos/search?per_page=' + n + '&orientation=landscape&query=' + encodeURIComponent(q), H);
      return (d.videos || []).map((v) => {
        const fs = (v.video_files || []).filter((f) => f.file_type === 'video/mp4' && f.width && f.width <= 1920).sort((a, b) => Math.abs(a.width - 1280) - Math.abs(b.width - 1280));
        return fs[0] ? { tipo: 'video', thumb: v.image, src: fs[0].link, poster: v.image, autor: (v.user && v.user.name) || 'Pexels', enlace: v.url, fuente: 'Pexels' } : null;
      }).filter(Boolean);
    }
    const d = await getJson('https://api.pexels.com/v1/search?per_page=' + n + '&orientation=landscape&locale=es-ES&query=' + encodeURIComponent(q), H);
    return (d.photos || []).map((p) => ({ tipo: 'foto', thumb: p.src.medium, src: p.src.large2x || p.src.large, autor: p.photographer, enlace: p.url, fuente: 'Pexels', alt: p.alt || '' }));
  }

  async function pixabay(q, tipo, n) {
    if (tipo === 'video') {
      const d = await getJson('https://pixabay.com/api/videos/?key=' + encodeURIComponent(keys.pixabay) + '&per_page=' + Math.max(3, n) + '&lang=es&q=' + encodeURIComponent(q));
      return (d.hits || []).map((v) => {
        const f = (v.videos && (v.videos.medium || v.videos.small || v.videos.large)) || null;
        const th = v.picture_id ? 'https://i.vimeocdn.com/video/' + v.picture_id + '_640x360.jpg' : '';
        return f && f.url ? { tipo: 'video', thumb: th, src: f.url, poster: th, autor: v.user, enlace: v.pageURL, fuente: 'Pixabay' } : null;
      }).filter(Boolean);
    }
    const d = await getJson('https://pixabay.com/api/?key=' + encodeURIComponent(keys.pixabay) + '&image_type=photo&orientation=horizontal&safesearch=true&per_page=' + Math.max(3, n) + '&lang=es&q=' + encodeURIComponent(q));
    return (d.hits || []).map((p) => ({ tipo: 'foto', thumb: p.webformatURL, src: p.largeImageURL || p.webformatURL, autor: p.user, enlace: p.pageURL, fuente: 'Pixabay', alt: p.tags || '' }));
  }

  /* Busca en los bancos con clave. fuente: 'ambos' | 'pexels' | 'pixabay'. */
  async function buscar(q, tipo, fuente, n) {
    await cargar();
    n = n || 12;
    const jobs = [];
    if (keys.pexels && fuente !== 'pixabay') jobs.push(pexels(q, tipo, n).catch((e) => { throw Object.assign(new Error('Pexels: ' + e.message), { prov: 'Pexels' }); }));
    if (keys.pixabay && fuente !== 'pexels') jobs.push(pixabay(q, tipo, n).catch((e) => { throw Object.assign(new Error('Pixabay: ' + e.message), { prov: 'Pixabay' }); }));
    if (!jobs.length) throw new Error('sin-clave');
    const res = await Promise.allSettled(jobs);
    const ok = res.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value);
    if (!ok.length && res.every((r) => r.status === 'rejected')) throw res[0].reason;
    // alternar resultados de los dos bancos
    return ok;
  }

  /* Convierte un resultado en un elemento de Chispa (a pantalla completa o en caja). */
  function elemento(it, o) {
    o = o || {};
    const w = o.w || 560, hh = o.h || 315;
    const base = { w: w, h: hh, x: o.x, y: o.y, alt: (it.alt ? it.alt + '. ' : '') + (it.tipo === 'video' ? 'Vídeo' : 'Foto') + ' de ' + it.autor + ' en ' + it.fuente, style: { radius: o.radius == null ? 12 : o.radius } };
    if (o.z != null) base.z = o.z;
    if (it.tipo === 'video') return Object.assign(base, { type: 'video', mp4: it.src, poster: it.poster || '', src: '' });
    return Object.assign(base, { type: 'image', src: it.src });
  }
  const credito = (it) => it.fuente + ' · ' + it.autor;

  /* Ventana de búsqueda. onPick(item) se llama al elegir un resultado. */
  async function abrir(onPick, opts) {
    opts = opts || {};
    await cargar();
    const tipoSel = h('select', { class: 'inp', 'aria-label': 'Tipo' }, h('option', { value: 'foto', text: '🖼️ Fotos' }), h('option', { value: 'video', text: '🎬 Vídeos' }));
    if (opts.tipo) tipoSel.value = opts.tipo;
    const fuenteSel = h('select', { class: 'inp', 'aria-label': 'Banco' }, h('option', { value: 'ambos', text: 'Pexels y Pixabay' }), h('option', { value: 'pexels', text: 'Solo Pexels' }), h('option', { value: 'pixabay', text: 'Solo Pixabay' }));
    const q = h('input', { class: 'inp', type: 'search', placeholder: 'Qué quieres buscar: nubes, oficina, playa…', 'aria-label': 'Búsqueda', value: opts.q || '' });
    const out = h('div', { class: 'med-grid', role: 'list' });
    const msg = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
    const kp = h('input', { class: 'inp', type: 'password', placeholder: 'Clave de Pexels', value: keys.pexels || '', 'aria-label': 'Clave de Pexels', autocomplete: 'off' });
    const kx = h('input', { class: 'inp', type: 'password', placeholder: 'Clave de Pixabay', value: keys.pixabay || '', 'aria-label': 'Clave de Pixabay', autocomplete: 'off' });
    const saveKeys = () => { keys.pexels = kp.value.trim(); keys.pixabay = kx.value.trim(); guardar(); };
    kp.addEventListener('change', saveKeys); kx.addEventListener('change', saveKeys);
    const claves = h('details', { class: 'med-keys', open: !hayClave() },
      h('summary', { text: '🔑 Claves gratuitas (solo se guardan en tu navegador)' }),
      h('p', { class: 'small' }, 'Cada banco da una clave gratis: ', h('a', { href: 'https://www.pexels.com/api/', target: '_blank', rel: 'noopener', text: 'Pexels' }), ' · ', h('a', { href: 'https://pixabay.com/api/docs/', target: '_blank', rel: 'noopener', text: 'Pixabay' }), '. Con una de las dos basta.'), kp, kx);
    const go = async () => {
      saveKeys();
      if (!q.value.trim()) return;
      out.innerHTML = '';
      if (!hayClave()) { claves.open = true; msg.textContent = 'Pega primero una clave gratuita de Pexels o de Pixabay.'; return; }
      msg.textContent = 'Buscando…';
      try {
        const res = await buscar(q.value.trim(), tipoSel.value, fuenteSel.value, 12);
        msg.textContent = res.length ? res.length + ' resultados. Pulsa uno para usarlo (el crédito se añade solo).' : 'No he encontrado nada. Prueba con otra palabra, mejor en inglés.';
        res.forEach((it) => out.append(h('button', { class: 'med-it', role: 'listitem', title: 'Usar este ' + (it.tipo === 'video' ? 'vídeo' : 'foto'), onclick: () => { App.closeModal(); onPick(it); } },
          h('img', { src: it.thumb, alt: '', loading: 'lazy' }), h('span', { class: 'med-cr', text: (it.tipo === 'video' ? '🎬 ' : '') + credito(it) }))));
      } catch (e) {
        msg.textContent = /clave/.test(e.message) ? 'Esa clave no ha funcionado. Revísala.' : 'No he podido conectar con el banco (' + e.message + '). Dentro de una página de Claude las búsquedas pueden estar bloqueadas; en tu propia web funcionan.';
      }
    };
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    App.modal('Buscar foto o vídeo', h('div', { class: 'med' },
      h('div', { class: 'med-bar' }, q, tipoSel, fuenteSel, h('button', { class: 'btn primary', onclick: go }, 'Buscar')), msg, out, claves), { wide: true });
    setTimeout(() => q.focus(), 50);
  }

  return { abrir: abrir, buscar: buscar, elemento: elemento, credito: credito, cargar: cargar, hayClave: hayClave };
})();
