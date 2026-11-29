/* Horosmar · capa web
   Reemplaza la plataforma de Claude por Firebase: ingreso con usuario y clave,
   permisos (administrador / consulta), base de datos, archivos y descargas.
   La app (index.html) pide sus servicios con window.claude.use(nombre), igual que antes. */
(function () {
  'use strict';

  const CONFIG = {
    apiKey: 'AIzaSyAxLPjM2eFJJs-ssmyuLh-9TyvHDy_QQPg',
    authDomain: 'horosmar-60ba5.firebaseapp.com',
    projectId: 'horosmar-60ba5',
    storageBucket: 'horosmar-60ba5.firebasestorage.app',
    messagingSenderId: '448065464358',
    appId: '1:448065464358:web:5b18c62d54278104df1ee7'
  };
  const DUENO = 'federicocastrovuoto@gmail.com';   // administrador principal: no se le puede sacar el acceso
  const COLECCIONES = ['proveedores', 'comprobantes', 'ordenes', 'transportes', 'ctamovs', 'sueldos', 'fondos', 'partes', 'config'];

  const app = firebase.initializeApp(CONFIG);
  const auth = firebase.auth();
  const fs = firebase.firestore();
  try { fs.settings({ ignoreUndefinedProperties: true }); } catch (_) {}
  try { fs.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (_) {}

  const W = { user: null, perfil: null, rol: null };
  window.HorosmarWeb = W;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $id = id => document.getElementById(id);

  /* ---------- ingreso ---------- */
  let listo, resolverListo;
  listo = new Promise(r => { resolverListo = r; });

  function pantalla(html) {
    let o = $id('hwLogin');
    if (!o) {
      o = document.createElement('div');
      o.id = 'hwLogin';
      document.body.appendChild(o);
    }
    o.innerHTML = `<div class="hw-box"><div class="hw-brand">${logoHtml()}<div><small>Horosmar S.A.</small><b>Gestión</b></div></div>${html}</div>`;
    o.hidden = false;
    return o;
  }
  function logoHtml() {
    const im = document.querySelector('.brand img');
    return im ? `<img src="${esc(im.src)}" alt="">` : '';
  }
  function cerrarPantalla() { const o = $id('hwLogin'); if (o) o.hidden = true; }
  function errorEn(o, m) { const e = o.querySelector('.hw-err'); if (e) { e.textContent = m || ''; e.hidden = !m; } }
  function msgAuth(e) {
    const c = (e && e.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Mail o clave incorrectos.';
    if (/invalid-email/.test(c)) return 'Ese mail no es válido.';
    if (/too-many-requests/.test(c)) return 'Demasiados intentos. Esperá unos minutos y probá de nuevo.';
    if (/email-already-in-use/.test(c)) return 'Ese mail ya tiene cuenta: ingresá con tu clave (o tocá «Olvidé mi clave»).';
    if (/weak-password/.test(c)) return 'La clave tiene que tener al menos 6 caracteres.';
    if (/network/.test(c)) return 'Sin conexión a internet.';
    if (/operation-not-allowed/.test(c)) return 'Falta activar el ingreso con correo y contraseña en Firebase (Authentication).';
    return 'No se pudo ingresar (' + (c || (e && e.message) || 'error') + ').';
  }

  function verLogin(msg) {
    const o = pantalla(`
      <h2>Ingresar</h2>
      <label>Mail<input id="hwMail" type="email" autocomplete="username" autocapitalize="none"></label>
      <label>Clave<input id="hwClave" type="password" autocomplete="current-password"></label>
      <button class="hw-btn pri" id="hwEntrar">Entrar</button>
      <p class="hw-err" hidden></p>
      ${msg ? `<p class="hw-ok">${esc(msg)}</p>` : ''}
      <div class="hw-links"><button class="hw-lnk" id="hwOlvide">Olvidé mi clave</button><button class="hw-lnk" id="hwCrear">Crear mi cuenta (solo Fede)</button></div>`);
    try { const m = localStorage.getItem('hw_mail'); if (m) $id('hwMail').value = m; } catch (_) {}
    const entrar = async () => {
      errorEn(o, '');
      const mail = $id('hwMail').value.trim().toLowerCase(), clave = $id('hwClave').value;
      if (!mail || !clave) return errorEn(o, 'Completá mail y clave.');
      $id('hwEntrar').disabled = true;
      try { try { localStorage.setItem('hw_mail', mail); } catch (_) {} await auth.signInWithEmailAndPassword(mail, clave); }
      catch (e) { errorEn(o, msgAuth(e)); $id('hwEntrar').disabled = false; }
    };
    $id('hwEntrar').onclick = entrar;
    $id('hwClave').onkeydown = e => { if (e.key === 'Enter') entrar(); };
    $id('hwOlvide').onclick = async () => {
      const mail = $id('hwMail').value.trim().toLowerCase();
      if (!mail) return errorEn(o, 'Escribí tu mail arriba y tocá de nuevo «Olvidé mi clave».');
      try { await auth.sendPasswordResetEmail(mail); errorEn(o, ''); verLogin('Te mandamos un mail a ' + mail + ' para elegir una clave nueva. Revisá también el spam.'); }
      catch (e) { errorEn(o, msgAuth(e)); }
    };
    $id('hwCrear').onclick = verCrear;
  }

  function verCrear() {
    const o = pantalla(`
      <h2>Crear tu cuenta</h2>
      <p class="hw-hint">Solo para el administrador (${esc(DUENO)}). Al resto de los usuarios los das de alta vos desde la app.</p>
      <label>Mail<input id="hwMail" type="email" value="${esc(DUENO)}" autocapitalize="none"></label>
      <label>Clave (mínimo 6 caracteres)<input id="hwClave" type="password" autocomplete="new-password"></label>
      <label>Repetí la clave<input id="hwClave2" type="password" autocomplete="new-password"></label>
      <button class="hw-btn pri" id="hwOk">Crear cuenta</button>
      <p class="hw-err" hidden></p>
      <div class="hw-links"><button class="hw-lnk" id="hwVolver">← Volver</button></div>`);
    $id('hwVolver').onclick = () => verLogin();
    $id('hwOk').onclick = async () => {
      errorEn(o, '');
      const mail = $id('hwMail').value.trim().toLowerCase(), c1 = $id('hwClave').value, c2 = $id('hwClave2').value;
      if (mail !== DUENO) return errorEn(o, 'Esta opción es solo para ' + DUENO + '. Pedile a Fede que te dé de alta.');
      if (c1.length < 6) return errorEn(o, 'La clave tiene que tener al menos 6 caracteres.');
      if (c1 !== c2) return errorEn(o, 'Las claves no coinciden.');
      $id('hwOk').disabled = true;
      try {
        const r = await auth.createUserWithEmailAndPassword(mail, c1);
        await r.user.sendEmailVerification();
      } catch (e) { errorEn(o, msgAuth(e)); $id('hwOk').disabled = false; }
    };
  }

  function verVerificar(user) {
    const o = pantalla(`
      <h2>Confirmá tu mail</h2>
      <p class="hw-hint">Te mandamos un mail a <b>${esc(user.email)}</b> con un link para confirmar que la cuenta es tuya. Abrilo (fijate también en spam) y después tocá el botón.</p>
      <button class="hw-btn pri" id="hwYa">Ya lo confirmé</button>
      <p class="hw-err" hidden></p>
      <div class="hw-links"><button class="hw-lnk" id="hwReenv">Reenviar el mail</button><button class="hw-lnk" id="hwSalir">Salir</button></div>`);
    $id('hwYa').onclick = async () => {
      await user.reload();
      if (auth.currentUser && auth.currentUser.emailVerified) { await auth.currentUser.getIdToken(true); location.reload(); }
      else errorEn(o, 'Todavía figura sin confirmar. Abrí el link del mail y volvé a tocar.');
    };
    $id('hwReenv').onclick = async () => { try { await user.sendEmailVerification(); errorEn(o, ''); o.querySelector('.hw-hint').insertAdjacentHTML('beforeend', '<br><b>Listo, reenviado.</b>'); } catch (e) { errorEn(o, msgAuth(e)); } };
    $id('hwSalir').onclick = () => auth.signOut();
  }

  function verSinAcceso(user) {
    const o = pantalla(`
      <h2>Sin acceso</h2>
      <p class="hw-hint">Tu usuario (<b>${esc(user.email)}</b>) todavía no está habilitado. Pedile a Fede que te dé de alta en <b>Usuarios</b>.</p>
      <button class="hw-btn" id="hwSalir">Salir</button>`);
    $id('hwSalir').onclick = () => auth.signOut();
  }

  let arrancado = false;
  auth.onAuthStateChanged(async user => {
    if (!user) { W.user = null; if (arrancado) { location.reload(); return; } verLogin(); return; }
    const mail = (user.email || '').toLowerCase();
    if (mail === DUENO && !user.emailVerified) { verVerificar(user); return; }
    let perfil = null;
    try {
      const s = await fs.collection('usuarios').doc(user.uid).get();
      perfil = s.exists ? s.data() : null;
    } catch (e) { perfil = null; }
    if (mail === DUENO) {
      if (!perfil || perfil.rol !== 'admin') {
        perfil = Object.assign({ nombre: 'Fede Castro' }, perfil || {}, { email: mail, rol: 'admin' });
        try { await fs.collection('usuarios').doc(user.uid).set(Object.assign({ creado: Date.now() }, perfil)); } catch (_) {}
      }
    }
    if (!perfil || !perfil.rol || perfil.activo === false) { verSinAcceso(user); return; }
    W.user = user; W.perfil = perfil; W.rol = perfil.rol;
    arrancado = true;
    cerrarPantalla();
    barraUsuario();
    resolverListo();
  });

  /* ---------- barra de usuario ---------- */
  function barraUsuario() {
    const top = document.querySelector('header.top');
    if (!top || $id('hwUser')) return;
    const d = document.createElement('div');
    d.id = 'hwUser';
    d.innerHTML = `<span class="hw-chip">${esc(W.perfil.nombre || W.user.email)} · ${W.rol === 'admin' ? 'Administrador' : 'Consulta'}</span>
      <button class="btn sm" id="hwDatos" title="Baja todos los datos para pasárselos a Claude y pedirle análisis">⬇ Datos para Claude</button>
      ${W.rol === 'admin' ? '<button class="btn sm" id="hwUsuarios">Usuarios</button>' : ''}
      <button class="btn sm ghost" id="hwSalirTop">Salir</button>`;
    top.appendChild(d);
    if ($id('hwUsuarios')) $id('hwUsuarios').onclick = abrirUsuarios;
    $id('hwDatos').onclick = bajarDatos;
    $id('hwSalirTop').onclick = () => auth.signOut();
  }

  /* ---------- datos para Claude (análisis) ---------- */
  async function bajarDatos() {
    const b = $id('hwDatos'); b.disabled = true; const t0 = b.textContent; b.textContent = 'Preparando…';
    try {
      const out = { formato: 'horosmar-datos-1', generado: new Date().toISOString(), colecciones: {} };
      for (const c of COLECCIONES) {
        const s = await fs.collection(c).get();
        out.colecciones[c] = {};
        s.docs.forEach(d => { out.colecciones[c][d.id] = d.data(); });
      }
      await descargas.save({ filename: 'horosmar_datos_' + new Date().toISOString().slice(0, 10) + '.json', data: new Blob([JSON.stringify(out)], { type: 'application/json' }) });
    } catch (e) { alert('No se pudieron bajar los datos.'); }
    b.disabled = false; b.textContent = t0;
  }

  /* ---------- usuarios (solo administrador) ---------- */
  let appAlta = null;
  function authAlta() {
    if (!appAlta) appAlta = firebase.initializeApp(CONFIG, 'alta');
    return appAlta.auth();
  }
  async function abrirUsuarios() {
    const m = $id('modal'), sh = $id('sheet');
    sh.className = 'sheet wide';
    sh.innerHTML = `<header><h2>Usuarios</h2><button class="btn ghost sm" id="hwUx" aria-label="Cerrar">✕</button></header>
      <div class="body">
        <p class="hint" style="margin:0"><b>Administrador</b>: ve y modifica todo. <b>Consulta</b>: ve todo, no puede cargar ni borrar.</p>
        <div id="hwUList"><div class="empty">Cargando…</div></div>
        <fieldset><legend>Dar de alta</legend>
          <div class="grid g4">
            <label class="f span2"><span>Nombre</span><input id="hwUNom" placeholder="Ej. Juan Pérez"></label>
            <label class="f span2"><span>Mail</span><input id="hwUMail" type="email" autocapitalize="none"></label>
            <label class="f span2"><span>Clave inicial (mín. 6)</span><input id="hwUClave"></label>
            <label class="f span2"><span>Permiso</span><select id="hwURol"><option value="consulta">Consulta (solo ve)</option><option value="admin">Administrador</option></select></label>
          </div>
          <p class="hint" style="margin:8px 0 0">Pasale el mail y la clave a la persona. Puede cambiar la clave desde «Olvidé mi clave».</p>
          <div style="margin-top:10px"><button class="btn pri" id="hwUAlta">Dar de alta</button></div>
        </fieldset>
        <fieldset><legend>Pasar los datos desde Claude</legend>
          <p class="hint" style="margin:0 0 8px">Elegí el archivo <b>horosmar_datos.json</b> que bajaste de la app de Claude. Se cargan o actualizan todos los registros; no se borra nada de lo que ya haya en la web.</p>
          <input type="file" id="hwImp" accept=".json,application/json">
          <p class="hint" style="margin:10px 0 6px">O pegá acá lo que copiaste con «📋 Copiar datos para la web»:</p>
          <textarea id="hwPega" rows="3" placeholder="Pegá acá (Ctrl+V)" style="width:100%;font-family:var(--f-mono);font-size:12px"></textarea>
          <div style="margin-top:8px"><button class="btn pri" id="hwPegaOk">Cargar lo pegado</button></div>
          <p class="hint" id="hwImpMsg" style="margin:8px 0 0"></p>
        </fieldset>
        <p class="err" hidden></p>
      </div>`;
    m.hidden = false; document.body.style.overflow = 'hidden';
    const cerrar = () => { m.hidden = true; sh.innerHTML = ''; document.body.style.overflow = ''; };
    $id('hwUx').onclick = cerrar;
    const err = t => { const e = sh.querySelector('.err'); e.textContent = t || ''; e.hidden = !t; };
    const pintar = async () => {
      const s = await fs.collection('usuarios').get();
      const L = s.docs.map(d => Object.assign({ uid: d.id }, d.data())).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
      $id('hwUList').innerHTML = `<div class="tblwrap"><table><thead><tr><th>Nombre</th><th>Mail</th><th>Permiso</th><th></th></tr></thead><tbody>${L.map(u => {
        const dueno = (u.email || '').toLowerCase() === DUENO, off = u.activo === false;
        return `<tr${off ? ' class="anul"' : ''}><td>${esc(u.nombre || '')}</td><td class="mono">${esc(u.email || '')}</td><td>${dueno ? 'Administrador' : `<select data-rol="${esc(u.uid)}"><option value="consulta" ${u.rol === 'consulta' ? 'selected' : ''}>Consulta</option><option value="admin" ${u.rol === 'admin' ? 'selected' : ''}>Administrador</option></select>`}</td>
          <td>${dueno ? '' : `<button class="btn sm ${off ? '' : 'danger'}" data-act2="${off ? 'on' : 'off'}" data-uid="${esc(u.uid)}">${off ? 'Devolver acceso' : 'Quitar acceso'}</button>`}</td></tr>`;
      }).join('')}</tbody></table></div>`;
      $id('hwUList').querySelectorAll('select[data-rol]').forEach(s => s.onchange = async () => {
        try { await fs.collection('usuarios').doc(s.dataset.rol).update({ rol: s.value }); err(''); } catch (e) { err('No se pudo cambiar el permiso.'); }
      });
      $id('hwUList').querySelectorAll('button[data-act2]').forEach(b => b.onclick = async () => {
        try { await fs.collection('usuarios').doc(b.dataset.uid).update({ activo: b.dataset.act2 === 'on' }); pintar(); } catch (e) { err('No se pudo cambiar el acceso.'); }
      });
    };
    pintar().catch(() => err('No se pudo leer la lista de usuarios.'));
    $id('hwUAlta').onclick = async () => {
      err('');
      const nombre = $id('hwUNom').value.trim(), mail = $id('hwUMail').value.trim().toLowerCase(), clave = $id('hwUClave').value, rol = $id('hwURol').value;
      if (!nombre || !mail) return err('Completá nombre y mail.');
      if (clave.length < 6) return err('La clave inicial tiene que tener al menos 6 caracteres.');
      $id('hwUAlta').disabled = true;
      try {
        const a2 = authAlta();
        const r = await a2.createUserWithEmailAndPassword(mail, clave);
        const uid = r.user.uid;
        await a2.signOut();
        await fs.collection('usuarios').doc(uid).set({ nombre, email: mail, rol, activo: true, creado: Date.now() });
        $id('hwUNom').value = ''; $id('hwUMail').value = ''; $id('hwUClave').value = '';
        pintar();
      } catch (e) { err(msgAuth(e)); }
      $id('hwUAlta').disabled = false;
    };
    const importar = async texto => {
      const msg = $id('hwImpMsg');
      try {
        const data = JSON.parse(texto);
        if (!data || data.formato !== 'horosmar-datos-1' || typeof data.colecciones !== 'object') throw new Error('formato');
        let total = 0, hechos = 0;
        for (const c of Object.keys(data.colecciones)) total += Object.keys(data.colecciones[c] || {}).length;
        msg.textContent = 'Cargando 0 de ' + total + '…';
        for (const c of Object.keys(data.colecciones)) {
          if (COLECCIONES.indexOf(c) < 0) continue;
          const docs = Object.entries(data.colecciones[c] || {});
          for (let i = 0; i < docs.length; i += 400) {
            const b = fs.batch();
            docs.slice(i, i + 400).forEach(([id, d]) => b.set(fs.collection(c).doc(id), d));
            await b.commit();
            hechos += Math.min(400, docs.length - i);
            msg.textContent = 'Cargando ' + hechos + ' de ' + total + '…';
          }
        }
        msg.innerHTML = '<b>Listo: se cargaron ' + hechos + ' registros.</b> Cerrá esta ventana y revisá que esté todo.';
      } catch (er) {
        msg.textContent = er && (er.message === 'formato' || er instanceof SyntaxError) ? 'Eso no son los datos de Horosmar (copialos de nuevo con «Copiar datos para la web»).' : 'No se pudo cargar: ' + ((er && (er.code || er.message)) || 'error');
      }
    };
    $id('hwImp').onchange = async e => { const f = e.target.files && e.target.files[0]; if (!f) return; await importar(await f.text()); e.target.value = ''; };
    $id('hwPegaOk').onclick = async () => { const t = $id('hwPega').value.trim(); if (!t) return; $id('hwPegaOk').disabled = true; await importar(t); $id('hwPega').value = ''; $id('hwPegaOk').disabled = false; };
  }

  /* ---------- archivos (PDF / fotos de facturas) ---------- */
  function servicioArchivos() {
    let st = null;
    try { st = firebase.storage(); } catch (_) { st = null; }
    if (!st) return null;
    return {
      upload: async (file, opts) => {
        const tipo = (opts && opts.type) || file.type || 'application/octet-stream';
        const nombre = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        const ref = st.ref('adjuntos/' + nombre);
        try { await ref.put(file, { contentType: tipo }); }
        catch (e) { const c = (e && e.code) || ''; throw Object.assign(new Error('upload'), { code: /quota|billing|unauthorized|project-not-found|bucket/.test(c) ? 'quota_or_state' : 'upstream_error' }); }
        const url = await ref.getDownloadURL();
        return { id: url, contentType: tipo };
      },
      delete: async id => { if (/^https:\/\//.test(id)) { try { await st.refFromURL(id).delete(); } catch (_) {} } }
    };
  }
  window.hwBlob = id => /^https:\/\//.test(String(id || '')) ? String(id) : '#archivo-en-claude';

  /* ---------- descargas ---------- */
  const descargas = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement('a'); a.href = url; a.download = filename || 'archivo'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  };

  /* ---------- partes de choferes (lee la app del celular) ---------- */
  async function leerPartes() {
    const s = await fs.doc('config/general').get();
    const url = s.exists && s.data().partesUrl;
    if (!url) throw new Error('Falta conectar la app de los choferes (config «partesUrl»).');
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error('La app de los choferes no respondió (' + r.status + ').');
    return { fileContent: await r.text() };
  }
  const drive = {
    search_files: async () => ({ files: [{ id: 'web' }] }),
    read_file_content: async () => leerPartes()
  };
  const mcp = {
    server: async () => drive,
    callTool: async (s, t, i) => ({ payload: await drive[t](i) })
  };

  /* ---------- lo que pide la app ---------- */
  const usuario = { can: async p => p === 'data.write' ? W.rol === 'admin' : true, id: async () => W.user && W.user.uid };
  window.claude = {
    use: async nombre => {
      await listo;
      if (nombre === 'db') return fs;
      if (nombre === 'user') return usuario;
      if (nombre === 'downloads') return descargas;
      if (nombre === 'assets') return W.rol === 'admin' ? servicioArchivos() : null;
      if (nombre === 'mcp') return mcp;
      return null;
    }
  };
})();
