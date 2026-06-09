//  HOME
// ════════════════════════════════════════════════════════

// Asset reali delle squadre: loghi e foto rosa sono in static/img/teams.
const TEAM_ASSETS = {
  1:  { logo:'breno.png', team:'Sbreno.png' },
  2:  { logo:'pianico.png', team:'Spianico.png' },
  3:  { logo:'orsaIseo.png', team:'SorsaIseo.png' },
  4:  { logo:'sovere.png', team:'Ssovere.png' },
  5:  { logo:'bienno.png', team:'Sbienno.png' },
  6:  { logo:'darfo.png', team:'Sdarfo.png' },
  7:  { logo:'edenEsine.png', team:'SedenEsine.png' },
  8:  { logo:'piancamuno.png', team:'Spiancamuno.png' },
  9:  { logo:'artogne.png', team:'Sartogne.png' },
  10: { logo:'endine.png', team:'Sendine.png' },
  11: { logo:'costaVolpino.png', team:'ScostaVolpino.png' },
  12: { logo:'nouvaCamunia.png', team:'SnuovaCamunia.png' },
};

const TEAM_CATEGORIES = [
  { nome:'Eccellenza', squadre:[1, 2] },
  { nome:'Promozione', squadre:[6, 4] },
  { nome:'Prima Categoria', squadre:[7, 3] },
  { nome:'Seconda Categoria', squadre:[9, 5, 11, 10, 12, 8] },
];

function teamAssetUrl(fileName) {
  return `/static/img/teams/${fileName}`;
}

function stemmaHTML(sqId, size=48) {
  const sq = squadraById(sqId);
  const asset = TEAM_ASSETS[sqId];
  if (!asset) return '';
  return `<img class="team-logo" src="${teamAssetUrl(asset.logo)}" width="${size}" height="${size}" alt="Logo ${sq ? sq.nome : 'squadra'}" loading="lazy">`;
}

function teamPhotoHTML(sqId) {
  const sq = squadraById(sqId);
  const asset = TEAM_ASSETS[sqId];
  if (!asset) return '';
  return `<img class="team-photo" src="${teamAssetUrl(asset.team)}" alt="Foto squadra ${sq ? sq.nome : ''}" loading="lazy">`;
}

function calcolaStatSquadra(sqId) {
  const giocatoriIds = new Set(DB.giocatori.filter(g => g.squadra_id === sqId).map(g => g.id));
  const risultati = (DB.risultatiDettaglio || []).filter(r => giocatoriIds.has(r.giocatore_id));
  const puntiTotali = risultati.reduce((tot, r) => tot + (r.puntiAssegnati || 0), 0);
  const giornate = new Set(risultati.map(r => r.giornata_id));
  const numeroGiornate = giornate.size;
  const mediaPunti = numeroGiornate > 0 ? puntiTotali / numeroGiornate : 0;
  return { puntiTotali, numeroGiornate, mediaPunti };
}

function renderSquadre() {
  const squadreEl = document.getElementById('squadreList');
  if (!squadreEl) return;
  squadreEl.innerHTML = TEAM_CATEGORIES.map(cat => `
    <div class="team-category">
      <div class="team-category-title">${cat.nome}</div>
      <div class="team-category-list">
        ${cat.squadre.map(sqId => {
          const s = squadraById(sqId);
          if (!s) return '';
          return `
      <div class="player-item squadra-card" style="cursor:pointer;" onclick="mostraRosaSquadra(${s.id})">
        <div style="display:flex;align-items:center;gap:10px;flex:1;">
          <div class="stemma-wrap">${stemmaHTML(s.id, 40)}</div>
          <div class="player-name">${s.nome}</div>
        </div>
        <span style="font-size:0.78rem;color:#aaa;">Vedi rosa →</span>
      </div>`;
        }).join('')}
      </div>
    </div>`
  ).join('');
}

