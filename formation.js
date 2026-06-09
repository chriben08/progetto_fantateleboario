//  FORMAZIONE
// ════════════════════════════════════════════════════════
const RUOLI = ['P','D','C','A'];
let formazionePicks = {P:null, D:null, C:null, A:null};

function initFormazione() {
  if (!document.getElementById('formazioneForm')) return;
  // Mostra utente loggato (o placeholder se nessuno)
  const infoEl      = document.getElementById('utenteLoggedInfo');
  const lockLogin   = document.getElementById('formazioneLockLogin');
  const lockMsg     = document.getElementById('formazioneLockMsg');
  const form        = document.getElementById('formazioneForm');

  const g = giornataAttiva();

  // Blocco: non loggato
  if (!SESSION.utente) {
    infoEl.textContent = '— nessun account —';
    lockLogin.classList.remove('hidden');
    form.style.opacity      = '0.5';
    form.style.pointerEvents = 'none';
  } else {
    infoEl.textContent = `${SESSION.utente.nickname} — ${SESSION.utente.nome_squadra}`;
    lockLogin.classList.add('hidden');
  }

  // Blocco: giornata non aperta
  if (!g) {
    lockMsg.classList.remove('hidden');
    form.style.opacity      = '0.5';
    form.style.pointerEvents = 'none';
  } else if (SESSION.utente) {
    lockMsg.classList.add('hidden');
    form.style.opacity      = '1';
    form.style.pointerEvents = 'auto';
  }

  // Build searchable selects
  RUOLI.forEach(ruolo => {
    const container = document.getElementById('ss-' + ruolo);
    container.innerHTML = '';
    buildSearchableSelect('ss-' + ruolo, giocatoriByRuolo(ruolo), ruolo, (id) => {
      formazionePicks[ruolo] = id;
      aggiornaRoleCard(ruolo);
    });
  });

  // Preload existing formation if any
  if (SESSION.utente && g) {
    const existing = DB.formazioni.find(f => f.utente_id === SESSION.utente.id && f.giornata_id === g.id);
    if (existing) {
      ['P','D','C','A'].forEach(r => {
        const fid = r==='P'?existing.portiere_id:r==='D'?existing.difensore_id:r==='C'?existing.centrocampista_id:existing.attaccante_id;
        if (fid) {
          formazionePicks[r] = fid;
          document.getElementById('ss-'+r)._setValue(fid);
          aggiornaRoleCard(r);
        }
      });
      document.getElementById('formazioneSaveTime').textContent = `Ultimo salvataggio: ${fmtDate(existing.timestamp_ultimo)}`;
    }
  }
}

function aggiornaRoleCard(ruolo) {
  const id = formazionePicks[ruolo];
  const nameEl = document.getElementById('sel-'+ruolo);
  const teamEl = document.getElementById('selt-'+ruolo);
  const avEl   = document.getElementById('av-'+ruolo);
  const card   = document.getElementById('card-'+ruolo);

  if (!id) {
    nameEl.textContent = '—';
    teamEl.textContent = '';
    avEl.innerHTML = `<div class="avatar-svg avatar-lg" style="opacity:0.3;">${avatarSVG('avatar-lg').replace(/<\/?div[^>]*>/g,'')}</div>`;
    card.classList.remove('selected');
    return;
  }
  const g  = giocatoreById(id);
  const sq = squadraById(g.squadra_id);
  nameEl.textContent = g.nome;
  teamEl.textContent = sq ? sq.nome : '';
  avEl.innerHTML = avatarSVG('avatar-lg');
  card.classList.add('selected');
}

function salvaFormazione() {
  if (!SESSION.utente) {
    showAlert('formazioneAlert','Devi effettuare l\'accesso per salvare la formazione.','error'); return;
  }
  const utenteId = SESSION.utente.id;
  const g = giornataAttiva();
  if (!g) { showAlert('formazioneAlert','Nessuna giornata aperta al momento.','error'); return; }

  const picks = formazionePicks;
  if (!picks.P||!picks.D||!picks.C||!picks.A) {
    showAlert('formazioneAlert','Seleziona tutti e 4 i giocatori (uno per ruolo).','error'); return;
  }

  const ids = [picks.P, picks.D, picks.C, picks.A];
  const squadre = ids.map(id => giocatoreById(id).squadra_id);
  if (new Set(squadre).size < 4) {
    showAlert('formazioneAlert','Non puoi schierare due giocatori della stessa squadra!','error'); return;
  }

  const now = Date.now();
  const idx = DB.formazioni.findIndex(f => f.utente_id === utenteId && f.giornata_id === g.id);
  if (idx !== -1) {
    DB.formazioni[idx].portiere_id = picks.P;
    DB.formazioni[idx].difensore_id = picks.D;
    DB.formazioni[idx].centrocampista_id = picks.C;
    DB.formazioni[idx].attaccante_id = picks.A;
    DB.formazioni[idx].timestamp_ultimo = now;
  } else {
    DB.formazioni.push({
      id: DB.nextId.formazione++, utente_id: utenteId, giornata_id: g.id,
      portiere_id: picks.P, difensore_id: picks.D, centrocampista_id: picks.C, attaccante_id: picks.A,
      timestamp_primo: now, timestamp_ultimo: now
    });
  }

  const saveStr = `Ultimo salvataggio: ${fmtDate(now)}`;
  saveToStorage();
  document.getElementById('formazioneSaveTime').textContent = saveStr;
  showAlert('formazioneAlert', `✅ Rosa salvata! ${saveStr}`, 'success');
}

// ════════════════════════════════════════════════════════


