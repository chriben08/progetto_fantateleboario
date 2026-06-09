//  REDAZIONE
// ════════════════════════════════════════════════════════
function initRedazione() {
  if (!document.getElementById('redazioneLogin')) return;
  if (SESSION.redazione) {
    document.getElementById('redazioneLogin').classList.add('hidden');
    document.getElementById('redazionePannello').classList.remove('hidden');
    renderGiornateAdmin();
    populateRisultatiSelects();
    renderAdminGiocatori();
    renderAdminUtenti();
    populateAgSquadre();
  } else {
    document.getElementById('redazioneLogin').classList.remove('hidden');
    document.getElementById('redazionePannello').classList.add('hidden');
  }
}

function loginRedazione() {
  const u = document.getElementById('redUsername').value.trim();
  const p = document.getElementById('redPassword').value;
  if (u === REDAZIONE_CREDS.username && p === REDAZIONE_CREDS.password) {
    SESSION.redazione = true;
    saveToStorage();
    initRedazione();
  } else {
    showAlert('redLoginAlert','Credenziali errate.','error');
  }
}

function logoutRedazione() {
  SESSION.redazione = false;
  saveToStorage();
  initRedazione();
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab').forEach(b => b.classList.toggle('active', b.getAttribute('onclick').includes(`'${tab}'`)));
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.toggle('active', p.id === 'apanel-'+tab));
}

// ── GIORNATE ADMIN ───────────────────────────────────────
function apriGiornata() {
  if (giornataAttiva()) { alert('C\'è già una giornata aperta. Chiudila prima.'); return; }
  const num = DB.giornate.length + 1;
  DB.giornate.push({ id: DB.nextId.giornata++, numero: num, data_apertura: Date.now(), data_chiusura: null, stato: 'aperta' });
  saveToStorage();
  renderGiornateAdmin();
  aggiornaStatusGiornata();
}

function chiudiGiornata() {
  const g = giornataAttiva();
  if (!g) { alert('Nessuna giornata aperta.'); return; }
  if (!confirm(`Chiudere la giornata ${g.numero}?`)) return;
  g.stato = 'chiusa';
  g.data_chiusura = Date.now();
  saveToStorage();
  renderGiornateAdmin();
  aggiornaStatusGiornata();
  populateRisultatiSelects();
  initFormazione();
}

function pubblicaClassifica() {
  const g = DB.giornate.find(x => x.stato==='chiusa');
  if (!g) { alert('Nessuna giornata chiusa da pubblicare. Prima inserisci i risultati e chiudi la giornata.'); return; }
  g.stato = 'pubblicata';
  // Aggiorna punti totali utenti
  DB.utenti.forEach(u => {
    u.punti_totali = DB.punteggioGiornata.filter(x => x.utente_id===u.id).reduce((s,x)=>s+x.punti,0);
  });
  saveToStorage();
  alert(`Classifica giornata ${g.numero} pubblicata!`);
  renderGiornateAdmin();
  aggiornaSelectGiornateClass();
}

function renderGiornateAdmin() {
  const info = document.getElementById('giornataAdminInfo');
  const g = giornataAttiva();
  info.innerHTML = g ? `Giornata <strong>${g.numero}</strong> aperta dal ${fmtDate(g.data_apertura)}.`
                      : `Nessuna giornata attiva. Usa <em>Apri Nuova Giornata</em> per iniziare.`;

  document.getElementById('giornateList').innerHTML = [...DB.giornate].reverse().map(g => {
    const chipClass = g.stato==='aperta'?'chip-open':g.stato==='chiusa'?'chip-closed':'';
    const chipLabel = {aperta:'Aperta',chiusa:'Chiusa',pubblicata:'Pubblicata'}[g.stato];
    return `<div class="player-item">
      <div><div class="player-name">Giornata ${g.numero}</div>
      <div class="player-meta">Apertura: ${fmtDate(g.data_apertura)} | Chiusura: ${g.data_chiusura?fmtDate(g.data_chiusura):'—'}</div></div>
      <span class="chip ${chipClass}" style="font-size:0.78rem;">${chipLabel}</span>
    </div>`;
  }).join('') || '<p style="color:#aaa">Nessuna giornata creata.</p>';
}

