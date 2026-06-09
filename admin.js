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

// -- RISULTATI -------------------------------------------
// Punteggi fanta per evento (modificabili in un unico punto)
const SCORING = {
  golGiocatore: 3,   // ogni gol segnato (tutti i ruoli)
  assist: 1,         // ogni assist
  vittoria: 1,       // bonus vittoria (giocatori di movimento)
  sconfitta: -1,     // malus sconfitta (giocatori di movimento)
  portaInviolata: 1, // portiere in campo senza gol subiti
  golSubito: -1,     // ogni gol subito (portiere)
  ammonizione: -0.5, // cartellino giallo
  espulsione: -1,    // cartellino rosso
  autogol: -1,       // autorete
};

const RUOLO_LABEL = { P:'Portiere', D:'Difensore', C:'Centrocampista', A:'Attaccante' };

function populateRisultatiSelects() {
  const sel = document.getElementById('selGiornataRis');
  if (sel) {
    const prev = sel.value;
    sel.innerHTML = '<option value="">&mdash;</option>' +
      DB.giornate.filter(g => g.stato === 'chiusa').map(g => `<option value="${g.id}">Giornata ${g.numero}</option>`).join('');
    if (prev && sel.querySelector(`option[value="${prev}"]`)) sel.value = prev;
  }
  renderRisultatiSquadre();
}

// Costruisce un accordion: una scheda per squadra con esito + rosa completa.
function renderRisultatiSquadre() {
  const cont = document.getElementById('risultatiSquadreContainer');
  if (!cont) return;
  const gid = parseInt(document.getElementById('selGiornataRis').value);
  if (!gid) {
    cont.innerHTML = '<p style="color:#aaa">Seleziona una giornata per iniziare.</p>';
    return;
  }

  // Dati gia salvati per questa giornata (per pre-compilare)
  const detById = {};
  (DB.risultatiDettaglio || []).filter(r => r.giornata_id === gid).forEach(r => { detById[r.giocatore_id] = r; });

  cont.innerHTML = DB.squadre.map(sq => {
    const giocatori = DB.giocatori.filter(g => g.attivo && g.squadra_id === sq.id);
    const rows = giocatori.map(g => renderGiocatoreRow(g, detById[g.id])).join('') ||
      '<p style="color:#aaa;padding:8px 4px;">Nessun giocatore attivo per questa squadra.</p>';
    return `<div class="ris-squadra" id="ris-sq-${sq.id}" data-nome="${sq.nome.toLowerCase()}">
      <div class="ris-squadra-header" onclick="toggleRisSquadra(${sq.id})">
        <div class="ris-squadra-title">
          <span class="ris-squadra-toggle" id="ristoggle-${sq.id}">&#9654;</span>
          <span class="ris-squadra-nome">${sq.nome}</span>
          <span class="ris-squadra-count">${giocatori.length} giocatori</span>
          <span class="ris-squadra-incampo" id="riscount-${sq.id}"></span>
        </div>
        <div class="ris-squadra-esito" onclick="event.stopPropagation()">
          <label for="esito_sq_${sq.id}">Esito</label>
          <select id="esito_sq_${sq.id}" onchange="onEsitoChange(${sq.id})">
            <option value="">&mdash;</option>
            <option value="V">Vittoria</option>
            <option value="P">Pareggio</option>
            <option value="S">Sconfitta</option>
            <option value="NP">Non Partecipa</option>
          </select>
        </div>
      </div>
      <div class="ris-squadra-body" id="ris-body-${sq.id}">
        <div class="ris-bulk">
          <button type="button" class="btn btn-sm" style="background:var(--verde);color:#fff;border:none;" onclick="setTuttiInCampo(${sq.id},true)">Tutti in campo</button>
          <button type="button" class="btn btn-sm" style="background:var(--bianco);border:2px solid var(--grigio);" onclick="setTuttiInCampo(${sq.id},false)">Nessuno</button>
        </div>
        <div class="ris-giocatori">${rows}</div>
        <div class="ris-pi-preview" id="ris-pi-${sq.id}" style="display:none;"></div>
      </div>
    </div>`;
  }).join('');

  // Pre-imposta esiti salvati, apre le schede gia compilate, aggiorna anteprime
  DB.squadre.forEach(sq => {
    const detSq = (DB.risultatiDettaglio || []).find(r => {
      const gioc = giocatoreById(r.giocatore_id);
      return r.giornata_id === gid && gioc && gioc.squadra_id === sq.id && r.esitoSquadra;
    });
    if (detSq) {
      const selEs = document.getElementById('esito_sq_' + sq.id);
      if (selEs) selEs.value = detSq.esitoSquadra;
      openRisSquadra(sq.id);
    }
    aggiornaPortaInviolataSquadra(sq.id);
    aggiornaConteggioInCampo(sq.id);
  });
}

