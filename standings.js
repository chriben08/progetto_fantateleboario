//  CLASSIFICA
// ════════════════════════════════════════════════════════
function switchClassTab(tab) {
  document.querySelectorAll('.class-tab').forEach((b,i) => b.classList.toggle('active', (i===0&&tab==='generale')||(i===1&&tab==='giornata')));
  document.getElementById('classpanel-generale').classList.toggle('active', tab==='generale');
  document.getElementById('classpanel-giornata').classList.toggle('active', tab==='giornata');
  if (tab === 'giornata') renderClassificaGiornata();
}

function aggiornaClassifica() {
  const body = document.getElementById('classificaGeneraleBody');
  if (!body) return;
  if (!DB.utenti.length) { body.innerHTML = '<tr><td colspan="4" style="color:#aaa;padding:20px">Nessun partecipante.</td></tr>'; return; }
  const sorted = [...DB.utenti].sort((a,b) => b.punti_totali - a.punti_totali || a.nickname.localeCompare(b.nickname));
  body.innerHTML = sorted.map((u,i) => {
    const pos = i+1;
    const badge = pos<=3 ? `<span class="pos-badge pos-${pos}">${pos}</span>` : pos;
    return `<tr><td>${badge}</td><td><strong>${u.nickname}</strong></td><td style="color:#777">${u.nome_squadra}</td><td><strong>${u.punti_totali.toFixed(1)}</strong></td></tr>`;
  }).join('');
}

function aggiornaSelectGiornateClass() {
  const sel = document.getElementById('classGiornataSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">—</option>' +
    DB.giornate.filter(g => g.stato==='pubblicata').map(g => `<option value="${g.id}">Giornata ${g.numero}</option>`).join('');
}

function renderClassificaGiornata() {
  if (!document.getElementById('classificaGiornataBody')) return;
  const gid = parseInt(document.getElementById('classGiornataSelect').value) || 0;
  const body = document.getElementById('classificaGiornataBody');
  if (!gid) { body.innerHTML = '<tr><td colspan="4" style="color:#aaa;padding:20px">Seleziona una giornata pubblicata.</td></tr>'; return; }

  const scores = DB.punteggioGiornata.filter(x => x.giornata_id === gid);
  if (!scores.length) { body.innerHTML = '<tr><td colspan="4" style="color:#aaa;padding:20px">Nessun punteggio per questa giornata.</td></tr>'; return; }

  const sorted = [...scores].sort((a,b) => {
    if (b.punti !== a.punti) return b.punti - a.punti;
    // spareggio: timestamp
    const fa = DB.formazioni.find(f => f.utente_id===a.utente_id && f.giornata_id===gid);
    const fb = DB.formazioni.find(f => f.utente_id===b.utente_id && f.giornata_id===gid);
    return (fa?fa.timestamp_ultimo:Infinity) - (fb?fb.timestamp_ultimo:Infinity);
  });

  body.innerHTML = sorted.map((s,i) => {
    const u = DB.utenti.find(x => x.id === s.utente_id);
    const pos = i+1;
    const badge = pos<=3 ? `<span class="pos-badge pos-${pos}">${pos}</span>` : pos;
    return `<tr><td>${badge}</td><td><strong>${u ? u.nickname : '?'}</strong></td><td style="color:#777">${u ? u.nome_squadra : ''}</td><td><strong>${s.punti.toFixed(1)}</strong></td></tr>`;
  }).join('');
}

// ════════════════════════════════════════════════════════


