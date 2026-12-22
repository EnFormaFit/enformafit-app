// app-core9 v1793189431
// ── STATE ──
// Flag: true cuando loadClienteData ya cargó el historial completo de BD en ENT_CACHE
// _precargarSemanaCompleta lo respeta y no lanza fetches redundantes
var _historialBDCargado = false;
const APP_VER='v8.7';
const ST={
  u:{nom:'',init:'',plan:'',semana:1,semTotal:12,tipo:'programa',
     altura:175,peso:80,dob:'',objetivo:75,lesiones:'',
     inicioBloque:'2026-06-13'},
  p:{macro:{kcal:2000,p:160,c:200,g:65},superavit:false,def:-500},
  pasos:{obj:10000},
  pesos:[],
  objPeso:0,pesoInicial:0,bajanSem:0,
  racha:0,adh:0,checkIns:null,checkInDone:false,checkIns:null,checkInDone:false,
  menu:{},menuGuardado:{},
  ejStates:{},histEnt:{},
  rev:{done:false,fotos:{},medidas:{},preguntas:{},step:0},
  revHistorial:{},medidasIni:{},
  ci:{done:false,diasEnt:0,diasNut:0,diasPasos:0,como:'',orgullo:'',compromiso:'',sensaciones:'',adh:0,open:false},
  nutTab:'menu',nutDay:0,nutEditing:false,
  pesosOpen:false,medidasOpen:false,fotosOpen:false,
  perfilEditing:false,
  copyTargets:[],copyFrom:-1,
  listaCheck:{},
  pendingNutChanges:null,
  bloquePendiente:null,
  revHistorial:{},
  _editandoRevSem:null,
};

// ── PERSIST ──

function fmtFechaApp(f){
  if(!f)return'—';
  if(f.includes('/'))return f;
  const p=f.split('-');
  return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:f;
}
function save(){
  try{localStorage.setItem('ef8_ver',APP_VER);localStorage.setItem('ef8',JSON.stringify({
  _v:'v2',
  menu:ST.menu,menuGuardado:ST.menuGuardado,pesos:ST.pesos,
  rev:ST.rev,revHistorial:ST.revHistorial,medidasIni:ST.medidasIni,
  ci:ST.ci,ejStates:ST.ejStates,histEnt:ST.histEnt,
  nutTab:ST.nutTab,nutDay:ST.nutDay,pesosOpen:ST.pesosOpen,
  fotosOpen:ST.fotosOpen,listaCheck:ST.listaCheck,
  u_lesiones:ST.u.lesiones,u_dob:ST.u.dob,
  bloqueId:(ST.p&&ST.p.bloqueId)||'',
}))}catch(e){}}

function load(){if(_isPreview)return; // skip localStorage for panel preview sessions
try{
  const ver=localStorage.getItem('ef8_ver');
  if(ver!==APP_VER){localStorage.removeItem('ef8');localStorage.setItem('ef8_ver',APP_VER);return;}
  const d=JSON.parse(localStorage.getItem('ef8')||'{}');
  // v2: menu structure changed — discard old cached menu to force fresh load
  const CACHE_VER='v2';
  if(d._v===CACHE_VER){
    if(d.menu)ST.menu=d.menu;
    if(d.menuGuardado)ST.menuGuardado=d.menuGuardado;
  } else {
    // Clear stale cache — menu will reload from BD
    delete d.menu; delete d.menuGuardado;
  }
  if(d.pesos&&d.pesos.length)ST.pesos=d.pesos;
  if(d.rev)Object.assign(ST.rev,d.rev);
  if(d.revHistorial)ST.revHistorial=d.revHistorial;
  if(d._editandoRevSem!=null)ST._editandoRevSem=d._editandoRevSem;
  if(d.revHistorial)ST.revHistorial=d.revHistorial;
  if(d.medidasIni)ST.medidasIni=d.medidasIni;
  if(d.ci)Object.assign(ST.ci,d.ci);
  if(d.ejStates)ST.ejStates=d.ejStates;
  if(d.histEnt)Object.assign(ST.histEnt,d.histEnt);
  if(d.nutTab)ST.nutTab=d.nutTab;
  if(d.nutDay!==undefined)ST.nutDay=d.nutDay;
  if(d.pesosOpen!==undefined)ST.pesosOpen=d.pesosOpen;
  if(d.fotosOpen!==undefined)ST.fotosOpen=d.fotosOpen;
  if(d.listaCheck)ST.listaCheck=d.listaCheck;
  if(d.u_lesiones!==undefined)ST.u.lesiones=d.u_lesiones;
  if(d.u_dob)ST.u.dob=d.u_dob;
  if(d.bloqueId&&ST.p)ST.p.bloqueId=d.bloqueId;
}catch(e){}
  // Ensure new ST keys exist after loading from localStorage
  if(ST.checkIns===undefined)ST.checkIns=null;
  if(ST.checkInDone===undefined)ST.checkInDone=false;}

// ── NAV ──
let SEC='inicio';
const TITLES={inicio:'Inicio',nutricion:'Nutrición',entreno:'Entreno',progreso:'Progreso',revision:'Revisión',perfil:'Perfil'};
function S(s){
  // Flush any pending saves when leaving entreno
  if(SEC==='entreno' && s!=='entreno') {
    flushPendingSaves();
  }
  SEC=s;
  // When navigating to entreno, restore ejStates from histEnt for current week
  if(s==='entreno' && ST.histEnt && DIAS) {
    restoreEjStatesFromHistEnt(ST.semVer||ST.u.semana||1);
  }
  if((s==='progreso'||s==='revision')&&_tk&&!ST._revAllLoaded){
    ST._revAllLoaded=true;
    api('GET','/api/entreno/revisiones/all').then(function(rows){
      if(rows&&rows.length){
        if(!ST.revHistorial)ST.revHistorial={};
        // Legacy: index by semana for active block (backward compat)
        // Normalizar fotos a rev_N format
        var _FKEYS2=['frente','perfil_d','perfil_i','espalda'];
        function _normFotos(raw){
          var out={}; if(!raw) return out;
          Object.keys(raw).forEach(function(k){
            var url=raw[k]; if(!url) return;
            var m=k.match(/^s\d+_(\d+)$/);
            if(m){out['rev_'+m[1]]=url;return;}
            var idx=_FKEYS2.indexOf(k);
            if(idx>=0){out['rev_'+idx]=url;return;}
            if(/^rev_\d+$/.test(k)){out[k]=url;}
          });
          return out;
        }
        rows.forEach(function(d){
          if(d.bloque_estado==='activo')ST.revHistorial[d.semana]=Object.assign({},d,{fotos:_normFotos(d.fotos)});
        });
        // New: organize by bloque for cross-block comparison
        var bmap={};
        rows.forEach(function(d){
          var bn=d.numero_bloque||1;
          if(!bmap[bn])bmap[bn]={numero_bloque:bn,estado:d.bloque_estado,rows:[]};
          bmap[bn].rows.push(d);
        });
        // Siempre incluir el bloque activo aunque esté vacío,
        // para que cross-block aparezca cuando hay bloques anteriores con datos
        var activoBn=ST.p.numeroBloque||null;
        if(activoBn&&!bmap[activoBn]){
          bmap[activoBn]={numero_bloque:activoBn,estado:'activo',rows:[]};
        }
        ST.revBloques=Object.values(bmap).sort(function(a,b){return a.numero_bloque-b.numero_bloque;});
        render();
      }
    }).catch(function(){ST._revAllLoaded=false;});
  }
  document.getElementById('st').textContent=TITLES[s]||s;
  ['ni','nn','ne','np','nr'].forEach(id=>{const el=document.getElementById(id);if(el)el.classList.remove('on');});
  const nm={inicio:'ni',nutricion:'nn',entreno:'ne',progreso:'np',revision:'nr'};
  if(nm[s])document.getElementById(nm[s])?.classList.add('on');
  render();
}
function render(){
  const ct=document.getElementById('ct');
  if(!ct)return;
  const fns={inicio:renderInicio,nutricion:renderNutricion,entreno:renderEntreno,progreso:renderProgreso,revision:renderRevision,perfil:renderPerfil};
  ct.innerHTML=(fns[SEC]||renderInicio)();
  ct.scrollTop=0;
}

// ── LOGIN ──
// ── API LAYER ──
const API='https://enformafit-backend-production.up.railway.app';
let _tk=localStorage.getItem('ef_tk')||null;
let _isPreview=false;

async function api(method,path,body,timeoutMs){
  const opts={method,headers:{'Content-Type':'application/json'}};
  if(_tk)opts.headers['Authorization']='Bearer '+_tk;
  if(body)opts.body=JSON.stringify(body);
  // Timeout: 120s por defecto para peticiones con body grande (fotos b64), 30s para el resto
  var _ms=timeoutMs||(body&&typeof body==='object'&&body.foto_b64?120000:30000);
  var ctrl=typeof AbortController!=='undefined'?new AbortController():null;
  var _t=ctrl?setTimeout(function(){ctrl.abort();},_ms):null;
  if(ctrl)opts.signal=ctrl.signal;
  let r;
  try{r=await fetch(API+path,opts);}
  catch(fetchErr){
    if(_t)clearTimeout(_t);
    // Sin conexión
    if(!navigator.onLine||fetchErr.message==='Failed to fetch'||fetchErr.message.includes('network')||fetchErr.name==='AbortError'){
      throw new Error('sin_conexion');
    }
    throw fetchErr;
  }
  if(_t)clearTimeout(_t);
  const d=await r.json();
  if(d&&d.offline)throw new Error('sin_conexion');
  if(r.status===401&&path.indexOf('/api/auth/')!==0&&!_isPreview){
    showLogin('Tu sesión ha caducado. Inicia sesión con tu usuario y contraseña.');
  }
  if(!r.ok)throw new Error(d.error||String(r.status));
  return d;
}

async function doLogin(){
  const e=document.getElementById('le').value.trim();
  const p=document.getElementById('lp').value;
  const errEl=document.getElementById('lerr');
  if(!e||!p){errEl.textContent='Rellena email y contraseña';errEl.style.display='block';return;}
  errEl.style.display='none';
  const btn=document.querySelector('.lbtn');
  if(btn)btn.textContent='Entrando...';
  try{
    const data=await api('POST','/api/auth/login',{email:e,password:p});
    _tk=data.token;
    localStorage.setItem('ef_tk',_tk);
    localStorage.setItem('ef_role',data.role||'cliente');
    await loadClienteData();
    showApp();
  }catch(err){
    errEl.textContent=err.message.includes('Credenciales')||err.message==='401'?'Email o contraseña incorrectos':(err.message==='sin_conexion'?'No se puede conectar con el servidor desde esta red. Prueba con WiFi u otra conexión. Si sigue igual, abre enformafit.github.io/enformafit-app/diagnostico.html y envía la captura a tu entrenador.':err.message);
    errEl.style.display='block';
    if(btn)btn.textContent='Entrar →';
  }
}


// ── Construir DIAS desde el plan del entrenador ─────────────────────────────
// DIAS[0..6] donde 0=lunes, 1=martes, ..., 6=domingo
// Usa rutina_semanas[semana] si hay override, si no rutina_base
function buildDIAS(semana) {
  const NOMBRES = ['Lunes','Martes','Miérc.','Jueves','Viernes','Sáb.','Dom.'];
  const DIA_IDX = {'LUNES':0,'MARTES':1,'MIERCOLES':2,'MIÉRCOLES':2,'JUEVES':3,'VIERNES':4,'SABADO':5,'SÁBADO':5,'DOMINGO':6};
  const base = ST.p.rutinaDias || {};
  const semanas = ST.p.rutinaSemanas || {};
  const semDataRaw = semanas[semana] || semanas[String(semana)] || base;

  // Normalize keys: convert string day names to numeric indices
  const semData = {};
  Object.entries(semDataRaw).forEach(function([k, v]) {
    var numKey = parseInt(k);
    if (!isNaN(numKey)) {
      semData[numKey] = v;
    } else {
      var idx = DIA_IDX[k.toUpperCase().replace('É','E').replace('Á','A').replace('Ó','O')];
      if (idx !== undefined) semData[idx] = v;
    }
  });

  var trainCount = 0;
  for (var i = 0; i < 7; i++) {
    var ejes = semData[i] || [];
    var isRest = !ejes || ejes.length === 0;
    if (!isRest) trainCount++;
    DIAS[i] = {
      cod: NOMBRES[i].toUpperCase().replace('É','E').replace('Í','I').replace('Á','A'),
      nom: NOMBRES[i],
      tipo: isRest ? 'Descanso' : 'Entreno',
      rest: isRest,
      ejercicios: isRest ? [] : ejes.map(function(e) {
        if (typeof e === 'string') {
          return { nom: e, sets: 3, reps: '8-10', rir: 2, rest: 120,
            url: (typeof EJ_URLS !== 'undefined' && EJ_URLS[e]) || '', acl: '', bw: false };
        }
        return {
          nom: e.nom || '',
          sets: e.sets || 3,
          reps: String(e.reps || '8-10'),
          rir: e.rir !== undefined ? e.rir : 2,
          rest: e.rest || 120,
          url: e.url || (typeof EJ_URLS !== 'undefined' && EJ_URLS[e.nom]) || '',
          acl: e.acl || '',
          bw: e.bw || false
        };
      })
    };
  }
  // Assign training numbers
  var n = 0;
  for (var j = 0; j < 7; j++) {
    if (!DIAS[j].rest) { n++; DIAS[j].tipo = 'Entreno ' + n; }
  }
}