function renderGiocatoreRow(g, det) {
  const isP = g.ruolo === 'P';
  const haG = det ? !!det.haGiocato : false;
  const gol = det ? (det.gol || 0) : 0;
  const assist = det ? (det.assist || 0) : 0;
  const gs = det ? (det.golSubiti || 0) : 0;
  const amm = det ? !!det.ammonito : false;
  const esp = det ? !!det.espulso : false;
  const ag = det ? !!det.autogol : false;
  return `<div class="ris-gioc-row ${haG ? 'is-active' : ''}" id="ris-gioc-${g.id}" data-sq="${g.squadra_id}" data-ruolo="${g.ruolo}" data-nome="${g.nome.toLowerCase()}">
    <label class="ris-gioc-main">
      <input type="checkbox" id="rg_campo_${g.id}" ${haG ? 'checked' : ''} onchange="onGiocCampo(${g.id})" />
      <span class="ris-gioc-nome">${g.nome}</span>
      <span class="badge badge-${g.ruolo}">${RUOLO_LABEL[g.ruolo]}</span>
    </label>
    <div class="ris-gioc-eventi">
      <span class="ris-ev"><label>&#9917; Gol</label><input type="number" id="rg_gol_${g.id}" min="0" max="15" value="${gol}" /></span>
      <span class="ris-ev"><label>&#127921; Assist</label><input type="number" id="rg_assist_${g.id}" min="0" max="15" value="${assist}" /></span>
      ${isP ? `<span class="ris-ev"><label>&#129496; Gol subiti</label><input type="number" id="rg_gs_${g.id}" min="0" max="20" value="${gs}" onchange="aggiornaPortaInviolataSquadra(${g.squadra_id})" /></span>` : ''}
      <label class="ris-ev-check" title="Ammonizione"><input type="checkbox" id="rg_amm_${g.id}" ${amm ? 'checked' : ''} /> &#129000;</label>
      <label class="ris-ev-check" title="Espulsione"><input type="checkbox" id="rg_esp_${g.id}" ${esp ? 'checked' : ''} /> &#128997;</label>
      <label class="ris-ev-check" title="Autogol"><input type="checkbox" id="rg_ag_${g.id}" ${ag ? 'checked' : ''} /> AG</label>
    </div>
  </div>`;
}

function toggleRisSquadra(sqId) {
  const card = document.getElementById('ris-sq-' + sqId);
  if (!card) return;
  card.classList.toggle('open');
  const tg = document.getElementById('ristoggle-' + sqId);
  if (tg) tg.innerHTML = card.classList.contains('open') ? '&#9660;' : '&#9654;';
}

function openRisSquadra(sqId) {
  const card = document.getElementById('ris-sq-' + sqId);
  if (!card || card.classList.contains('open')) return;
  card.classList.add('open');
  const tg = document.getElementById('ristoggle-' + sqId);
  if (tg) tg.innerHTML = '&#9660;';
}

// Quando si sceglie un esito, apre automaticamente il menu della rosa
function onEsitoChange(sqId) {
  const v = document.getElementById('esito_sq_' + sqId)?.value;
  if (v) openRisSquadra(sqId);
}

function onGiocCampo(gId) {
  const row = document.getElementById('ris-gioc-' + gId);
  if (row) row.classList.toggle('is-active', !!document.getElementById('rg_campo_' + gId)?.checked);
  const sqId = parseInt(row?.getAttribute('data-sq'));
  if (sqId) { aggiornaPortaInviolataSquadra(sqId); aggiornaConteggioInCampo(sqId); }
}

function setTuttiInCampo(sqId, val) {
  DB.giocatori.filter(g => g.attivo && g.squadra_id === sqId).forEach(g => {
    const cb = document.getElementById('rg_campo_' + g.id);
    if (cb) cb.checked = val;
    const row = document.getElementById('ris-gioc-' + g.id);
    if (row) row.classList.toggle('is-active', val);
  });
  aggiornaPortaInviolataSquadra(sqId);
  aggiornaConteggioInCampo(sqId);
}

function aggiornaConteggioInCampo(sqId) {
  const el = document.getElementById('riscount-' + sqId);
  if (!el) return;
  const n = DB.giocatori.filter(g => g.attivo && g.squadra_id === sqId)
    .filter(g => document.getElementById('rg_campo_' + g.id)?.checked).length;
  el.textContent = n ? `${n} in campo` : '';
}

function aggiornaPortaInviolataSquadra(sqId) {
  const el = document.getElementById('ris-pi-' + sqId);
  if (!el) return;
  const portieri = DB.giocatori.filter(g => g.attivo && g.ruolo === 'P' && g.squadra_id === sqId);
  const inviolata = portieri.filter(g => {
    const campo = document.getElementById('rg_campo_' + g.id)?.checked;
    const gs = parseInt(document.getElementById('rg_gs_' + g.id)?.value) || 0;
    return campo && gs === 0;
  });
  if (!inviolata.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
  el.style.display = 'block';
  el.innerHTML = `<strong style="color:var(--verde);">&#129496; Porta inviolata (+${SCORING.portaInviolata}):</strong> ${inviolata.map(g => g.nome).join(', ')}`;
}