// ── RISULTATI ────────────────────────────────────────────
function populateRisultatiSelects() {
  const sel = document.getElementById('selGiornataRis');
  sel.innerHTML = '<option value="">—</option>' +
    DB.giornate.filter(g => g.stato==='chiusa').map(g => `<option value="${g.id}">Giornata ${g.numero}</option>`).join('');

  // Esiti squadre
  const tbody = document.getElementById('esitiBody');
  tbody.innerHTML = DB.squadre.map(s =>
    `<tr><td><strong>${s.nome}</strong></td><td>
      <select id="esito_sq_${s.id}">
        <option value="">—</option>
        <option value="V">Vittoria</option>
        <option value="P">Pareggio</option>
        <option value="S">Sconfitta</option>
        <option value="NP">Non Partecipa</option>
      </select>
    </td></tr>`
  ).join('');

  // Lista giocatori in campo (tutti attivi, con checkbox)
  renderGiocatoriCampoList('');
}

let _giocatoriCampoChecked = new Set(); // IDs giocatori spuntati come "in campo"

function renderGiocatoriCampoList(q) {
  const el = document.getElementById('giocatoriCampoList');
  if (!el) return;
  const lista = DB.giocatori.filter(g => {
    if (!g.attivo) return false;
    const sq = squadraById(g.squadra_id);
    return !q || g.nome.toLowerCase().includes(q) || (sq && sq.nome.toLowerCase().includes(q));
  });
  const ruoloLabel = {P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante'};
  el.innerHTML = lista.map(g => {
    const sq = squadraById(g.squadra_id);
    const checked = _giocatoriCampoChecked.has(g.id) ? 'checked' : '';
    return `<label class="check-label" style="padding:6px 8px;border-radius:8px;transition:background 0.1s;" onmouseover="this.style.background='#f0f9eb'" onmouseout="this.style.background=''">
      <input type="checkbox" value="${g.id}" ${checked} onchange="toggleGiocatoreCampo(${g.id},this.checked)" style="width:16px;height:16px;accent-color:var(--verde3);" />
      <span style="flex:1">${g.nome}</span>
      <span style="color:#888;font-size:0.78rem;">${sq?sq.nome:''}</span>
      <span class="badge badge-${g.ruolo}" style="font-size:0.7rem;">${ruoloLabel[g.ruolo]}</span>
    </label>`;
  }).join('');
  aggiornaPortaInviolataPreview();
}

function toggleGiocatoreCampo(id, val) {
  if (val) _giocatoriCampoChecked.add(id);
  else _giocatoriCampoChecked.delete(id);
  aggiornaPortaInviolataPreview();
  aggiornaSelectEventi();
}

function selezionaTuttiGiocatori(val) {
  DB.giocatori.filter(g => g.attivo).forEach(g => {
    if (val) _giocatoriCampoChecked.add(g.id);
    else _giocatoriCampoChecked.delete(g.id);
  });
  renderGiocatoriCampoList(document.getElementById('searchGiocatoriCampo')?.value?.toLowerCase() || '');
  aggiornaSelectEventi();
}

function filtraGiocatoriCampo() {
  const q = document.getElementById('searchGiocatoriCampo').value.toLowerCase();
  renderGiocatoriCampoList(q);
}

function aggiornaPortaInviolataPreview() {
  // Portieri in campo che NON hanno gol subiti inseriti
  const golSubitiIds = new Set();
  for (let i = 1; i <= eventCounters.golsubiti; i++) {
    const gEl = document.getElementById(`golsubiti_entry_${i}`);
    if (!gEl) continue;
    const pid = parseInt(document.getElementById(`gs_gioc_${i}`)?.value) || 0;
    if (pid) golSubitiIds.add(pid);
  }
  const portaInvPortieri = DB.giocatori.filter(g =>
    g.attivo && g.ruolo === 'P' &&
    _giocatoriCampoChecked.has(g.id) &&
    !golSubitiIds.has(g.id)
  );
  const preview = document.getElementById('portaInviolataPreview');
  const list = document.getElementById('portaInviolataList');
  if (!portaInvPortieri.length) {
    preview.style.display = 'none'; return;
  }
  preview.style.display = 'block';
  list.innerHTML = portaInvPortieri.map(g => {
    const sq = squadraById(g.squadra_id);
    return `✅ ${g.nome} (${sq?sq.nome:''})`;
  }).join('<br>');
}

let eventCounters = {gol:0, golsubiti:0, esp:0, autogol:0};

function allPlayersSelectOptions() {
  // Solo giocatori che hanno la spunta "in campo"
  const inCampo = DB.giocatori.filter(g => g.attivo && _giocatoriCampoChecked.has(g.id));
  if (!inCampo.length) {
    // fallback: se nessuno è ancora stato spuntato mostra tutti (utile al primo caricamento)
    return DB.giocatori.filter(g=>g.attivo).map(g => {
      const sq = squadraById(g.squadra_id);
      return `<option value="${g.id}">${g.nome} (${sq?sq.nome:''}) — ${g.ruolo}</option>`;
    }).join('');
  }
  return inCampo.map(g => {
    const sq = squadraById(g.squadra_id);
    return `<option value="${g.id}">${g.nome} (${sq?sq.nome:''}) — ${g.ruolo}</option>`;
  }).join('');
}

function porteriSelectOptions() {
  // Solo portieri in campo
  const inCampo = DB.giocatori.filter(g => g.attivo && g.ruolo==='P' && _giocatoriCampoChecked.has(g.id));
  if (!inCampo.length) {
    return DB.giocatori.filter(g=>g.attivo&&g.ruolo==='P').map(g => {
      const sq = squadraById(g.squadra_id);
      return `<option value="${g.id}">${g.nome} (${sq?sq.nome:''})</option>`;
    }).join('');
  }
  return inCampo.map(g => {
    const sq = squadraById(g.squadra_id);
    return `<option value="${g.id}">${g.nome} (${sq?sq.nome:''})</option>`;
  }).join('');
}

// Aggiorna le select degli eventi già aperti dopo cambio checkbox
function aggiornaSelectEventi() {
  // Gol
  for (let i=1; i<=eventCounters.gol; i++) {
    const sel = document.getElementById(`gol_gioc_${i}`);
    if (sel) { const v=sel.value; sel.innerHTML=`<option value="">— Giocatore —</option>${allPlayersSelectOptions()}`; sel.value=v; }
  }
  // Gol subiti
  for (let i=1; i<=eventCounters.golsubiti; i++) {
    const sel = document.getElementById(`gs_gioc_${i}`);
    if (sel) { const v=sel.value; sel.innerHTML=`<option value="">— Portiere —</option>${porteriSelectOptions()}`; sel.value=v; }
  }
  // Espulsi
  for (let i=1; i<=eventCounters.esp; i++) {
    const sel = document.getElementById(`esp_gioc_${i}`);
    if (sel) { const v=sel.value; sel.innerHTML=`<option value="">— Giocatore —</option>${allPlayersSelectOptions()}`; sel.value=v; }
  }
  // Autogol
  for (let i=1; i<=eventCounters.autogol; i++) {
    const sel = document.getElementById(`ag_gioc_${i}`);
    if (sel) { const v=sel.value; sel.innerHTML=`<option value="">— Giocatore —</option>${allPlayersSelectOptions()}`; sel.value=v; }
  }
}

function addEventEntry(tipo) {
  const n = ++eventCounters[tipo];
  const containerId = {gol:'golEntries',golsubiti:'golSubitiEntries',esp:'espulsiEntries',autogol:'autogolEntries'}[tipo];
  const div = document.createElement('div');
  div.className = 'event-entry';
  div.id = `${tipo}_entry_${n}`;

  if (tipo === 'gol') {
    div.innerHTML = `<select id="gol_gioc_${n}" style="flex:2"><option value="">— Giocatore —</option>${allPlayersSelectOptions()}</select>
      <input type="number" id="gol_num_${n}" value="1" min="1" max="10" style="width:70px;" title="Numero gol">
      <button type="button" class="btn btn-danger btn-sm" onclick="document.getElementById('gol_entry_${n}').remove()">✕</button>`;
  } else if (tipo === 'golsubiti') {
    div.innerHTML = `<select id="gs_gioc_${n}" style="flex:2" onchange="aggiornaPortaInviolataPreview()"><option value="">— Portiere —</option>${porteriSelectOptions()}</select>
      <input type="number" id="gs_num_${n}" value="1" min="1" max="20" style="width:70px;" title="Gol subiti">
      <button type="button" class="btn btn-danger btn-sm" onclick="document.getElementById('golsubiti_entry_${n}').remove();aggiornaPortaInviolataPreview()">✕</button>`;
  } else if (tipo === 'esp') {
    div.innerHTML = `<select id="esp_gioc_${n}" style="flex:2"><option value="">— Giocatore —</option>${allPlayersSelectOptions()}</select>
      <button type="button" class="btn btn-danger btn-sm" onclick="document.getElementById('esp_entry_${n}').remove()">✕</button>`;
  } else if (tipo === 'autogol') {
    div.innerHTML = `<select id="ag_gioc_${n}" style="flex:2"><option value="">— Giocatore —</option>${allPlayersSelectOptions()}</select>
      <button type="button" class="btn btn-danger btn-sm" onclick="document.getElementById('autogol_entry_${n}').remove()">✕</button>`;
  }

  document.getElementById(containerId).appendChild(div);
}

function salvaRisultati() {
  const gid = parseInt(document.getElementById('selGiornataRis').value);
  if (!gid) { showAlert('risultatiAlert','Seleziona una giornata.','error'); return; }

  const g = DB.giornate.find(x => x.id === gid);
  if (!g) { showAlert('risultatiAlert','Giornata non trovata.','error'); return; }

  // Raccoglie esiti squadre
  const esitiSquadre = {};
  DB.squadre.forEach(s => {
    esitiSquadre[s.id] = document.getElementById(`esito_sq_${s.id}`)?.value || '';
  });

  // Raccoglie gol
  const golMap = {};
  for (let i=1; i<=eventCounters.gol; i++) {
    const gEl = document.getElementById(`gol_entry_${i}`);
    if (!gEl) continue;
    const gid2 = parseInt(document.getElementById(`gol_gioc_${i}`)?.value)||0;
    const gnum = parseInt(document.getElementById(`gol_num_${i}`)?.value)||1;
    if (gid2) golMap[gid2] = (golMap[gid2]||0) + gnum;
  }

  // Gol subiti portieri
  const golSubitiMap = {};
  for (let i=1; i<=eventCounters.golsubiti; i++) {
    const gEl = document.getElementById(`golsubiti_entry_${i}`);
    if (!gEl) continue;
    const pid = parseInt(document.getElementById(`gs_gioc_${i}`)?.value)||0;
    const gnum = parseInt(document.getElementById(`gs_num_${i}`)?.value)||1;
    if (pid) golSubitiMap[pid] = (golSubitiMap[pid]||0) + gnum;
  }

  // Espulsi
  const espSet = new Set();
  for (let i=1; i<=eventCounters.esp; i++) {
    const gEl = document.getElementById(`esp_entry_${i}`);
    if (!gEl) continue;
    const pid = parseInt(document.getElementById(`esp_gioc_${i}`)?.value)||0;
    if (pid) espSet.add(pid);
  }

  // Autogol
  const autogolSet = new Set();
  for (let i=1; i<=eventCounters.autogol; i++) {
    const gEl = document.getElementById(`autogol_entry_${i}`);
    if (!gEl) continue;
    const pid = parseInt(document.getElementById(`ag_gioc_${i}`)?.value)||0;
    if (pid) autogolSet.add(pid);
  }

  // Rimuovi vecchi risultati per questa giornata
  DB.risultati = DB.risultati.filter(r => r.giornata_id !== gid);
  DB.punteggioGiornata = DB.punteggioGiornata.filter(p => p.giornata_id !== gid);
  DB.risultatiDettaglio = (DB.risultatiDettaglio || []).filter(r => r.giornata_id !== gid);

  // Salva dettaglio per ogni giocatore attivo
  DB.giocatori.filter(g => g.attivo).forEach(gioc => {
    const haGiocato = _giocatoriCampoChecked.has(gioc.id);
    const esito = esitiSquadre[gioc.squadra_id] || '';
    let puntiAssegnati = 0;
    let portaInviolata = false;

    if (haGiocato && esito !== '' && esito !== 'NP') {
      if (gioc.ruolo === 'P') {
        const gs = golSubitiMap[gioc.id] || 0;
        portaInviolata = gs === 0;
        if (portaInviolata) puntiAssegnati += 1;
        puntiAssegnati -= gs;
      } else {
        if (esito === 'V') puntiAssegnati += 1;
        else if (esito === 'S') puntiAssegnati -= 1;
      }
      puntiAssegnati += (golMap[gioc.id] || 0) * 3;
      if (espSet.has(gioc.id)) puntiAssegnati -= 1;
      if (autogolSet.has(gioc.id)) puntiAssegnati -= 1;
    }

    DB.risultatiDettaglio.push({
      giornata_id: gid,
      giocatore_id: gioc.id,
      haGiocato,
      gol: golMap[gioc.id] || 0,
      golSubiti: golSubitiMap[gioc.id] || 0,
      portaInviolata,
      espulso: espSet.has(gioc.id),
      autogol: autogolSet.has(gioc.id),
      esitoSquadra: esito,
      puntiAssegnati
    });
  });

  // Calcola punteggio per ogni utente con formazione in questa giornata
  const formazioniGiornata = DB.formazioni.filter(f => f.giornata_id === gid);

  formazioniGiornata.forEach(f => {
    const ids = [f.portiere_id, f.difensore_id, f.centrocampista_id, f.attaccante_id];
    let totale = 0;
    ids.forEach(gid3 => {
      const det = DB.risultatiDettaglio.find(r => r.giornata_id === gid && r.giocatore_id === gid3);
      if (det) totale += det.puntiAssegnati;
    });
    DB.punteggioGiornata.push({ utente_id: f.utente_id, giornata_id: gid, punti: totale });
  });

  saveToStorage();
  showAlert('risultatiAlert', `✅ Risultati salvati! Punteggi calcolati per ${formazioniGiornata.length} formazioni.`, 'success');
  // Reset giocatori in campo per la prossima sessione
  _giocatoriCampoChecked.clear();
  renderGiocatoriCampoList('');
}

// ── GESTIONE GIOCATORI ADMIN ─────────────────────────────
function populateAgSquadre() {
  const sel = document.getElementById('agSquadra');
  sel.innerHTML = '<option value="">—</option>' +
    DB.squadre.map(s => `<option value="${s.id}">${s.nome}</option>`).join('');
}

function aggiungiGiocatore() {
  const nome   = document.getElementById('agNome').value.trim();
  const cog    = document.getElementById('agCognome').value.trim();
  const sqId   = parseInt(document.getElementById('agSquadra').value)||0;
  const ruolo  = document.getElementById('agRuolo').value;
  if (!nome||!cog||!sqId||!ruolo) { showAlert('adminGiocAlert','Compila tutti i campi.','error'); return; }
  const maxId = Math.max(...DB.giocatori.map(g=>g.id), 0);
  DB.giocatori.push({id:maxId+1, nome:`${cog} ${nome}`.trim(), squadra_id:sqId, ruolo, attivo:true});
  saveToStorage();
  document.getElementById('agNome').value='';
  document.getElementById('agCognome').value='';
  showAlert('adminGiocAlert','Giocatore aggiunto.','success');
  renderAdminGiocatori();
}

function toggleGiocatore(id) {
  const g = giocatoreById(id);
  if (g) { g.attivo = !g.attivo; saveToStorage(); renderAdminGiocatori(); }
}

function renderAdminGiocatori() {
  const q = (document.getElementById('adminSearchG')?.value||'').toLowerCase();
  const el = document.getElementById('adminGiocList');
  const lista = DB.giocatori.filter(g => {
    const sq = squadraById(g.squadra_id);
    return !q || g.nome.toLowerCase().includes(q) || (sq && sq.nome.toLowerCase().includes(q));
  });
  el.innerHTML = lista.map(g => {
    const sq = squadraById(g.squadra_id);
    return `<div class="player-item" style="${!g.attivo?'opacity:0.4;':''}" >
      <div style="flex:1">
        <div class="player-name">${g.nome}</div>
        <div class="player-meta">${sq?sq.nome:''} — <span class="badge badge-${g.ruolo}">${g.ruolo}</span></div>
      </div>
      <button class="btn btn-sm" style="background:${g.attivo?'#f8d7da;color:#721c24':'#d4edda;color:#155724'};border:none;" onclick="toggleGiocatore(${g.id})">${g.attivo?'Disattiva':'Riattiva'}</button>
    </div>`;
  }).join('') || '<p style="color:#aaa">Nessun risultato.</p>';
}

// ── TERMINA STAGIONE ────────────────────────────────────
function terminaStagione() {
  if (!confirm('⚠️ ATTENZIONE: questa operazione termina la stagione.\n\nVerranno cancellati:\nâ€¢ Tutte le giornate\nâ€¢ Tutte le formazioni\nâ€¢ Tutti i risultati e punteggi\nâ€¢ I punti totali degli utenti verranno azzerati\n\nGli utenti e i giocatori resteranno intatti.\n\nContinuare?')) return;
  if (!confirm('Sei sicuro? L\'operazione è irreversibile.')) return;

  const classificaFinale = [...DB.utenti]
    .sort((a,b) => b.punti_totali - a.punti_totali)
    .map((u,i) => `${i+1}. ${u.nickname} (${u.nome_squadra}) — ${u.punti_totali.toFixed(1)} pt`)
    .join('\n');

  DB.giornate            = [];
  DB.formazioni          = [];
  DB.risultati           = [];
  DB.risultatiDettaglio  = [];
  DB.punteggioGiornata   = [];
  DB.nextId.giornata     = 1;
  DB.nextId.formazione   = 1;
  DB.utenti.forEach(u => { u.punti_totali = 0; });

  saveToStorage();
  renderGiornateAdmin();
  aggiornaStatusGiornata();
  aggiornaClassifica();
  renderAdminUtenti();
  const alert2 = document.getElementById('adminStagioneAlert');
  if (alert2) {
    alert2.className = 'alert alert-success';
    alert2.innerHTML = `✅ Stagione terminata con successo!<br><pre style="font-size:0.8rem;margin-top:8px;white-space:pre-wrap;">${classificaFinale}</pre>`;
    alert2.classList.remove('hidden');
  }
}

function renderAdminUtenti() {
  const el = document.getElementById('adminUtentiList');
  if (!DB.utenti.length) { el.innerHTML = '<p style="color:#aaa">Nessun utente registrato.</p>'; return; }
  el.innerHTML = DB.utenti.map(u =>
    `<div class="player-item">
      ${avatarSVG('avatar-sm')}
      <div style="flex:1">
        <div class="player-name">${u.nickname}</div>
        <div class="player-meta">${u.nome} ${u.cognome} — ${u.email} — ${u.comune||'—'}</div>
      </div>
      <strong style="color:var(--verde)">${u.punti_totali.toFixed(1)} pt</strong>
      <button class="btn btn-danger btn-sm" onclick="rimuoviUtente(${u.id})">Rimuovi</button>
    </div>`
  ).join('');
}

function rimuoviUtente(id) {
  const u = DB.utenti.find(x => x.id === id);
  if (!u) return;
  if (!confirm(`Rimuovere definitivamente ${u.nickname} (${u.nome_squadra})?\n\nVerranno eliminate anche le sue formazioni e i punteggi collegati.`)) return;

  DB.utenti = DB.utenti.filter(x => x.id !== id);
  DB.formazioni = DB.formazioni.filter(f => f.utente_id !== id);
  DB.punteggioGiornata = DB.punteggioGiornata.filter(p => p.utente_id !== id);
  DB.risultati = (DB.risultati || []).filter(r => r.utente_id !== id);

  if (SESSION.utente && SESSION.utente.id === id) {
    SESSION.utente = null;
  }

  DB.utenti.forEach(utente => {
    utente.punti_totali = DB.punteggioGiornata
      .filter(p => p.utente_id === utente.id)
      .reduce((tot, p) => tot + p.punti, 0);
  });

  saveToStorage();
  renderAdminUtenti();
  renderUtenti();
  aggiornaClassifica();
}

// ════════════════════════════════════════════════════════