// ── Sistema de entreno — BD como fuente de verdad ────────────────────────────

// Caché de registros cargados: { "semana_dia": { "ejercicio_serie": {kg,reps,rir,done} } }
var ENT_CACHE = {};

// Cargar registros de BD para semana+día concreto
function cargarRegistrosSemDia(semana, dia, callback) {
  var cacheKey = semana + '_' + dia;
  // Solo usar cache si tiene datos reales (objeto con al menos una key)
  // null = en carga, {} vacío = puede ser que BD no tenga datos aún → siempre recargar si vacío
  var cached = ENT_CACHE[cacheKey];
  if (cached && Object.keys(cached).length > 0) { if(callback)callback(cached); return; }
  api('GET', '/api/entreno/mi-historial?semana=' + semana + '&dia=' + dia)
    .then(function(rows) {
      var data = {};
      (rows || []).forEach(function(r) {
        var k = r.ejercicio + '_' + r.serie;
        data[k] = {
          kg: r.kg !== null && r.kg !== undefined ? String(parseFloat(r.kg)) : '',
          reps: r.reps_reales !== null && r.reps_reales !== undefined ? String(parseInt(r.reps_reales)) : '',
          rir: r.rir_real !== null && r.rir_real !== undefined ? String(parseInt(r.rir_real)) : '',
          done: !!(r.completada)
        };
      });
      // Solo sobreescribir si el cache no tiene ya datos reales (loadClienteData puede haberlos puesto)
      var existing = ENT_CACHE[cacheKey];
      if (!existing || existing === null || Object.keys(existing).length === 0) {
        ENT_CACHE[cacheKey] = data;
      } else {
        // Ya hay datos reales — mergear en vez de sobreescribir para no perder nada
        Object.assign(existing, data);
      }
      if(callback)callback(ENT_CACHE[cacheKey]);
    }).catch(function(e) { console.warn('[cargarRegistros]', e); if(callback)callback({}); });
}

// Cargar registros de semana anterior (para mostrar "Anterior")
function cargarRegistrosAnt(semana, dia, callback) {
  if (semana <= 1) { if(callback)callback({}); return; }
  cargarRegistrosSemDia(semana - 1, dia, callback);
}

// Auto-guardar serie al cambiar un campo (debounced 800ms)

function restoreEjStatesFromHistEnt(semActual) {
  if (!ST.histEnt || !DIAS) return;
  // If we already have ejStates for this semana, don't touch them — user data has priority
  // Always run restore to catch RIR that may be missing even if we have data for this week
  // Individual field checks below prevent overwriting user-entered data
  // Never reset ejStates — just add missing keys from histEnt for this semana
  DIAS.forEach(function(dia, di) {
    if (!dia || !dia.ejercicios) return;
    dia.ejercicios.forEach(function(ej, ei) {
      var nom = ej.nom || ej.nombre;
      if (!nom || !ST.histEnt[nom]) return;
      var semData = ST.histEnt[nom].semanas && ST.histEnt[nom].semanas[String(semActual)];
      if (!semData) return;
      var key = di + '_' + ei;
      var nSets = ej.sets || 3;
      if (!ST.ejStates[key]) {
        ST.ejStates[key] = {series: Array.from({length: nSets}, function() { return {kg:'',repsH:'',done:false,rir:''}; }), rest: ej.rest||90, collapsed:false, _sem: semActual};
      }
      Object.keys(semData).forEach(function(serKey) {
        var match = serKey.match(/dia\d+_s(\d+)/);
        if (!match) return;
        var si = parseInt(match[1]) - 1;
        var d = semData[serKey];
        if (!ST.ejStates[key].series[si]) ST.ejStates[key].series[si] = {kg:'',repsH:'',done:false,rir:''};
        var ex = ST.ejStates[key].series[si];
        // Restore done:true and rir_real from histEnt
        // kg and reps must always be entered manually - but RIR should persist
        if (d.done === true) ex.done = true;
        // Restore RIR only if current value is empty (clave es 'rir', no 'rir_real')
        if (d.rir !== null && d.rir !== undefined && d.rir !== '' && (ex.rir === '' || ex.rir === undefined || ex.rir === null)) {
          ex.rir = String(d.rir);
        }
      });
    });
  });
}


function updateHistEnt(nom, di, si, semana, kg, reps, rir, done) {
  if (!nom) return;
  if (!ST.histEnt[nom]) ST.histEnt[nom] = {semanas:{}};
  var sem = String(semana);
  if (!ST.histEnt[nom].semanas[sem]) ST.histEnt[nom].semanas[sem] = {};
  var serKey = 'dia' + di + '_s' + (si+1);
  ST.histEnt[nom].semanas[sem][serKey] = {
    kg: String(kg||''),
    reps: String(reps||''),
    rir: rir!==null&&rir!==undefined ? String(rir) : '',
    done: !!done
  };
}

function flushPendingSaves() {
  // Flush all pending debounced saves — llamar API directamente sin nuevo debounce
  Object.keys(window).filter(function(k){ return k.startsWith('_serSave_'); }).forEach(function(k) {
    clearTimeout(window[k]);
    delete window[k];
    // Parse key: _serSave_<di>_<ei>_<si>
    var parts = k.replace('_serSave_','').split('_');
    if (parts.length >= 3) {
      var si = parseInt(parts[parts.length-1]);
      var ei = parseInt(parts[parts.length-2]);
      var di = parseInt(parts[parts.length-3]);
      var ej = DIAS[di] && DIAS[di].ejercicios ? DIAS[di].ejercicios[ei] : null;
      if (!ej) return;
      var key = di + '_' + ei;
      var st = ST.ejStates && ST.ejStates[key];
      if (!st || !st.series || !st.series[si]) return;
      var s = st.series[si];
      var semana = ST.semVer || ST.u.semana || 1;
      // Llamada directa a la API sin setTimeout
      api('POST', '/api/entreno/registrar-serie', {
        bloque_id: ST.p.bloqueId || null,
        semana: semana,
        dia: String(di),
        ejercicio: ej.nom,
        serie: si + 1,
        kg: parseFloat(s.kg) > 0 ? parseFloat(s.kg) : null,
        reps_reales: parseInt(s.repsH) > 0 ? parseInt(s.repsH) : null,
        rir_real: (s.rir !== undefined && s.rir !== null && s.rir !== '') ? parseInt(s.rir) : null,
        completada: s.done === true
      }).then(function() {
        var cacheKey = semana + '_' + di;
        if (!ENT_CACHE[cacheKey]) ENT_CACHE[cacheKey] = {};
        ENT_CACHE[cacheKey][ej.nom + '_' + (si + 1)] = { kg: s.kg, reps: s.repsH, rir: s.rir, done: s.done };
      }).catch(function(e) { console.error('[flush] Error guardando:', e.message || e); });
    }
  });
}

function autoGuardarSerie(di, ei, si) {
  var ej = DIAS[di] && DIAS[di].ejercicios ? DIAS[di].ejercicios[ei] : null;
  if (!ej) return;
  var key = di + '_' + ei;
  var st = ST.ejStates && ST.ejStates[key];
  if (!st || !st.series || !st.series[si]) return;
  var s = st.series[si];
  save(); // persist ejStates immediately to localStorage
  var bloque_id = ST.p.bloqueId || null; // backend resolves if null
  var semana = ST.semVer || ST.u.semana || 1;

  // Update histEnt so week changes preserve this data
  updateHistEnt(ej.nom, di, si, semana, s.kg, s.repsH, s.rir, s.done);
  save(); // persist ejStates immediately
  clearTimeout(window['_serSave_' + key + '_' + si]);
  window['_serSave_' + key + '_' + si] = setTimeout(function() {
    // Always save to BD — even when values are 0/null to allow clearing data
    api('POST', '/api/entreno/registrar-serie', {
      bloque_id: bloque_id,
      semana: semana,
      dia: String(di),
      ejercicio: ej.nom,
      serie: si + 1,
      kg: parseFloat(s.kg) > 0 ? parseFloat(s.kg) : null,
      reps_reales: parseInt(s.repsH) > 0 ? parseInt(s.repsH) : null,
      rir_real: (s.rir !== undefined && s.rir !== null && s.rir !== '') ? parseInt(s.rir) : null,
      completada: s.done === true
    }).then(function() {
      // Update cache
      var cacheKey = semana + '_' + di;
      if (!ENT_CACHE[cacheKey]) ENT_CACHE[cacheKey] = {};
      ENT_CACHE[cacheKey][ej.nom + '_' + (si + 1)] = { kg: s.kg, reps: s.repsH, rir: s.rir, done: s.done };
    }).catch(function(e) {
      console.error('[Serie] Error guardando:', e.message || e);
      toast('⚠️ Error guardando serie — reintentando...', 'rj');
      // Retry once after 2s
      setTimeout(function() {
        api('POST', '/api/entreno/registrar-serie', {
          bloque_id: ST.p.bloqueId || null,
          semana: semana,
          dia: String(di),
          ejercicio: ej.nom,
          serie: si + 1,
          kg: parseFloat(s.kg) > 0 ? parseFloat(s.kg) : null,
          reps_reales: parseInt(s.repsH) > 0 ? parseInt(s.repsH) : null,
          rir_real: (s.rir !== undefined && s.rir !== null && s.rir !== '') ? parseInt(s.rir) : null,
          completada: s.done === true
        }).then(function() {
          var cacheKey = semana + '_' + di;
          if (!ENT_CACHE[cacheKey]) ENT_CACHE[cacheKey] = {};
          ENT_CACHE[cacheKey][ej.nom + '_' + (si + 1)] = { kg: s.kg, reps: s.repsH, rir: s.rir, done: s.done };
        }).catch(function(e2) { console.error('[Serie] Retry fallido:', e2.message || e2); });
      }, 2000);
    });
  }, 300);
}

// Guardado inmediato al perder el foco (onblur) — sin setTimeout
function autoGuardarSerieInmediato(di, ei, si) {
  var ej = DIAS[di] && DIAS[di].ejercicios ? DIAS[di].ejercicios[ei] : null;
  if (!ej) return;
  var key = di + '_' + ei;
  var st = ST.ejStates && ST.ejStates[key];
  if (!st || !st.series || !st.series[si]) return;
  var s = st.series[si];
  save();
  updateHistEnt(ej.nom, di, si, ST.semVer || ST.u.semana || 1, s.kg, s.repsH, s.rir, s.done);
  // Cancelar el timeout pendiente de autoGuardarSerie para evitar doble llamada
  clearTimeout(window['_serSave_' + key + '_' + si]);
  var bloque_id = ST.p.bloqueId || null;
  var semana = ST.semVer || ST.u.semana || 1;
  api('POST', '/api/entreno/registrar-serie', {
    bloque_id: bloque_id,
    semana: semana,
    dia: String(di),
    ejercicio: ej.nom,
    serie: si + 1,
    kg: parseFloat(s.kg) > 0 ? parseFloat(s.kg) : null,
    reps_reales: parseInt(s.repsH) > 0 ? parseInt(s.repsH) : null,
    rir_real: (s.rir !== undefined && s.rir !== null && s.rir !== '') ? parseInt(s.rir) : null,
    completada: s.done === true
  }).then(function() {
    var cacheKey = semana + '_' + di;
    if (!ENT_CACHE[cacheKey]) ENT_CACHE[cacheKey] = {};
    ENT_CACHE[cacheKey][ej.nom + '_' + (si + 1)] = { kg: s.kg, reps: s.repsH, rir: s.rir, done: s.done };
  }).catch(function(e) {
    if (e.message === 'sin_conexion') {
      if (typeof queueRequest === 'function') queueRequest('POST', '/api/entreno/registrar-serie', {
        bloque_id: bloque_id, semana: semana, dia: String(di), ejercicio: ej.nom, serie: si + 1,
        kg: parseFloat(s.kg) > 0 ? parseFloat(s.kg) : null,
        reps_reales: parseInt(s.repsH) > 0 ? parseInt(s.repsH) : null,
        rir_real: (s.rir !== undefined && s.rir !== null && s.rir !== '') ? parseInt(s.rir) : null,
        completada: s.done === true
      });
    } else { console.error('[SerieBlur] Error:', e.message || e); }
  });
}