function filtraRisSquadre() {
  const q = (document.getElementById('searchRisSquadra')?.value || '').toLowerCase().trim();
  document.querySelectorAll('.ris-squadra').forEach(card => {
    const nome = card.getAttribute('data-nome') || '';
    let visibleRows = 0;
    card.querySelectorAll('.ris-gioc-row').forEach(row => {
      const match = !q || nome.includes(q) || (row.getAttribute('data-nome') || '').includes(q);
      row.style.display = match ? '' : 'none';
      if (match) visibleRows++;
    });
    const squadraMatch = !q || nome.includes(q);
    card.style.display = (squadraMatch || visibleRows > 0) ? '' : 'none';
  });
}

function salvaRisultati() {
  const gid = parseInt(document.getElementById('selGiornataRis').value);
  if (!gid) { showAlert('risultatiAlert', 'Seleziona una giornata.', 'error'); return; }

  const g = DB.giornate.find(x => x.id === gid);
  if (!g) { showAlert('risultatiAlert', 'Giornata non trovata.', 'error'); return; }

  // Rimuovi vecchi risultati per questa giornata
  DB.risultati = DB.risultati.filter(r => r.giornata_id !== gid);
  DB.punteggioGiornata = DB.punteggioGiornata.filter(p => p.giornata_id !== gid);
  DB.risultatiDettaglio = (DB.risultatiDettaglio || []).filter(r => r.giornata_id !== gid);

  // Salva dettaglio per ogni giocatore attivo, squadra per squadra
  DB.giocatori.filter(gioc => gioc.attivo).forEach(gioc => {
    const esito = document.getElementById('esito_sq_' + gioc.squadra_id)?.value || '';
    const haGiocato = !!document.getElementById('rg_campo_' + gioc.id)?.checked;
    const gol = parseInt(document.getElementById('rg_gol_' + gioc.id)?.value) || 0;
    const assist = parseInt(document.getElementById('rg_assist_' + gioc.id)?.value) || 0;
    const golSubiti = gioc.ruolo === 'P' ? (parseInt(document.getElementById('rg_gs_' + gioc.id)?.value) || 0) : 0;
    const ammonito = !!document.getElementById('rg_amm_' + gioc.id)?.checked;
    const espulso = !!document.getElementById('rg_esp_' + gioc.id)?.checked;
    const autogol = !!document.getElementById('rg_ag_' + gioc.id)?.checked;

    let puntiAssegnati = 0;
    let portaInviolata = false;

    if (haGiocato && esito !== '' && esito !== 'NP') {
      if (gioc.ruolo === 'P') {
        portaInviolata = golSubiti === 0;
        if (portaInviolata) puntiAssegnati += SCORING.portaInviolata;
        puntiAssegnati += golSubiti * SCORING.golSubito;
      } else {
        if (esito === 'V') puntiAssegnati += SCORING.vittoria;
        else if (esito === 'S') puntiAssegnati += SCORING.sconfitta;
      }
      puntiAssegnati += gol * SCORING.golGiocatore;
      puntiAssegnati += assist * SCORING.assist;
      if (ammonito) puntiAssegnati += SCORING.ammonizione;
      if (espulso) puntiAssegnati += SCORING.espulsione;
      if (autogol) puntiAssegnati += SCORING.autogol;
    }

    DB.risultatiDettaglio.push({
      giornata_id: gid,
      giocatore_id: gioc.id,
      haGiocato,
      gol,
      assist,
      golSubiti,
      portaInviolata,
      ammonito,
      espulso,
      autogol,
      esitoSquadra: esito,
      puntiAssegnati
    });
  });

  // Calcola punteggio per ogni utente con formazione in questa giornata
  const formazioniGiornata = DB.formazioni.filter(f => f.giornata_id === gid);
  formazioniGiornata.forEach(f => {
    const ids = [f.portiere_id, f.difensore_id, f.centrocampista_id, f.attaccante_id];
    let totale = 0;
    ids.forEach(pid => {
      const det = DB.risultatiDettaglio.find(r => r.giornata_id === gid && r.giocatore_id === pid);
      if (det) totale += det.puntiAssegnati;
    });
    DB.punteggioGiornata.push({ utente_id: f.utente_id, giornata_id: gid, punti: totale });
  });

  saveToStorage();
  showAlert('risultatiAlert', `&#9989; Risultati salvati! Punteggi calcolati per ${formazioniGiornata.length} formazioni.`, 'success');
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