function mostraRosaSquadra(sqId) {
  const sq = squadraById(sqId);
  if (!sq) return;

  const ruoloLabel = {P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante'};
  const ruoloOrdine = {P:0,D:1,C:2,A:3};
  const giocatori = DB.giocatori
    .filter(g => g.squadra_id === sqId && g.attivo)
    .sort((a,b) => ruoloOrdine[a.ruolo] - ruoloOrdine[b.ruolo]);
  const statsSquadra = calcolaStatSquadra(sqId);

  const righe = giocatori.map(g => {
    const stats = calcolaStatGiocatore(g.id);
    return `<tr style="cursor:pointer;" onclick="chiudiModalSquadra();mostraStatGiocatore(${g.id})">
      <td><span class="badge badge-${g.ruolo}">${ruoloLabel[g.ruolo]}</span></td>
      <td style="font-weight:600;">${g.nome}</td>
      <td>${stats.gol}</td>
      <td>${stats.presenze}</td>
      <td style="font-weight:700;color:${stats.puntiTotali>=0?'var(--verde)':'#c0392b'}">${stats.puntiTotali.toFixed(1)}</td>
    </tr>`;
  }).join('');

  document.getElementById('modalSquadraContent').innerHTML = `
    <div class="team-modal-hero">
      <div class="team-modal-logo">${stemmaHTML(sqId, 74)}</div>
      ${teamPhotoHTML(sqId)}
      <div class="team-modal-title">
        <div class="team-modal-name">${sq.nome}</div>
        <div class="team-modal-count">${giocatori.length} giocatori attivi</div>
      </div>
    </div>
    <div class="team-score-row">
      <div class="team-score-item">
        <div class="team-score-value">${statsSquadra.puntiTotali.toFixed(1)}</div>
        <div class="team-score-label">Punteggio totale</div>
      </div>
      <div class="team-score-item">
        <div class="team-score-value">${statsSquadra.mediaPunti.toFixed(1)}</div>
        <div class="team-score-label">Media punti</div>
      </div>
      <div class="team-score-item">
        <div class="team-score-value">${statsSquadra.numeroGiornate}</div>
        <div class="team-score-label">Giornate</div>
      </div>
    </div>
    <table class="ranking-table" style="font-size:0.88rem;">
      <thead><tr><th>Ruolo</th><th>Giocatore</th><th>Gol</th><th>Pres.</th><th>Punti</th></tr></thead>
      <tbody>${righe || '<tr><td colspan="5" style="color:#aaa;padding:16px">Nessun giocatore attivo.</td></tr>'}</tbody>
    </table>
    <p style="font-size:0.78rem;color:#aaa;margin-top:12px;">Clicca su un giocatore per vedere le sue statistiche dettagliate.</p>
  `;
  document.getElementById('modalSquadra').style.display = 'flex';
}

function chiudiModalSquadra() {
  document.getElementById('modalSquadra').style.display = 'none';
}

function aggiornaStatusGiornata() {
  const g = giornataAttiva();
  const dot = document.getElementById('statusDot');
  const txt = document.getElementById('statusText');
  const num = document.getElementById('homeGiornataNum');
  const dates = document.getElementById('homeGiornataDates');
  const chip = document.getElementById('homeGiornataChip');
  if (!dot || !txt) return;

  if (!g) {
    dot.className = 'status-dot closed';
    txt.textContent = 'Nessuna giornata aperta';
    if (num) num.textContent = 'Nessuna giornata attiva';
    if (dates) dates.textContent = 'Attendi apertura prossima giornata';
    if (chip) chip.innerHTML = '<span class="chip chip-closed">Chiusa</span>';
    return;
  }
  dot.className = 'status-dot open';
  txt.textContent = `Giornata ${g.numero} aperta - chiusura sab. ore 12:00`;
  if (num) num.textContent = `Giornata ${g.numero}`;
  if (dates) dates.textContent = `Aperta: ${fmtDate(g.data_apertura)}`;
  if (chip) chip.innerHTML = '<span class="chip chip-open">Aperta</span>';
}

// ════════════════════════════════════════════════════════