// Función legacy - mantener para compatibilidad
function cargarHistorial() {}


// Get date range for a given semana (e.g. "8 sep - 14 sep")
function getSemanaFechas(semana) {
  if (!ST.p.fechaInicio) return '';
  var inicio = new Date(ST.p.fechaInicio);
  inicio.setHours(0,0,0,0);
  var lunSem = new Date(inicio);
  lunSem.setDate(inicio.getDate() + (semana - 1) * 7);
  var domSem = new Date(lunSem);
  domSem.setDate(lunSem.getDate() + 6);
  var meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  var lunStr = lunSem.getDate() + ' ' + meses[lunSem.getMonth()];
  var domStr = domSem.getDate() + ' ' + meses[domSem.getMonth()];
  return lunStr + ' – ' + domStr;
}


// Get the semana_inicio for the current check-in
// The check-in window opens Sunday ≥19h and covers Mon-Sat of that week.
// semana_inicio stored in BD = lunesRef - 7 (lunes of the PREVIOUS week)
// This is the legacy storage format — all existing BD rows use it.
//
// Display label: semana_inicio + 7 days → shows the monday of the actual week
//
// Examples (storage value / display label):
//   Sun 11/oct → lunesRef=12/oct → semana_inicio=5/oct  (shows "sem 12/10") ✅
//   Mon 12/oct → lunesRef=12/oct → semana_inicio=5/oct  (shows "sem 12/10") ✅
// REGLA semana_inicio (nunca borrar):
//   Dom → próximo lunes (+1). Lun → mismo día (0). Mar-Sáb → lunes de esa semana.
//   Ejemplos: dom 25/lun 26/mar 27/.../sáb 31 oct → semana_inicio = 2026-10-26
//             dom 1/lun 2/.../sáb 7 nov → semana_inicio = 2026-11-02
function getLunesActual() {
  var hoy = new Date();
  var dow = hoy.getUTCDay(); // 0=dom,1=lun,...,6=sab
  var offsetToMonday = dow === 0 ? 1 : 1 - dow;
  var lunes = new Date(hoy);
  lunes.setUTCDate(hoy.getUTCDate() + offsetToMonday);
  return lunes.toISOString().split('T')[0];
}

// Returns the display label for a semana_inicio value (ES ya el lunes real — no añadir días)
function labelFechaCi(semana_inicio) {
  if (!semana_inicio) return '?';
  var d = new Date(semana_inicio);
  return 'sem ' + d.toLocaleDateString('es-ES', {day:'2-digit', month:'2-digit'});
}

