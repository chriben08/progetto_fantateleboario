//  HELPER
// ════════════════════════════════════════════════════════
const squadraById = id => DB.squadre.find(s => s.id === id);
const giocatoreById = id => DB.giocatori.find(g => g.id === id);
const giocatoriByRuolo = r => DB.giocatori.filter(g => g.ruolo === r && g.attivo);

function avatarSVG(size='') {
  return `<div class="avatar-svg ${size}">
    <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="22" cy="15" r="8" fill="#2d6e1a"/>
      <ellipse cx="22" cy="34" rx="13" ry="9" fill="#2d6e1a"/>
    </svg>
  </div>`;
}

function showAlert(elId, msg, tipo='info') {
  const el = document.getElementById(elId);
  if (!el) return;
  el.className = `alert alert-${tipo}`;
  el.innerHTML = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 5000);
}

function fmtDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('it-IT', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}

function giornataAttiva() {
  return DB.giornate.find(g => g.stato === 'aperta') || null;
}

// ════════════════════════════════════════════════════════