async function loadClienteData() {
  // Snapshot menuGuardado, ejStates y ci desde localStorage ANTES de que nada los modifique
  var _menuGuardadoSnapshot = {};
  var _ejStatesSnapshot = {};
  var _ciSnapshot = null;
  var _snapBloqueId = '';
  try {
    var _snap = JSON.parse(localStorage.getItem('ef8')||'{}');
    _snapBloqueId = _snap.bloqueId || '';
    if (_snap.menuGuardado) _menuGuardadoSnapshot = _snap.menuGuardado;
    if (_snap.ejStates) { _menuGuardadoSnapshot._ejStates = _snap.ejStates; _ejStatesSnapshot = _snap.ejStates; }
    // Restaurar ci parcial desde localStorage si existe y la versión del cache es actual
    var _snapVer = localStorage.getItem('ef8_ver');
    if (_snap.ci && _snapVer === APP_VER) {
      _ciSnapshot = _snap.ci;
      // Restaurar inmediatamente — se validará contra la semana más adelante
      Object.assign(ST.ci, _snap.ci);
    }
  } catch(e) {}

  // Lanzar fetch de historial YA — en paralelo con perfil y plan para no esperar la cadena completa
  var _historialPromise = api('GET', '/api/entreno/mi-historial').catch(function(e){ console.warn('[hist prefetch]', e && e.message); return null; });

  // Lanzar comprobación de bloque pendiente en paralelo (activación automática si llegó la fecha)
  var _bloquePendientePromise = api('POST', '/api/clientes/me/activar-bloque-pendiente', {})
    .then(function(r){
      if (r && r.activado) {
        console.log('[BLOQUE] Bloque pendiente activado automáticamente:', r.bloque && r.bloque.numero_bloque);
      }
      return r;
    })
    .catch(function(e){ console.warn('[bloque-pend]', e && e.message); return null; });

  // Lanzar fetch de bloque pendiente (para banner) en paralelo
  var _bloquePendienteInfoPromise = api('GET', '/api/clientes/me/bloque-pendiente')
    .catch(function(e){ return null; });

  try {
    // ── 1. Perfil básico del usuario ────────────────────────────────────────
    const perfil = await api('GET', '/api/clientes/me/perfil');
    if (!perfil || !perfil.nombre) throw new Error('Perfil sin nombre — sesión inválida');
    const nom = perfil.nombre.split(' ')[0];
    const init = nom[0];
    ST.u.nom = nom;
    ST.u.id = perfil.id || '';
    ST.u.entrenadorId = perfil.entrenador_id || '';
    ST.u.email = perfil.email || '';
    ST.u.nombreCompleto = perfil.nombre || '';
    ST.u.telefono = perfil.telefono || '';
    ST.u.init = init.toUpperCase();
    ST.u.tipo = perfil.tipo === '1a1' ? 'uno' : 'programa';
    ST.u.dob = perfil.fecha_nacimiento ? perfil.fecha_nacimiento.split('T')[0] : '';
    ST.u.lesiones = perfil.lesiones || '';
    ST.u.altura = parseFloat(perfil.altura) || 175;
    ST.u.diasSemana = parseInt(perfil.dias_entreno) || 0;
    ST.u.baja = perfil.estado === 'baja';
    // Load pending nutrition changes alert
    if (perfil.notas && perfil.notas.pendingNutChanges && !perfil.notas.pendingNutChanges.leido) {
      ST.pendingNutChanges = perfil.notas.pendingNutChanges;
    } else {
      ST.pendingNutChanges = null;
    }
    ST.pesoInicial = parseFloat(perfil.peso_inicial) || 0;

    // ── 2. Todo el plan en UNA sola llamada ──────────────────────────────────
    const plan = await api('GET', '/api/entreno/mi-plan');

    // Semana y bloque
    // Si el bloque cambió respecto al caché → limpiar revHistorial y ST.rev
    // (evita que datos del bloque anterior aparezcan como revisiones del nuevo)
    const prevBloqueId = ST.p.bloqueId || '';
    ST.p.bloqueId = plan.bloque_id || '';
    ST.p.numeroBloque = plan.numero_bloque || 1;
    if(prevBloqueId && prevBloqueId !== ST.p.bloqueId){
      ST.revHistorial = {};
      ST.rev = {done:false,fotos:{},medidas:{},preguntas:{},step:0};
      ST.medidasIni = {};
      ST._revAllLoaded = false;
    }
    else if(!prevBloqueId && ST.p.numeroBloque > 1){
      // Caché anterior a este arreglo (no guardaba el bloque): limpiar UNA vez lo derivado del servidor
      // (historial de revisiones y medidas), que puede ser del bloque anterior. No toca borradores de revisión.
      try{
        if(localStorage.getItem('ef_blqclean') !== ST.p.bloqueId){
          ST.revHistorial = {}; ST.medidasIni = {}; ST._revAllLoaded = false;
          localStorage.setItem('ef_blqclean', ST.p.bloqueId);
        }
      }catch(e){}
    }
    ST.p.fechaInicio = plan.fecha_inicio || null;
    ST.u.semana = plan.semana_actual !== undefined ? plan.semana_actual : 1;
    // Auto-reset check-in when calendar week changes (every Sunday a new window opens)
    var _lunesCI = getLunesActual();
    if (ST.ci && ST.ci.lunesRef && ST.ci.lunesRef !== _lunesCI) {
      // Nueva semana calendario → limpiar check-in para que puedan rellenar el nuevo
      ST.ci = { done: false, open: false, semana: ST.u.semana, lunesRef: _lunesCI };
      ST.checkInDone = false;
      save();
    } else if (ST.ci && !ST.ci.lunesRef) {
      // Primera vez → guardar referencia sin resetear
      ST.ci.lunesRef = _lunesCI;
      ST.ci.semana = ST.u.semana;
      save();
    }
    ST.u.semTotal = plan.semanas_bloque || 13;
    ST.u.inicioBloque = plan.fecha_inicio ? plan.fecha_inicio.split('T')[0] : '';
    ST.u.diasEnt = plan.dias_entreno || 3;

    // Fase y objetivos
    ST.p.fase = plan.fase || 'deficit';
    ST.p.objSemKg = plan.obj_sem_kg != null ? plan.obj_sem_kg : null;
    ST.objPeso = plan.objetivo_kg ? parseFloat(plan.objetivo_kg) : 0;

    // Macros
    ST.p.macro = {
      kcal: plan.macros.kcal || 0,
      p: plan.macros.p || 0,
      c: plan.macros.c || 0,
      g: plan.macros.g || 0
    };
    ST.p.comidas = plan.comidas || 3;

    // Rutina
    ST.p.rutinaCod = plan.rutina_cod || '';
    ST.p.rutinaDias = (plan.rutina_base && Object.keys(plan.rutina_base).length > 0) ? plan.rutina_base : (plan.rutina_dias || {});
    ST.p.rutinaSemanas = plan.rutina_semanas || {};
    // Build DIAS array from plan data
    buildDIAS(ST.u.semana || 1);

    // Pasos
    ST.u.pasosObj = plan.pasos_obj || 8000;
    ST.pasos.obj = ST.u.pasosObj;
    ST.pasos.obj = ST.u.pasosObj;

    // Clean menuGuardado: remove items that no longer exist in the current plan
    if (plan.alimentos && ST.menuGuardado) {
      var CAT_MAP_CLEAN = {prot:'proteinas_magras',prot_g:'proteinas_grasas',hidrat:'hidratos',fat:'grasas',verd:'verduras',fruta:'frutas'};
      var MEAL_KEYS_CLEAN = ['desayuno','comida','cena','snack','snack_am','snack_pm'];
      MEAL_KEYS_CLEAN.forEach(function(meal) {
        var planMeal = plan.alimentos[meal] || [];
        var planCats = planMeal.map(function(a){return a.cat;});
        var menuMealSaved = ST.menuGuardado[0] && ST.menuGuardado[0][meal];
        if (menuMealSaved) {
          var menuBase = meal==='snack_am'||meal==='snack_pm' ? 'snack' : meal;
          Object.keys(menuMealSaved).forEach(function(menuCat) {
            if (menuCat === 'protType') return;
            // Find which plan cat maps to this menuCat
            var planCat = Object.keys(CAT_MAP_CLEAN).find(function(k){return CAT_MAP_CLEAN[k]===menuCat;}) || menuCat;
            // If this category is no longer in the plan, remove it
            if (planCats.indexOf(planCat) < 0 && planCats.indexOf(menuCat) < 0) {
              delete menuMealSaved[menuCat];
            }
          });
        }
      });
      save();
    }

    // Menú personalizado — aplicar cantidades del plan al MENU global
    if (plan.alimentos && Object.keys(plan.alimentos).length > 0) {
      ST.p.planAlimentos = plan.alimentos;
      ST.p.alimentos = plan.alimentos; // alias for menu validation
      aplicarCantidadesPersonalizadas(plan.alimentos);
    }

    // Medidas y fotos S0 — cargar en revHistorial[0] para que aparezcan en Progreso y Revisión
    ST.medidasS0 = plan.medidas_s0 || {};
    const fotosS0 = plan.fotos_s0 || {};
    if (!ST.revHistorial) ST.revHistorial = {};
    delete ST.revHistorial[0]; // la S0 del bloque actual (propia o heredada de la S11/S12 anterior) llega siempre del servidor
    if (Object.keys(fotosS0).length > 0 || Object.keys(ST.medidasS0).length > 0) {
      ST.revHistorial[0] = { fotos: {}, medidas: {} };
      // fotosS0 format from BD: { frente: url, perfil_d: url, perfil_i: url, espalda: url }
      // App expects: { rev_0: url, rev_1: url, rev_2: url, rev_3: url }
      const POSE_MAP = { frente: 0, perfil_d: 1, perfil_i: 2, espalda: 3 };
      Object.entries(fotosS0).forEach(function([pose, url]) {
        if (!url) return;
        // Handle both formats: 'frente' and 'rev_0'
        if (pose.startsWith('rev_')) {
          ST.revHistorial[0].fotos[pose] = url;
        } else {
          const idx = POSE_MAP[pose];
          if (idx !== undefined) ST.revHistorial[0].fotos['rev_' + idx] = url;
        }
      });
      // Also load medidas S0
      if (Object.keys(ST.medidasS0).length > 0) {
        ST.revHistorial[0].medidas = ST.medidasS0;
      }
    }

    // ── 3. Pesos desde BD ────────────────────────────────────────────────────
    try {
      const pesos = await api('GET', '/api/entreno/pesos');
      ST.pesos = (pesos || []).map(p => ({ f: p.fecha ? p.fecha.split('T')[0] : p.f, v: parseFloat(p.peso || p.v) }));
    } catch(e) { ST.pesos = []; }

    // Cargar historial de entreno desde BD
    cargarHistorial();

    // ── 4. Menú semanal guardado — merge BD into localStorage, don't overwrite
    try {
      const menuBD = await api('GET', '/api/entreno/menu-semanal');
      if (menuBD && menuBD.menu_semanal) {
        Object.entries(menuBD.menu_semanal).forEach(([day, meals]) => {
          var dayInt = parseInt(day);
          // Only restore from BD if localStorage doesn't have this day
          if (!ST.menuGuardado[dayInt] && !ST.menuGuardado[String(dayInt)]) {
            ST.menuGuardado[dayInt] = meals;
          }
        });
      }
    } catch(e) {}
    // Correct menuGuardado quantities AFTER BD load (so BD data is also corrected)
    actualizarCantidadesMenuGuardado();

    // Load all revisiones from BD
    try {
      const revsBD = await api('GET', '/api/entreno/revisiones/all');
      if (revsBD && revsBD.length) {
        if (!ST.revHistorial) ST.revHistorial = {};
        // BD is authoritative — overwrite localStorage with BD data for any semana that exists in BD.
        // We do NOT fall back to localStorage for fotos/medidas/preguntas because that would restore
        // data the user intentionally deleted (e.g. borrar fotos + guardar → BD queda vacío → local tenía fotos → bug).
        revsBD.forEach(function(d) {
          // Normalizar fotos a formato rev_N
          // Fuentes (prioridad: fotos_urls > fotos JSON > claves legacy)
          var rawFotos = d.fotos || {};
          var _FKEYS=['frente','perfil_d','perfil_i','espalda'];
          var bdFotos = {};
          // Fuente 1: fotos_urls (array de Cloudinary — el sistema nuevo)
          if(Array.isArray(d.fotos_urls)){
            d.fotos_urls.forEach(function(url,pi){if(url) bdFotos['rev_'+pi]=url;});
          }
          // Fuente 2: fotos JSON (formato legacy y nuevo panel b{nb}_s{sem}_{pi})
          Object.keys(rawFotos).forEach(function(k){
            var url=rawFotos[k]; if(!url) return;
            // b{nb}_s{sem}_{pi} — nuevo formato del panel
            var mb=k.match(/^b\d+_s\d+_(\d+)$/);
            if(mb){if(!bdFotos['rev_'+mb[1]])bdFotos['rev_'+mb[1]]=url;return;}
            // s{sem}_{pi} → rev_{pi}
            var m=k.match(/^s\d+_(\d+)$/);
            if(m){if(!bdFotos['rev_'+m[1]])bdFotos['rev_'+m[1]]=url;return;}
            // frente/perfil_d/perfil_i/espalda → rev_{pi}
            var idx=_FKEYS.indexOf(k);
            if(idx>=0){if(!bdFotos['rev_'+idx])bdFotos['rev_'+idx]=url;return;}
            // already rev_N → keep
            if(/^rev_\d+$/.test(k)&&!bdFotos[k]){bdFotos[k]=url;}
          });
          var bdMedidas = d.medidas || {};
          if (typeof bdMedidas === 'string') { try { bdMedidas = JSON.parse(bdMedidas); } catch(e) { bdMedidas = {}; } }
          var bdPreguntas = d.preguntas || {};
          if (typeof bdPreguntas === 'string') { try { bdPreguntas = JSON.parse(bdPreguntas); } catch(e) { bdPreguntas = {}; } }
          // Solo indexar por semana las revisiones del bloque ACTIVO.
          // Las de bloques anteriores solo se usan en revBloques (cross-block).
          // Si mezclamos bloques, revisiones de bloques pasados aparecen en las
          // posiciones del bloque nuevo (mismo número de semana = misma clave).
          if (d.bloque_estado === 'activo') {
            ST.revHistorial[d.semana] = {
              semana: d.semana,
              medidas: bdMedidas,
              preguntas: bdPreguntas,
              fotos: bdFotos,
              fecha: d.fecha_subida || d.fecha
            };
          }
        });
        // Construir revBloques aquí también (no solo en setTab('progreso'))
        // para que la comparación cross-block esté disponible sin pasar por Progreso primero
        var bmap2={};
        revsBD.forEach(function(d){
          var bn=d.numero_bloque||1;
          if(!bmap2[bn])bmap2[bn]={numero_bloque:bn,estado:d.bloque_estado,rows:[]};
          bmap2[bn].rows.push(d);
        });
        var activoBn2=ST.p.numeroBloque||null;
        if(activoBn2&&!bmap2[activoBn2]){
          bmap2[activoBn2]={numero_bloque:activoBn2,estado:'activo',rows:[]};
        }
        ST.revBloques=Object.values(bmap2).sort(function(a,b){return a.numero_bloque-b.numero_bloque;});
        ST._revAllLoaded = true;
        // Mark rev as done if current revision semana already submitted
        const tipo = ST.u && ST.u.tipo;
        const semana = ST.u && ST.u.semana;
        const revSemsFull = tipo==='programa'?[4,8,12]:[3,7,11];
        const nextRev = revSemsFull.find(function(rs){return rs>=semana;})||revSemsFull[revSemsFull.length-1];
        const submittedRev = ST.revHistorial[nextRev];
        if (submittedRev && (Object.keys(submittedRev.fotos||{}).length > 0 || Object.keys(submittedRev.medidas||{}).length > 0)) {
          ST.rev.done = true;
          ST.rev.fotos = submittedRev.fotos || {};
          ST.rev.medidas = submittedRev.medidas || {};
          ST.rev.preguntas = submittedRev.preguntas || {};
        }
      }
    } catch(e) {}

    // Load check-ins from BD (una sola llamada)
    try {
      const cisBD = await api('GET', '/api/entreno/checkins');
      if (Array.isArray(cisBD) && cisBD.length) {
        ST.checkIns = cisBD;
        const _lunesActual = getLunesActual();
        const ciActual = cisBD.find(function(ci){ return (ci.semana_inicio||'').substring(0,10) === _lunesActual; });
        if (ciActual) {
          // Check-in ya enviado en BD → marcarlo como done (fuente de verdad = BD)
          ST.ci = ST.ci || {};
          ST.ci.diasEnt = ciActual.dias_entreno_real || 0;
          ST.ci.diasNut = ciActual.dias_nutricion || 0;
          ST.ci.diasPasos = ciActual.dias_pasos || 0;
          ST.ci.orgullo = ciActual.orgullos || '';
          ST.ci.compromiso = ciActual.compromisos || '';
          ST.ci.sensaciones = ciActual.sensaciones || '';
          ST.ci.como = ciActual.como_semana || '';
          ST.ci.adh = ciActual.adherencia || 0;
          ST.ci.done = true; // BD confirma que fue enviado
          ST.ci.lunesRef = _lunesActual;
          ST.checkInDone = true;
        }
      }
    } catch(e) { console.warn('[CI load]', e); }

    // Cargar historial completo desde BD (lanzado en paralelo al inicio — ahora solo esperamos el resultado)
    // Puebla histEnt (para "Anterior" y semanas pasadas) y ejStates (semana actual)
    try {
      var semActual = ST.semVer || ST.u.semana || 1;
      var histBD = await _historialPromise;
      if (histBD && Array.isArray(histBD) && histBD.length) {
        histBD.forEach(function(row) {
          var nom = row.ejercicio;
          var dia = parseInt(row.dia) || 0;
          var si = (parseInt(row.serie) || 1) - 1;
          var rowSem = parseInt(row.semana) || semActual;
          // Siempre actualizar histEnt (para mostrar "Anterior" y semanas pasadas)
          if (nom) {
            if (!ST.histEnt[nom]) ST.histEnt[nom] = {semanas:{}};
            var sem = String(rowSem);
            if (!ST.histEnt[nom].semanas[sem]) ST.histEnt[nom].semanas[sem] = {};
            var serKey = 'dia' + dia + '_s' + (si+1);
            ST.histEnt[nom].semanas[sem][serKey] = {
              kg: row.kg!=null&&row.kg!==''?String(parseFloat(row.kg)):'',
              reps: row.reps_reales!=null&&row.reps_reales!==''?String(parseInt(row.reps_reales)):'',
              rir: row.rir_real!=null?String(parseInt(row.rir_real)):'',
              done: !!row.completada
            };
            // También poblar ENT_CACHE para que "Anterior" aparezca instantáneo
            // Nota: sobreescribir null (marcador de "en carga") y {} vacío (fetch que llegó antes)
            var cKey = rowSem + '_' + dia;
            if (!ENT_CACHE[cKey] || ENT_CACHE[cKey] === null || Object.keys(ENT_CACHE[cKey]).length === 0) ENT_CACHE[cKey] = {};
            ENT_CACHE[cKey][nom + '_' + (si+1)] = {
              kg: row.kg!=null&&row.kg!==''?String(parseFloat(row.kg)):'',
              reps: row.reps_reales!=null&&row.reps_reales!==''?String(parseInt(row.reps_reales)):'',
              rir: row.rir_real!=null?String(parseInt(row.rir_real)):'',
              done: !!row.completada
            };
          }
          // Restaurar ejStates solo para la semana actual
          if (rowSem === semActual) {
            var ejIdx = -1;
            if (DIAS && DIAS[dia] && DIAS[dia].ejercicios) {
              DIAS[dia].ejercicios.forEach(function(ej, i) {
                if ((ej.nom || ej.nombre) === nom) ejIdx = i;
              });
            }
            if (ejIdx >= 0) {
              var key = dia + '_' + ejIdx;
              var ej = DIAS[dia].ejercicios[ejIdx];
              var nSets = ej.sets || 3;
              if (!ST.ejStates[key]) {
                ST.ejStates[key] = {series: Array.from({length: nSets}, function() { return {kg:'',repsH:'',done:false,rir:''}; }), rest: ej.rest||90, collapsed:false, _sem: semActual};
              }
              if (!ST.ejStates[key].series[si]) ST.ejStates[key].series[si] = {kg:'',repsH:'',done:false,rir:''};
              var existing = ST.ejStates[key].series[si];
              // kg y reps: BD tiene prioridad sobre localStorage de semana diferente.
              // Si el ejState existente tiene _sem de otra semana, BD sobreescribe siempre.
              // Si el _sem coincide (misma semana), localStorage mantiene prioridad (el usuario ya introdujo datos).
              var ejStateSem = ST.ejStates[key]._sem; // _sem está en el objeto padre, no en la serie
              // Si _sem no existe o no coincide con la semana actual, BD tiene prioridad
              var existingSemCoincide = ejStateSem === semActual;
              var existingKgEsSemActual = existingSemCoincide && existing.kg;
              var existingRepsEsSemActual = existingSemCoincide && existing.repsH;
              var rowKg = parseFloat(row.kg) || 0;
              if (rowKg > 0 && !existingKgEsSemActual) existing.kg = String(rowKg); // parseFloat quita .00 innecesarios
              if (row.reps_reales && row.reps_reales > 0 && !existingRepsEsSemActual) existing.repsH = String(parseInt(row.reps_reales));
              // RIR: siempre restaurar desde BD si el campo está vacío
              if (row.rir_real !== null && row.rir_real !== undefined && (existing.rir === '' || existing.rir === undefined || existing.rir === null)) existing.rir = String(parseInt(row.rir_real));
              if (row.completada) existing.done = true;
            }
          }
        });
      }
    } catch(eHist) { console.warn('[hist]', eHist && eHist.message); }

    // Marcar historial como completamente cargado — _precargarSemanaCompleta no lanzará fetches redundantes
    _historialBDCargado = true;

    // Tras cargar historial completo desde BD: actualizar ejStates para todos los días de la semana actual
    // Esto asegura que al navegar a "entreno" los datos ya estén en ejStates sin esperar lazy loads
    try {
      if (DIAS && DIAS.length && typeof _fillEjStatesFromCache === 'function') {
        DIAS.forEach(function(_, di) { _fillEjStatesFromCache(di, semActual); });
      }
    } catch(eFill) { console.warn('[fillEjStates]', eFill && eFill.message); }

    // Si el usuario ya está en la pantalla de entreno, re-renderizar inmediatamente con los datos recién cargados
    try {
      if (SEC === 'entreno') {
        var ct = document.getElementById('ct');
        if (ct && typeof buildEntHTML === 'function' && typeof curDay !== 'undefined' && curDay !== null) {
          ct.innerHTML = buildEntHTML(curDay);
        }
      }
    } catch(eRE) { console.warn('[reRenderEntreno]', eRE && eRE.message); }

    // Clean menuGuardado: remove categories not in current plan
    // Runs here so both plan and menuGuardado are fully loaded
    if (ST.p.planAlimentos && ST.menuGuardado) {
      var _MEALS_CLEAN = ['desayuno','comida','cena','snack','snack_am','snack_pm','post_entreno','desayuno_extra','comida_extra','cena_extra'];
      _MEALS_CLEAN.forEach(function(meal) {
        var baseMeal = meal==='snack_am'||meal==='snack_pm'||meal==='post_entreno'?'snack':
                       meal==='desayuno_extra'?'desayuno':
                       meal==='comida_extra'?'comida':
                       meal==='cena_extra'?'cena':meal;
        var planMeal = ST.p.planAlimentos[baseMeal] || ST.p.planAlimentos[meal] || [];
        var planCats = planMeal.map(function(a){return a.cat;});
        if (!planCats.length) return;
        Object.keys(ST.menuGuardado).forEach(function(dayIdx) {
          var saved = ST.menuGuardado[dayIdx] && ST.menuGuardado[dayIdx][meal];
          if (!saved) return;
          Object.keys(saved).forEach(function(cat) {
            if (cat === 'protType') return;
            if (planCats.indexOf(cat) < 0) {
              delete saved[cat];
            }
          });
        });
      });
    }

    // Restore menuGuardado from snapshot taken at start — preserves user selections
    try {
      Object.keys(_menuGuardadoSnapshot).forEach(function(k){
        if (!ST.menuGuardado[k]) ST.menuGuardado[k] = _menuGuardadoSnapshot[k];
      });
    } catch(eMg) {}

    // Before final save: restore ejStates from localStorage snapshot to preserve user data
    // BD may have overwritten rir/kg with old values during restore
    if (_menuGuardadoSnapshot && Object.keys(ST.ejStates||{}).length === 0) {
      // ejStates is empty - keep what we built from BD
    } else {
      try {
        var _lsSnap2 = JSON.parse(localStorage.getItem('ef8')||'{}');
        // Registros guardados en el móvil de OTRO bloque (misma semana, distinto bloque) no se mezclan en el bloque actual
        var _cacheDeEsteBloque = (ST.p.numeroBloque || 1) <= 1 || (_snapBloqueId && _snapBloqueId === ST.p.bloqueId);
        if (_cacheDeEsteBloque && _lsSnap2.ejStates && Object.keys(_lsSnap2.ejStates).length > 0) {
          // Merge: localStorage has priority for kg/reps/rir, BUT only same semana
          var _semActualMerge = ST.semVer || ST.u.semana || 1;
          Object.keys(_lsSnap2.ejStates).forEach(function(k) {
            if (ST.ejStates[k]) {
              var lsEj = _lsSnap2.ejStates[k];
              // Solo mergear si la semana coincide exactamente — _sem sin valor no es "coincide"
              var semCoincide = lsEj._sem === _semActualMerge;
              (_lsSnap2.ejStates[k].series||[]).forEach(function(lsSerie, si) {
                if (ST.ejStates[k].series && ST.ejStates[k].series[si]) {
                  // rir: use localStorage only if it has a real value (not empty string)
                  if (lsSerie.rir !== undefined && lsSerie.rir !== '' && lsSerie.rir !== null) ST.ejStates[k].series[si].rir = lsSerie.rir;
                  // kg/reps: use localStorage solo si la semana coincide (evita datos de semana anterior)
                  if (lsSerie.kg && semCoincide) ST.ejStates[k].series[si].kg = lsSerie.kg;
                  if (lsSerie.repsH && semCoincide) ST.ejStates[k].series[si].repsH = lsSerie.repsH;
                  // done: solo restaurar si la semana coincide (evita done:true de semana pasada)
                  if (lsSerie.done && semCoincide) ST.ejStates[k].series[si].done = true;
                }
              });
            }
          });
        }
      } catch(eLs) {}
    }
    // Merge localStorage snapshot back into ST.ejStates
    // This restores rir and other user values that BD restore may have cleared
    try {
      if ((ST.p.numeroBloque || 1) <= 1 || (_snapBloqueId && _snapBloqueId === ST.p.bloqueId)) {
      if (_ejStatesSnapshot && Object.keys(_ejStatesSnapshot).length > 0) {
        var _semActualSnap = ST.semVer || ST.u.semana || 1;
        Object.keys(_ejStatesSnapshot).forEach(function(k) {
          if (!ST.ejStates[k]) return;
          var snapEj = _ejStatesSnapshot[k];
          // Solo mergear si la semana coincide exactamente — _sem sin valor no es "coincide"
          var semCoincideSnap = snapEj._sem === _semActualSnap;
          var snapSeries = snapEj.series || [];
          snapSeries.forEach(function(snapS, si) {
            if (!ST.ejStates[k].series[si]) return;
            var cur = ST.ejStates[k].series[si];
            // rir: restore from snapshot only if it has a real value
            if (snapS.rir !== undefined && snapS.rir !== '' && snapS.rir !== null) cur.rir = snapS.rir;
            // kg/reps: restore solo si la semana coincide (evita datos de semana anterior contaminando semana nueva)
            if (snapS.kg && !cur.kg && semCoincideSnap) cur.kg = snapS.kg;
            if (snapS.repsH && !cur.repsH && semCoincideSnap) cur.repsH = snapS.repsH;
            // done: solo restaurar si la semana coincide (evita done:true de semana pasada)
            if (snapS.done && semCoincideSnap) cur.done = true;
          });
        });
      }
      }
    } catch(eMerge) {}

    // Cargar info del bloque pendiente (para banner en la app)
    try {
      var _bpActivado = await _bloquePendientePromise;
      if (_bpActivado && _bpActivado.activado) {
        // El bloque se activó — recargar datos completos
        console.log('[BLOQUE] Recargando tras activación automática');
        ST.bloquePendiente = null;
        save();
        loadClienteData(); // recarga completa
        return;
      }
      var _bpInfo = await _bloquePendienteInfoPromise;
      ST.bloquePendiente = _bpInfo || null;
    } catch(eBp) { ST.bloquePendiente = null; }

    save(); // save all including ejStates
    render();
    // Re-render tras carga de BD para que la pantalla activa refleje los datos
    function _postLoadRender() {
      var ct = document.getElementById('ct');
      if (!ct) return;
      if (SEC === 'entreno' && DIAS && DIAS.length && typeof _fillEjStatesFromCache === 'function') {
        var _semR = ST.semVer || ST.u.semana || 1;
        DIAS.forEach(function(_, di) { _fillEjStatesFromCache(di, _semR); });
        if (typeof buildEntHTML === 'function' && typeof curDay !== 'undefined' && curDay !== null) {
          ct.innerHTML = buildEntHTML(curDay);
          return; // re-render quirúrgico sin limpiar el resto
        }
      }
      ct.innerHTML = '';
      render();
    }
    setTimeout(_postLoadRender, 600);
    setTimeout(_postLoadRender, 2000); // red de seguridad si Railway tardó más
  } catch(e) {
    console.error('loadClienteData error:', e);
    if(e&&(e.message==='Token inválido'||e.message==='Token requerido'||e.message==='401')){
      throw e; // sesión no válida → que el caller lleve al login
    }
    if(e.message==='sin_conexion'||!navigator.onLine){
      // Modo avión: usar datos cacheados en localStorage si existen
      console.log('[Offline] Usando datos cacheados de localStorage');
      _updateOfflineBanner&&_updateOfflineBanner();
      // No borrar localStorage — los datos guardados permiten ver el plan
      // showApp() se llama igual desde el caller
      return;
    }
    // Limpiar localStorage para evitar que versiones antiguas del JS restauren datos de otro cliente.
    try { localStorage.removeItem('ef8'); } catch(_){}
    if(!ST.u||!ST.u.nom) throw e; // sin datos del cliente nunca se enseña la app
  }
}


// ── Calendario de llamada de revisión (GoHighLevel) ─────────────────────────
// Solo clientes 1:1 (tipo 'uno') del entrenador 'gerard', en las revisiones 3/7/11.
// INTERRUPTOR: mientras todos=false solo lo ven los ids de 'pruebas' o quien abra
// la app con ?calrev=1 (o localStorage calrev=1). Para abrirlo a todos: todos:true.
const CAL_REV={
  url:'https://link.digitaltodoenuno.com/widget/booking/YRq5h4EJi9opSfPwnaO3',
  entrenador:'gerard',
  semanas:[3,7,11],
  whatsapp:'34629233116',   // WhatsApp de Gerard (solo dígitos con prefijo). Vacío = sin botón
  todos:true,
  pruebas:[]
};
function calRevVisible(rs){
  try{
    if(!CAL_REV.url||!ST.u)return false;
    if(ST.u.tipo!=='uno')return false;                        // Programa nunca
    if(ST.u.entrenadorId!==CAL_REV.entrenador)return false;   // solo Gerard
    if(CAL_REV.semanas.indexOf(rs)<0)return false;            // solo S3/S7/S11
    if(CAL_REV.todos)return true;
    if(CAL_REV.pruebas.indexOf(ST.u.id)>=0)return true;
    if(new URLSearchParams(location.search).get('calrev')==='1')return true;
    return localStorage.getItem('calrev')==='1';
  }catch(_){return false;}
}
function calRevUrl(){
  const nc=(ST.u.nombreCompleto||'').trim().split(/\s+/);
  const q=[['first_name',nc[0]||''],['last_name',nc.slice(1).join(' ')],['email',ST.u.email||''],['phone',ST.u.telefono||'']]
    .filter(function(p){return p[1];})
    .map(function(p){return p[0]+'='+encodeURIComponent(p[1]);}).join('&');
  return CAL_REV.url+(q?(CAL_REV.url.indexOf('?')<0?'?':'&')+q:'');
}

function showLogin(msg,keepToken){
  // keepToken: fallo de red/carga (el token puede seguir siendo válido); si no, sesión inválida → se borra
  if(!keepToken){_tk=null;try{localStorage.removeItem('ef_tk');}catch(_){}}
  var app=document.getElementById('app');if(app)app.classList.remove('on');
  var lw=document.getElementById('lw');if(lw)lw.style.display='flex';
  var errEl=document.getElementById('lerr');
  if(errEl&&msg){errEl.textContent=msg;errEl.style.display='block';}
  var btn=document.querySelector('.lbtn');if(btn)btn.textContent='Entrar →';
}

function showApp(){
  // Nunca enseñar la app (ni datos de demostración) sin una sesión real
  if(!_tk||!ST.u||!ST.u.nom){
    showLogin(_tk?'No hemos podido cargar tu cuenta (revisa tu conexión). Recarga la página o inicia sesión con tu usuario y contraseña.':'',!!_tk);
    return;
  }
  document.getElementById('lw').style.display='none';
  document.getElementById('app').classList.add('on');
  document.getElementById('avbtn').textContent=ST.u.init||'?';
  const li=document.getElementById('loginLogoImg')||document.querySelector('.llo img');
  const tl=document.getElementById('topLogo');
  if(li&&tl)tl.src=li.src;
  S('inicio');
}

// Auto-login si hay token guardado
window.addEventListener('DOMContentLoaded',async()=>{
  // Si viene con ?tk= en URL (desde panel "Ver app") usarlo directamente
  const urlParams=new URLSearchParams(window.location.search);
  const tkParam=urlParams.get('tk');
  if(tkParam){
    _tk=tkParam;
    _isPreview=true;
    // NO guardarlo en localStorage — sesión temporal solo para esta pestaña
    try{
      await loadClienteData();
      ST.semVer=ST.u.semana||1;
      showApp();
      // Limpiar el token de la URL sin recargar
      if(window.history&&window.history.replaceState){
        window.history.replaceState({},'',window.location.pathname);
      }
      return;
    }catch(e){
      _tk=null;
    }
  }
  // Login normal con token guardado
  if(_tk){
    try{
      await loadClienteData();
      ST.semVer=ST.u.semana||1;
      showApp();
      return;
    }catch(e){
      if(e.message==='sin_conexion'||!navigator.onLine){
        // Sin red pero hay token y datos locales: mostrar app en modo avión
        if(ST&&ST.u&&ST.u.nom){
          ST.semVer=ST.u.semana||1;
          showApp();
          _updateOfflineBanner&&_updateOfflineBanner();
          return;
        }
      }
      var _m=(e&&e.message)||'';
      if(_m==='Token inválido'||_m==='Token requerido'||_m==='401'||_m.indexOf('sesión inválida')>=0){
        showLogin('Tu sesión ha caducado. Inicia sesión con tu usuario y contraseña.');
      } else {
        // Fallo de red o del servidor: el token puede seguir siendo válido, no se borra
        showLogin('No hemos podido cargar tu cuenta (revisa tu conexión). Recarga la página o inicia sesión con tu usuario y contraseña.',true);
      }
    }
  }
});

document.addEventListener('keydown',e=>{if(e.key==='Enter'&&document.getElementById('lw').style.display!=='none')doLogin();});

// ── TOAST & MODAL ──
function toast(msg,tipo){const el=document.getElementById('toast');el.textContent=msg;el.className='toast show'+(tipo?' '+tipo:'');setTimeout(()=>el.classList.remove('show'),2800);}
function openModal(t,c){document.getElementById('modalT').textContent=t;document.getElementById('modalC').innerHTML=c;document.getElementById('modalBg').classList.add('show');}
function closeModal(){document.getElementById('modalBg').classList.remove('show');}

// ── INICIO ──
function renderInicio(){
  const {semana:s,semTotal:st,tipo,inicioBloque}=ST.u;
  const s0Done=(ST.rev&&ST.rev.s0Done)||false;
  const s0Banner=(!s0Done&&s<=1)?'<div style="background:linear-gradient(135deg,#FF6B00,#E65A00);border-radius:12px;padding:13px 15px;color:#fff;margin-bottom:11px;display:flex;align-items:center;gap:12px;cursor:pointer" onclick="S(\'revision\')"><div style="font-size:26px">📸</div><div style="flex:1"><div style="font-weight:800;font-size:14px;margin-bottom:3px">Pendiente: fotos y medidas de S0</div><div style="font-size:12px;opacity:.85">Súbelas antes de empezar la semana 1. Son tu punto de partida para comparar tu progreso.</div></div><div style="font-size:18px;opacity:.7">→</div></div>':'';
  // Banner check-in: domingo 19h → sábado 23:59, desaparece si ya enviado esta semana
  const _now=new Date();
  const _dow=_now.getDay();
  const _hour=_now.getHours();
  // Ventana amplia: dom≥19h, lun, mar, mié, jue, vie, sáb (toda la semana desde el domingo)
  const _enVentanaCI=(!ST.checkInDone)&&(!ST.u.baja)&&((_dow===0&&_hour>=19)||(_dow>=1&&_dow<=6));
  const ciBanner=ST.u.baja
    ?'<div style="background:linear-gradient(135deg,#6b7280,#4b5563);border-radius:12px;padding:13px 15px;color:#fff;margin-bottom:11px;display:flex;align-items:center;gap:12px"><div style="font-size:26px">🔒</div><div style="flex:1"><div style="font-weight:800;font-size:14px;margin-bottom:2px">Tu plan está interrumpido</div><div style="font-size:12px;opacity:.9">Puedes consultar tu historial pero no registrar nueva actividad.</div></div></div>'
    :_enVentanaCI
      ?'<div onclick="ST.ci.open=true;save();var _ct=document.getElementById(\'ct\');var _sp=_ct?_ct.scrollTop:0;render();if(_ct)_ct.scrollTop=_sp;setTimeout(function(){var el=document.getElementById(\'ci-card\');if(el)el.scrollIntoView({behavior:\'smooth\'});},80)" style="background:linear-gradient(135deg,#f59e0b,#d97706);border-radius:12px;padding:13px 15px;color:#fff;margin-bottom:11px;display:flex;align-items:center;gap:12px;cursor:pointer"><div style="font-size:26px">⏰</div><div style="flex:1"><div style="font-weight:800;font-size:14px;margin-bottom:2px">¡Rellena tu check-in semanal!</div><div style="font-size:12px;opacity:.9">Cuéntame cómo fue tu semana. Solo tarda 2 minutos.</div></div><div style="font-size:18px">→</div></div>'
      :'';
  const revSems=tipo==='programa'?[4,8,12]:[3,7,11];
  const nextRev=revSems.find(rs=>rs>=s)||revSems[revSems.length-1];
  const semsLeft=nextRev-s;
  // Use last check-in data if available
  const lastCI = (ST.checkIns && ST.checkIns.length) ? ST.checkIns[0] : null;
  const adh = lastCI ? (lastCI.adherencia||0)/100 : (ST.adh||0);
  const adhPct=Math.round(adh*100);
  const adhCol=adh>=.8?'var(--vd)':adh>=.6?'var(--nr)':'var(--rj)';
  const ciDiasEnt = lastCI ? lastCI.dias_entreno_real : null;
  const ciDiasNut = lastCI ? lastCI.dias_nutricion : null;
  const ciDiasPasos = lastCI ? lastCI.dias_pasos : null;
  const diasEntObj = ST.u.diasSemana || 4;
  const todayDow=new Date().getDay();
  const diaIdx=[6,0,1,2,3,4,5][todayDow]||0;
  const diaHoy=DIAS[diaIdx];

  // Semanas bloque
  let semBloq='';
  for(let i=1;i<=st;i++){
    const isRev=revSems.includes(i);
    const cls=i<s?'sw-done':i===s?(isRev?'sw-rev':'sw-cur'):'sw-fut';
    semBloq+=`<div class="sw ${cls}" title="S${i}${isRev?' ✓ Rev':''}">${i}</div>`;
  }

  return`
${ciBanner}
<div class="banner ${semsLeft<=1?'nr':'az'}" onclick="S('revision')">
  <div style="font-size:10px;font-weight:700;opacity:.8;margin-bottom:3px">${semsLeft<=1?'⚠️ REVISIÓN URGENTE':'📅 PRÓXIMA REVISIÓN'}</div>
  <div style="font-size:19px;font-weight:800;margin-bottom:2px">Semana ${nextRev}${semsLeft===0?' · ¡Esta semana!':' · en '+semsLeft+' sem.'}</div>
  <div style="font-size:12px;opacity:.8">Semana ${s} de ${st} del bloque → Toca para revisar</div>
</div>

<div class="banner vd" onclick="S('entreno')" style="cursor:pointer">
  <div style="font-size:10px;font-weight:700;opacity:.8;margin-bottom:3px">HOY TOCA</div>
  <div style="font-size:17px;font-weight:800;margin-bottom:2px">${diaHoy.rest?'Día de descanso 😴':diaHoy.nom+' — '+diaHoy.tipo}</div>
  <div style="font-size:12px;opacity:.8">${diaHoy.rest?'Muévete, acumula pasos y cuida la nutrición':'Toca para ver los ejercicios →'}</div>
</div>

<div class="sgrid">
  <div class="stat"><div class="stat-v" style="color:var(--az)">S${s}</div><div class="stat-l">Semana bloque</div></div>
  <div class="stat"><div class="stat-v" style="color:var(--vd)">${adhPct}%</div><div class="stat-l">Adherencia</div></div>
  <div class="stat"><div class="stat-v" style="color:var(--nr)">${ST.racha}🔥</div><div class="stat-l">Racha días</div></div>
  <div class="stat"><div class="stat-v" style="color:var(--az2)">${ST.pesos.length?ST.pesos[ST.pesos.length-1].v:'—'}kg</div><div class="stat-l">Peso actual</div></div>
</div>

<div class="pasos-card">
  <div style="font-size:10px;font-weight:700;opacity:.75;text-transform:uppercase;margin-bottom:3px">🚶 Objetivo diario de pasos</div>
  <div class="pasos-n">${ST.pasos.obj.toLocaleString('es')}</div>
  <div class="pasos-bar"><div class="pasos-fill" style="width:100%"></div></div>
  <div style="font-size:11px;opacity:.85;margin-top:5px">Mantén este objetivo todos los días</div>
</div>

<div class="racha-card">
  <div style="font-size:36px">🔥</div>
  <div><div style="font-size:19px;font-weight:800">${ST.racha} días de racha</div><div style="font-size:12px;opacity:.8">¡No lo rompas!</div></div>
</div>

<div class="card">
  <div class="ch"><h2>📊 Adherencia semana pasada</h2><span class="badge ${adh>=.8?'bvd':'bnr'}">${adhPct}%</span></div>
  <div class="cb">
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px">
      <div class="maci"><div class="macv" style="color:var(--az);font-size:17px">${ciDiasEnt!==null?ciDiasEnt+'/'+diasEntObj:'—'}</div><div class="macl">Entrenos</div></div>
      <div class="maci"><div class="macv" style="color:var(--vd);font-size:17px">${ciDiasNut!==null?ciDiasNut+'/7':'—'}</div><div class="macl">Nutrición</div></div>
      <div class="maci"><div class="macv" style="color:var(--nr);font-size:17px">${ciDiasPasos!==null?ciDiasPasos+'/7':'—'}</div><div class="macl">Pasos</div></div>
    </div>
    <div class="pb"><div class="pf" style="width:${adhPct}%;background:${adhCol}"></div></div>
  </div>
</div>

<div class="card">
  <div class="ch"><h2>📅 Progreso del bloque</h2><span class="badge baz">S${s}/${st}</span></div>
  <div class="cb">
    <div style="font-size:11px;color:var(--t3);margin-bottom:4px">${getSemanaFechas(s)}</div>
    <div style="font-size:12px;color:var(--t3);margin-bottom:6px">🟢 Completada · 🟠 Actual · 🔵 Revisión · ⬜ Pendiente</div>
    <div class="semp">${semBloq}</div>
    <div style="font-size:12px;color:var(--t3);margin-top:6px">${Math.round(s/st*100)}% del bloque completado</div>
  </div>
</div>

${ST.u.baja?'':renderCI()}`;
}

// ── CHECK-IN ──
function ciToggle(){
  ST.ci.open=!ST.ci.open;save();
  var card=document.querySelector('[data-ci-card]');
  if(!card){var ct=document.getElementById('ct');if(ct){var sp=ct.scrollTop;ct.innerHTML=renderInicio();ct.scrollTop=sp;}return;}
  var body=card.querySelector('[data-ci-body]');
  var arr=card.querySelector('[data-ci-arr]');
  if(body)body.style.display=ST.ci.open?'block':'none';
  if(arr)arr.textContent=ST.ci.open?'▲':'▼';
}
function renderCI(){
  var ci=ST.ci;var tipo=ST.u.tipo;
  var dp=(ST.u&&ST.u.diasSemana&&ST.u.diasSemana>0)?ST.u.diasSemana:4;
  var adh=calcAdh();
  if(ci.done){
    return '<div class="card" style="margin-bottom:10px"><div class="ch" onclick="ciToggle()" style="cursor:pointer">'
      +'<h2>Check-in enviado</h2>'
      +'<div style="display:flex;align-items:center;gap:8px">'
        +'<span style="font-size:16px;font-weight:900;color:'+(adh>=80?'var(--vd)':adh>=50?'var(--nr)':'var(--rj)')+'">'+adh+'%</span>'
        +'<span style="color:var(--t3)">'+(ci.open?'▲':'▼')+'</span>'
      +'</div></div>'
      +(ci.open?'<div class="cb"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px">'
        +'<div style="text-align:center;background:var(--bg);border-radius:8px;padding:10px"><div style="font-size:20px;font-weight:800;color:var(--az)">'+(ci.diasEnt||0)+'/'+dp+'</div><div style="font-size:9px;color:var(--t3)">Entrenos</div></div>'
        +'<div style="text-align:center;background:var(--bg);border-radius:8px;padding:10px"><div style="font-size:20px;font-weight:800;color:var(--az)">'+(ci.diasNut||0)+'/7</div><div style="font-size:9px;color:var(--t3)">Nutricion</div></div>'
        +'<div style="text-align:center;background:var(--bg);border-radius:8px;padding:10px"><div style="font-size:20px;font-weight:800;color:var(--az)">'+(ci.diasPasos||0)+'/7</div><div style="font-size:9px;color:var(--t3)">Pasos</div></div>'
      +'</div>'
      +([['¿Cómo fue la semana?',ci.como],['¿De qué te enorgulleces?',ci.orgullo],['Compromiso',ci.compromiso],['Sensaciones',ci.sensaciones]].filter(function(p){return p[1];}).map(function(p){
        return '<div style="background:var(--bg);border-radius:8px;padding:10px;margin-bottom:8px"><div style="font-size:10px;font-weight:700;color:var(--t3);margin-bottom:4px">'+p[0].toUpperCase()+'</div><div style="font-size:13px;color:var(--t1)">'+p[1]+'</div></div>';
      }).join(''))
      +'<button class="btn bo" style="width:100%;margin-top:4px" onclick="ST.ci.done=false;ST.ci.open=true;save();render()">Editar respuestas</button></div>':'')
    +'</div>';
  }
  function mkDots(key,val,mx){
    var s='<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:8px">';
    for(var i=1;i<=mx;i++){
      s+='<button type="button" data-k="'+key+'" data-v="'+i+'" data-m="'+mx+'" onclick="ciDot(this)" '
        +'style="width:32px;height:32px;border-radius:50%;border:2.5px solid var(--az);cursor:pointer;background:'+(i<=(val||0)?'var(--az)':'transparent')+'"></button>';
    }
    return s+'</div>';
  }
  var h='<div class="card" id="ci-card" style="margin-bottom:10px">'
    +'<div class="ch" onclick="ciToggle()" style="cursor:pointer">'
      +'<h2>Check-in semanal</h2>'+(ST.checkInDone?'<span class="badge bvd" style="font-size:11px">✓ Enviado</span>':'')+'<span style="color:var(--t3)">'+(ci.open?'▲':'▼')+'</span>'
    +'</div>';
  if(!ci.open)return h+'</div>';
  h+='<div class="cb">';
  if(tipo==='uno'){
    h+='<div style="margin-bottom:12px"><div style="font-size:13px;font-weight:600;margin-bottom:6px">¿Cómo fue la semana anterior?</div>'
      +'<textarea oninput="ST.ci.como=this.value;save()" style="width:100%;border:1.5px solid var(--bor);border-radius:8px;padding:10px;font-family:inherit;font-size:13px;resize:none;min-height:65px;box-sizing:border-box;outline:none">'+(ci.como||'')+'</textarea></div>';
  }
  h+='<div style="background:var(--bg);border-radius:10px;padding:12px;margin-bottom:10px">'
    +'<div style="display:flex;justify-content:space-between;align-items:center">'
      +'<span style="font-size:12px;font-weight:600">Días de entrenamiento cumplidos</span>'
      +'<span id="ci-ent-n" style="font-weight:800;color:var(--az)">'+(ci.diasEnt||0)+'/'+dp+'</span></div>'
    +mkDots('diasEnt',ci.diasEnt||0,dp)+'</div>';
  h+='<div style="background:var(--bg);border-radius:10px;padding:12px;margin-bottom:10px">'
    +'<div style="display:flex;justify-content:space-between;align-items:center">'
      +'<span style="font-size:12px;font-weight:600">Días del plan nutricional cumplidos</span>'
      +'<span id="ci-nut-n" style="font-weight:800;color:var(--az)">'+(ci.diasNut||0)+'/7</span></div>'
    +mkDots('diasNut',ci.diasNut||0,7)+'</div>';
  h+='<div style="background:var(--bg);border-radius:10px;padding:12px;margin-bottom:10px">'
    +'<div style="display:flex;justify-content:space-between;align-items:center">'
      +'<span style="font-size:12px;font-weight:600">Días de pasos cumplidos</span>'
      +'<span id="ci-pas-n" style="font-weight:800;color:var(--az)">'+(ci.diasPasos||0)+'/7</span></div>'
    +mkDots('diasPasos',ci.diasPasos||0,7)+'</div>';
  if(tipo==='uno'){
    h+='<div style="margin-bottom:10px"><div style="font-size:12px;font-weight:600;margin-bottom:4px">¿De qué te enorgulleces esta semana?</div>'
      +'<textarea oninput="ST.ci.orgullo=this.value;save()" style="width:100%;border:1.5px solid var(--bor);border-radius:8px;padding:10px;font-family:inherit;font-size:13px;resize:none;min-height:55px;box-sizing:border-box;outline:none">'+(ci.orgullo||'')+'</textarea></div>'
    +'<div style="margin-bottom:10px"><div style="font-size:12px;font-weight:600;margin-bottom:4px">¿Compromiso esta semana?</div>'
      +'<textarea oninput="ST.ci.compromiso=this.value;save()" style="width:100%;border:1.5px solid var(--bor);border-radius:8px;padding:10px;font-family:inherit;font-size:13px;resize:none;min-height:55px;box-sizing:border-box;outline:none">'+(ci.compromiso||'')+'</textarea></div>'
    +'<div style="margin-bottom:12px"><div style="font-size:12px;font-weight:600;margin-bottom:4px">¿Sensaciones generales?</div>'
      +'<textarea oninput="ST.ci.sensaciones=this.value;save()" style="width:100%;border:1.5px solid var(--bor);border-radius:8px;padding:10px;font-family:inherit;font-size:13px;resize:none;min-height:55px;box-sizing:border-box;outline:none">'+(ci.sensaciones||'')+'</textarea></div>';
  }
  h+='<div style="background:var(--az3);border-radius:8px;padding:10px;text-align:center;margin-bottom:12px">'
    +'<div style="font-size:10px;color:var(--t3)">Adherencia estimada</div>'
    +'<div style="font-size:28px;font-weight:900;color:var(--az)" id="ci-adh">'+adh+'%</div>'
  +'</div>'
  +'<button class="btn bp" style="width:100%;padding:14px;font-size:15px" onclick="enviarCI()">Enviar</button>'
  +'</div></div>';

  // Historial de check-ins anteriores
  var _cis = ST.checkIns || [];
  // Mostrar todos los check-ins en historial (incluyendo el de esta semana si ya está enviado)
  if(_cis.length > 0){
    h += '<div class="card" style="margin-bottom:10px"><div class="ch"><h2>📊 Historial check-ins</h2></div><div class="cb">';
    var _ne = ST.u.diasSemana || 4;
    _cis.slice().sort(function(a,b){return new Date(b.semana_inicio)-new Date(a.semana_inicio);}).slice(0,8).forEach(function(r){
      var dE=r.dias_entreno_real||0, dN=r.dias_nutricion||0, dP=r.dias_pasos||0;
      var a=Math.round(Math.min(1,dE/_ne)*40+Math.min(1,dN/7)*40+Math.min(1,dP/7)*20);
      var col=a>=80?'var(--vd)':a>=50?'var(--nr)':'var(--rj)';
      // Mostrar "sem DD/MM" — semana_inicio + 7 días = lunes de la semana real
      var fecha=labelFechaCi(r.semana_inicio);
      h+='<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--bor2)">'        +'<div style="font-size:11px;color:var(--t3);min-width:36px">'+fecha+'</div>'        +'<div style="flex:1;background:var(--bor);border-radius:3px;height:6px">'          +'<div style="background:'+col+';height:6px;border-radius:3px;width:'+a+'%"></div>'        +'</div>'        +'<div style="font-size:12px;font-weight:700;color:'+col+';min-width:32px;text-align:right">'+a+'%</div>'      +'</div>';
    });
    h += '</div></div>';
  }

  return h;
}
function ciDot(btn){
  var key=btn.dataset.k,val=parseInt(btn.dataset.v),mx=parseInt(btn.dataset.m);
  ST.ci[key]=val;save();
  btn.parentNode.querySelectorAll('button').forEach(function(b){
    b.style.background=parseInt(b.dataset.v)<=val?'var(--az)':'transparent';
  });
  var ids={diasEnt:'ci-ent-n',diasNut:'ci-nut-n',diasPasos:'ci-pas-n'};
  var el=document.getElementById(ids[key]);if(el)el.textContent=val+'/'+mx;
  var ae=document.getElementById('ci-adh');if(ae)ae.textContent=calcAdh()+'%';
}
function calcAdh(){
  var ci=ST.ci;
  // Use diasSemana from user profile (set by entrenador) not from rutina
  var dp=(ST.u&&ST.u.diasSemana&&ST.u.diasSemana>0)?ST.u.diasSemana:4;
  return Math.round(Math.min(1,(ci.diasEnt||0)/dp)*40+Math.min(1,(ci.diasNut||0)/7)*40+Math.min(1,(ci.diasPasos||0)/7)*20);
}


function enviarCI(){
  ST.ci.adh=calcAdh();ST.ci.done=true;ST.ci.open=false;ST.ci.semana=ST.u.semana;ST.ci.lunesRef=getLunesActual();ST.checkInDone=true;save();
  var _c=document.querySelector('[data-ci-card]');
  if(_c){var _t=document.createElement('div');_t.innerHTML=renderCI();_c.replaceWith(_t.firstChild);}
  else{var _ct=document.getElementById('ct');if(_ct){var _sp=_ct.scrollTop;_ct.innerHTML=renderInicio();_ct.scrollTop=_sp;}}
  toast('Check-in enviado ✓ — '+ST.ci.adh+'%','vd');
  if(_tk){api('POST','/api/entreno/checkin',{semana_inicio:getLunesActual(),dias_entreno_real:ST.ci.diasEnt||0,dias_nutricion:ST.ci.diasNut||0,dias_pasos:ST.ci.diasPasos||0,orgullos:ST.ci.orgullo||'',compromisos:ST.ci.compromiso||'',sensaciones:ST.ci.sensaciones||'',como_semana:ST.ci.como||'',adherencia:ST.ci.adh||0}).catch(function(e){console.warn('[CI]',e);});}
}


function doLogout(){
  _tk=null;
  localStorage.removeItem('ef_tk');
  localStorage.removeItem('ef8');
  location.reload();
}

// ── Generar equivalencias del plan del entrenador ───────────────────────────
// El entrenador define UN alimento base por categoría/comida con una cantidad.
// La app calcula los macros de ese alimento base y genera equivalencias
// de todos los alimentos de esa categoría con la misma carga de macros.

function calcularEquivalencias(planAlimentos) {
  // planAlimentos: { desayuno: [{nom, cat, cantidad, p100, c100, g100, k100, u}...], ... }
  // Retorna MENU con cantidades ajustadas por equivalencia
  var resultado = {};

  // Map cat codes to MENU category keys
  var CAT_MAP = {
    'prot': 'proteinas_magras',
    'prot_g': 'proteinas_grasas',
    'hidrat': 'hidratos',
    'fat': 'grasas',
    'verd': 'verduras',
    'fruta': 'frutas',
    'grasas_superavit': 'grasas_superavit'
  };
  var CAT_ORDER_FIXED = ['prot','prot_g','hidrat','fat','verd','fruta'];
  // Fixed display order for food categories
  var CAT_ORDER_FIXED = ['prot','prot_g','hidrat','fat','verd','fruta'];

  // Meal key mapping (plan uses flat keys, MENU uses same)
  // Include all possible meal keys including snack variants
  var MEAL_BASE_MAP = {desayuno_extra:'desayuno',snack_am:'snack',snack_pm:'snack',post_entreno:'snack',comida_extra:'comida',cena_extra:'cena'};
  var MEAL_KEYS = Object.keys(planAlimentos).map(function(k){ return k; });

  MEAL_KEYS.forEach(function(meal) {
    var planItems = planAlimentos[meal];
    // Always use the BASE meal MENU (snack, comida, etc.) for equivalencias
    // Never use derived meals (snack_am, snack_pm) which may have been modified
    var menuKey = MEAL_BASE_MAP[meal] || meal;
    if (!MENU[menuKey] && MEAL_BASE_MAP[meal]) menuKey = MEAL_BASE_MAP[meal];
    if (!MENU[menuKey]) menuKey = meal;
    if (!planItems || !MENU[menuKey]) return;
    var menuMeal = MENU[menuKey];

    resultado[meal] = { nom: menuMeal.nom };

    // Group plan items by category
    var planByCat = {};
    planItems.forEach(function(item) {
      if (!planByCat[item.cat]) planByCat[item.cat] = item;
    });

    // For each category in MENU, calculate equivalences
    CAT_ORDER_FIXED.filter(function(k){
        // frutas and verduras only show if the trainer assigned them in the plan
        // k maps via CAT_MAP: fruta->frutas, verd->verduras
        var menuKey=CAT_MAP[k]||k;
        if(menuKey==='frutas'){return !!planByCat['fruta'];}
        if(menuKey==='verduras'){return !!planByCat['verd'];}
        return menuMeal[menuKey]||planByCat[k];
      }).concat(Object.keys(menuMeal).filter(function(k){if(k==='frutas')return !!planByCat['fruta'];if(k==='verduras')return !!planByCat['verd'];return CAT_ORDER_FIXED.indexOf(k)<0;})).forEach(function(menuCat) {
      if (menuCat === 'nom') return;
      var menuItems = menuMeal[menuCat];
      if (!Array.isArray(menuItems)) return;

      // Find the plan item for this category
      // cat code in plan vs MENU key
      var planItem = null;
      Object.keys(CAT_MAP).forEach(function(catCode) {
        if (CAT_MAP[catCode] === menuCat && planByCat[catCode]) {
          planItem = planByCat[catCode];
        }
      });

      if (!planItem) {
        // Frutas and verduras are always shown as fixed lists if MENU has them
        if (menuCat === 'verduras' || menuCat === 'frutas') {
          resultado[meal][menuCat] = menuItems;
        }
        return;
      }

      // Calculate target kcal from the trainer's base item (equivalences based on total kcal)
      var baseCant = planItem.cantidad || 100;
      var baseK100 = planItem.k100 || planItem.kcal || 0;
      var targetKcal = (baseCant / 100) * baseK100;

      // Verduras and frutas: show as fixed lists
      if (menuCat === 'verduras' || menuCat === 'frutas') {
        resultado[meal][menuCat] = menuItems;
        return;
      }

      if (!targetKcal || targetKcal === 0) {
        resultado[meal][menuCat] = menuItems;
        return;
      }

      // Calculate equivalent quantity for each MENU item based on kcal
      resultado[meal][menuCat] = menuItems.map(function(mi) {
        var miCantBase = mi.cantidad || 100;
        var isUnit = mi.u && (mi.u.includes('ud') || mi.u.includes('unid'));
        // kcal_100 is kcal per 100g (from MENU); kcal is total for the base quantity
        var miKcal100 = mi.kcal_100 || (mi.kcal && miCantBase > 0 ? (mi.kcal / miCantBase) * 100 : 0) || mi.k || 0;

        var newCant, factor;
        if (isUnit) {
          // For unit-based foods: use kcal directly (not kcal_100 which is per 100g)
          // mi.kcal = total kcal for mi.cantidad units
          var miKcalDirect = mi.kcal || 0;
          var kcalPerUnit = miCantBase > 0 ? miKcalDirect / miCantBase : 0;
          if (!kcalPerUnit) return mi;
          newCant = Math.max(1, Math.round(targetKcal / kcalPerUnit));
          factor = newCant / miCantBase;
        } else {
          // For weight-based foods: newCant = (targetKcal / kcal_per_100g) * 100
          if (!miKcal100) return mi;
          newCant = Math.max(5, Math.round((targetKcal / miKcal100) * 100 / 5) * 5);
          factor = newCant / miCantBase;
        }

        var pFactor = mi.p_100 !== undefined ? (mi.p_100 * newCant / 100) : Math.round((mi.p || 0) * factor * 10) / 10;
        var cFactor = mi.c_100 !== undefined ? (mi.c_100 * newCant / 100) : Math.round((mi.c || 0) * factor * 10) / 10;
        var gFactor = mi.g_100 !== undefined ? (mi.g_100 * newCant / 100) : Math.round((mi.g || 0) * factor * 10) / 10;
        return {
          nom: mi.nom,
          cantidad: newCant,
          u: mi.u,
          p: Math.round(pFactor * 10) / 10,
          c: Math.round(cFactor * 10) / 10,
          g: Math.round(gFactor * 10) / 10,
          kcal: Math.round(targetKcal)
        };
      });
    });
  });

  // Add proteinas_grasas option when plan has both prot + fat (combination equivalence)
  MEAL_KEYS.forEach(function(meal) {
    if (!resultado[meal]) return;
    var planItems = planAlimentos[meal] || [];
    var planByCat = {};
    planItems.forEach(function(item) { planByCat[item.cat] = item; });

    var hasProt = planByCat['prot'];
    var hasFat = planByCat['fat'];

    var menuMealComb = MENU[meal] || MENU[MEAL_BASE_MAP[meal]] || {};
    if (hasProt && hasFat && menuMealComb.proteinas_grasas) {
      // Combined kcal = prot kcal + fat kcal
      var protKcal = (hasProt.cantidad / 100) * hasProt.k100;
      var fatKcal = (hasFat.cantidad / 100) * hasFat.k100;
      var totalKcal = protKcal + fatKcal;

      // Calculate equivalences for proteinas_grasas based on total kcal
      resultado[meal].proteinas_grasas = menuMealComb.proteinas_grasas.map(function(mi) {
        var miCantBase = mi.cantidad || 100;
        var isUnit2 = mi.u && (mi.u.includes('ud') || mi.u.includes('unid'));
        var newCant, factor;
        if (isUnit2) {
          var kcalPerUnit = miCantBase > 0 ? mi.kcal / miCantBase : 0;
          if (!kcalPerUnit) return mi;
          newCant = Math.max(1, Math.round(totalKcal / kcalPerUnit));
          factor = newCant / miCantBase;
        } else {
          var miKcal100 = mi.kcal > 0 ? (mi.kcal / miCantBase) * 100 : 0;
          if (!miKcal100) return mi;
          newCant = Math.max(10, Math.round((totalKcal / miKcal100) * 100 / 5) * 5);
          factor = newCant / miCantBase;
        }
        return {
          nom: mi.nom,
          cantidad: newCant,
          u: mi.u,
          p: Math.round((mi.p || 0) * factor * 10) / 10,
          c: Math.round((mi.c || 0) * factor * 10) / 10,
          g: Math.round((mi.g || 0) * factor * 10) / 10,
          kcal: Math.round(totalKcal)
        };
      });
    }
  });

  return resultado;
}


// Actualiza las cantidades del menuGuardado con las equivalencias correctas (por kcal)
// Mantiene el alimento seleccionado pero corrige la cantidad
// DEBE llamarse DESPUÉS de aplicarCantidadesPersonalizadas para que MENU tenga valores correctos
function actualizarCantidadesMenuGuardado() {
  if (!ST.menuGuardado || !MENU) return;
  var updated = false;
  var catMap = {prot:'proteinas_magras',prot_g:'proteinas_grasas',hidrat:'hidratos',fat:'grasas',fruta:'frutas',verd:'verduras'};
  Object.keys(ST.menuGuardado).forEach(function(dayIdx) {
    var dayMenu = ST.menuGuardado[dayIdx];
    if (!dayMenu) return;
    ['comida','cena','desayuno','snack','snack_am','snack_pm'].forEach(function(meal) {
      var mealData = dayMenu[meal];
      if (!mealData) return;
      var menuMeal = MENU[meal] || MENU['comida'] || {};
      ['prot','hidrat','fat','fruta','verd','prot_g'].forEach(function(cat) {
        var saved = mealData[cat];
        if (!saved || !saved.nom) return;
        var menuItems = menuMeal[catMap[cat]];
        if (!Array.isArray(menuItems)) return;
        var menuItem = menuItems.find(function(mi){ return mi.nom === saved.nom; });
        if (!menuItem || menuItem.cantidad === saved.cantidad) return;
        updated = true;
        mealData[cat] = {
          nom: saved.nom,
          cantidad: menuItem.cantidad,
          u: menuItem.u || saved.u,
          p: menuItem.p || 0,
          c: menuItem.c || 0,
          g: menuItem.g || 0,
          kcal: menuItem.kcal || 0
        };
      });
    });
  });
  if (updated) {
    save();
    // Also update BD with correct quantities
    if (_tk) {
      // Send full menuGuardado in correct format (exclude non-day keys)
      var menuToSave = {};
      Object.keys(ST.menuGuardado).forEach(function(k) {
        if (!isNaN(parseInt(k))) menuToSave[k] = ST.menuGuardado[k];
      });
      api('POST', '/api/entreno/menu-semanal', {menu_semanal: menuToSave}).catch(function(){});
    }
  }
}

function aplicarCantidadesPersonalizadas(planAlimentos) {
  if (!planAlimentos || !Object.keys(planAlimentos).length) return;
  var equivalencias = calcularEquivalencias(planAlimentos);
  // Replace MENU categories completely with plan categories (not just update)
  Object.keys(equivalencias).forEach(function(meal) {
    if (!MENU[meal]) MENU[meal] = {};
    // Remove categories not in plan (use all possible MENU keys)
    var planCats = Object.keys(equivalencias[meal]).filter(function(k){ return k !== 'nom'; });
    var allCats = Object.keys(MENU[meal]).filter(function(k){ return k !== 'nom'; });
    allCats.forEach(function(cat) {
      if (!planCats.includes(cat)) {
        delete MENU[meal][cat];
      }
    });
    // Apply plan categories
    Object.keys(equivalencias[meal]).forEach(function(cat) {
      if (cat === 'nom') return;
      MENU[meal][cat] = equivalencias[meal][cat];
    });
  });
  ST.menuPersonalizado = true;
}



// ── MODO AVIÓN / OFFLINE ──────────────────────────────────────────────────────

// Cola de peticiones pendientes cuando se está offline
var _pendingQueue = [];
try { _pendingQueue = JSON.parse(localStorage.getItem('ef_pending')||'[]'); } catch(e){}

function _savePendingQueue() {
  try { localStorage.setItem('ef_pending', JSON.stringify(_pendingQueue.slice(-50))); } catch(e){}
}

// Encolar petición para sincronizar cuando haya red
function queueRequest(method, path, body) {
  _pendingQueue.push({ method, path, body, ts: Date.now() });
  _savePendingQueue();
}

// Sincronizar cola cuando regresa la red
async function syncPendingQueue() {
  if (!_tk || !_pendingQueue.length) return;
  var toSync = _pendingQueue.slice();
  _pendingQueue = [];
  _savePendingQueue();
  var failed = [];
  for (var i = 0; i < toSync.length; i++) {
    var req = toSync[i];
    try {
      await api(req.method, req.path, req.body);
    } catch(e) {
      if (e.message === 'sin_conexion') {
        failed.push(req); // Volver a encolar si sigue sin red
      }
      // Si es otro error (ej. 409), descartar
    }
  }
  if (failed.length) {
    _pendingQueue = failed.concat(_pendingQueue);
    _savePendingQueue();
  } else if (toSync.length > 0) {
    toast('Datos sincronizados ✓', 'vd');
  }
}

// Banner de estado offline
function _updateOfflineBanner() {
  var existing = document.getElementById('offline-banner');
  if (!navigator.onLine) {
    if (!existing) {
      var b = document.createElement('div');
      b.id = 'offline-banner';
      b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;background:#e65c4a;color:#fff;text-align:center;font-size:12px;font-weight:600;padding:4px 8px;letter-spacing:.3px';
      b.textContent = '📵 Sin conexión — los cambios se guardarán en local';
      document.body.appendChild(b);
    }
  } else {
    if (existing) existing.remove();
  }
}

window.addEventListener('online', function() {
  _updateOfflineBanner();
  syncPendingQueue();
});
window.addEventListener('offline', function() {
  _updateOfflineBanner();
});

// Registrar Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/sw.js').then(function(reg) {
      console.log('[SW] Registrado:', reg.scope);
      // Escuchar updates
      reg.addEventListener('updatefound', function() {
        var newWorker = reg.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', function() {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[SW] Nueva versión disponible');
            }
          });
        }
      });
    }).catch(function(err) {
      console.warn('[SW] No se pudo registrar:', err);
    });
  });
}
