//  MIA SQUADRA
// ========================================================
function populateMyTeamSelect() {
  const sel = document.getElementById('myTeamUser');
  if (!sel) return;
  sel.innerHTML = '<option value="">— seleziona —</option>' +
    DB.utenti.map(u => `<option value="${u.id}">${u.nickname}</option>`).join('');
}

function renderMiaSquadra() {
  const content = document.getElementById('myTeamContent');
  if (!content) return;
  if (!SESSION.utente) {
    content.innerHTML = '<p style="color:#aaa;">Accedi per vedere la tua rosa attuale.</p>';
    return;
  }

  const uid = SESSION.utente.id;
  const u = DB.utenti.find(x => x.id === uid) || SESSION.utente;
  const g = giornataAttiva();

  let html = `<div style="margin-bottom:16px;"><strong>${u.nome_squadra}</strong> — <span style="color:#888">${u.nickname}</span></div>`;

  if (g) {
    const f = DB.formazioni.find(x => x.utente_id === uid && x.giornata_id === g.id);
    html += `<h3 style="font-size:1rem;font-weight:700;color:var(--verde);margin-bottom:10px;">Giornata ${g.numero} — Rosa Attuale</h3>`;
    if (!f) {
      html += '<p style="color:#e67e22;font-weight:600;">Non hai ancora salvato la rosa per questa giornata.</p>';
    } else {
      html += `<div class="my-team-grid">`;
      const slots = [
        {r:'P',icon:'P',label:'Portiere',id:f.portiere_id},
        {r:'D',icon:'D',label:'Difensore',id:f.difensore_id},
        {r:'C',icon:'C',label:'Centrocampista',id:f.centrocampista_id},
        {r:'A',icon:'A',label:'Attaccante',id:f.attaccante_id},
      ];
      slots.forEach(s => {
        const gj = giocatoreById(s.id);
        if (!gj) return;
        const sq = squadraById(gj.squadra_id);
        html += `<div class="my-team-slot filled">
          ${avatarSVG()}
          <div class="slot-role">${s.icon}</div>
          <div class="slot-name">${gj.nome}</div>
          <div class="slot-team">${sq ? sq.nome : ''}</div>
        </div>`;
      });
      html += `</div>`;
      html += `<p style="margin-top:12px;font-size:0.82rem;color:#888;">Ultimo salvataggio: ${fmtDate(f.timestamp_ultimo)}</p>`;
    }
  } else {
    html += '<p style="color:#aaa;">Nessuna giornata attualmente aperta.</p>';
  }

  content.innerHTML = html;
}

function renderStoricoFormazioni() {
  const sel = document.getElementById('myTeamUser');
  const storico = document.getElementById('storicoList');
  if (!storico) return;

  const uid = parseInt(sel ? sel.value : 0);
  if (!uid) { storico.innerHTML = '<p style="color:#aaa;">Seleziona un partecipante.</p>'; return; }

  const u = DB.utenti.find(x => x.id === uid);
  const giornateVisibili = DB.giornate.filter(g => g.stato !== 'aperta').map(g => g.id);
  const formUtente = DB.formazioni.filter(f => f.utente_id === uid && giornateVisibili.includes(f.giornata_id));
  if (!formUtente.length) {
    storico.innerHTML = '<p style="color:#aaa">Nessuna formazione visibile. Le rose degli altri partecipanti compaiono solo dopo la chiusura della giornata.</p>';
    return;
  }

  storico.innerHTML = `<div style="margin-bottom:16px;"><strong>${u ? u.nome_squadra : ''}</strong> — <span style="color:#888">${u ? u.nickname : ''}</span></div>` +
  [...formUtente].reverse().map(f => {
    const gd = DB.giornate.find(x => x.id === f.giornata_id);
    const pgiorn = DB.punteggioGiornata.find(x => x.utente_id === uid && x.giornata_id === f.giornata_id);
    const punti = pgiorn ? pgiorn.punti.toFixed(1) : '—';
    const gid = f.giornata_id;

    const ruoli = [
      { label: 'P', id: f.portiere_id },
      { label: 'D', id: f.difensore_id },
      { label: 'C', id: f.centrocampista_id },
      { label: 'A', id: f.attaccante_id }
    ];

    // Build per-player detail rows
    const risultatiDisponibili = (DB.risultatiDettaglio || []).some(r => r.giornata_id === gid);
    const detailRows = ruoli.map(r => {
      const gioc = giocatoreById(r.id);
      const nome = gioc ? gioc.nome : '—';
      const squadra = gioc && gioc.squadra_id ? (DB.squadre.find(s => s.id === gioc.squadra_id) || {}).nome || '' : '';
      if (!risultatiDisponibili) {
        return `<div class="storico-detail-row">
          <span class="storico-detail-ruolo storico-ruolo-${r.label.toLowerCase()}">${r.label}</span>
          <span class="storico-detail-nome">${nome}</span>
          <span class="storico-detail-squadra">${squadra}</span>
          <span class="storico-detail-punti" style="color:#aaa">—</span>
        </div>`;
      }
      const det = (DB.risultatiDettaglio || []).find(x => x.giornata_id === gid && x.giocatore_id === r.id);
      const pt = det ? det.puntiAssegnati : null;
      const ptStr = pt !== null ? (pt > 0 ? '+' + pt.toFixed(1) : pt.toFixed(1)) : '—';
      const ptColor = pt === null ? '#aaa' : pt > 0 ? 'var(--verde)' : pt < 0 ? '#e05252' : '#888';
      const badges = [];
      if (det) {
        if (!det.haGiocato) badges.push('<span class="storico-badge storico-badge-np">NP</span>');
        if (det.gol > 0) badges.push(`<span class="storico-badge storico-badge-gol">⚽ ${det.gol > 1 ? 'x'+det.gol : ''}</span>`);
        if (det.assist > 0) badges.push(`<span class="storico-badge storico-badge-assist">🎯 ${det.assist > 1 ? 'x'+det.assist : ''}</span>`);
        if (det.portaInviolata) badges.push('<span class="storico-badge storico-badge-pi">🧤 PI</span>');
        if (det.golSubiti > 0) badges.push(`<span class="storico-badge storico-badge-gs">-${det.golSubiti} GS</span>`);
        if (det.ammonito) badges.push('<span class="storico-badge storico-badge-amm">🟨</span>');
        if (det.espulso) badges.push('<span class="storico-badge storico-badge-esp">🟥</span>');
        if (det.autogol) badges.push('<span class="storico-badge storico-badge-ag">AG</span>');
        if (det.esitoSquadra === 'V') badges.push('<span class="storico-badge storico-badge-v">V</span>');
        else if (det.esitoSquadra === 'S') badges.push('<span class="storico-badge storico-badge-s">S</span>');
        else if (det.esitoSquadra === 'P') badges.push('<span class="storico-badge storico-badge-p">P</span>');
      }
      return `<div class="storico-detail-row">
        <span class="storico-detail-ruolo storico-ruolo-${r.label.toLowerCase()}">${r.label}</span>
        <span class="storico-detail-nome">${nome}</span>
        <span class="storico-detail-squadra">${squadra}</span>
        <span class="storico-detail-badges">${badges.join('')}</span>
        <span class="storico-detail-punti" style="color:${ptColor};font-weight:700">${ptStr} pt</span>
      </div>`;
    }).join('');

    const itemId = `storico-detail-${uid}-${gid}`;
    return `<div class="storico-item">
      <div class="storico-header storico-header-clickable" onclick="toggleStoricoDetail('${itemId}')">
        <span class="storico-giornata">Giornata ${gd ? gd.numero : '?'}</span>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="storico-punti" style="color:var(--verde)">${punti} pt</span>
          <span class="storico-expand-icon" id="icon-${itemId}">▼</span>
        </div>
      </div>
      <div class="storico-detail" id="${itemId}">
        ${detailRows}
      </div>
    </div>`;
  }).join('');
}

function toggleStoricoDetail(id) {
  const el = document.getElementById(id);
  const icon = document.getElementById('icon-' + id);
  if (!el) return;
  const open = el.classList.toggle('storico-detail-open');
  if (icon) icon.textContent = open ? '▲' : '▼';
}

// ========================================================
//  GIOCATORI
// ════════════════════════════════════════════════════════
function populateSquadreFilter() {
  const sel = document.getElementById('filterSquadra');
  if (!sel) return;
  sel.innerHTML = '<option value="">Tutte le squadre</option>' +
    DB.squadre.map(s => `<option value="${s.id}">${s.nome}</option>`).join('');
}

// ── SORT STATE ─────────────────────────────────────────
// stato: null = spento, 'asc' = crescente, 'desc' = decrescente
let sortState = { key: null, dir: null };

const SORT_LABELS = {
  nome: 'Nome', punti: 'Punti Totali', media: 'Media Punti',
  presenze: 'Presenze', gol: 'Gol', golSubiti: 'Gol Subiti', espulsioni: 'Espulsioni', autogol: 'Autogol'
};

function toggleSortPanel() {
  const panel = document.getElementById('sortPanel');
  const btn   = document.getElementById('sortToggleBtn');
  const open  = panel.style.display === 'none';
  panel.style.display = open ? 'block' : 'none';
  btn.querySelector('span:last-child').textContent = open ? '▲' : '▼';
}

function setSortKey(key) {
  // Cicla: spento → asc → desc → spento
  if (sortState.key !== key) {
    sortState = { key, dir: 'desc' };  // prima attivazione: decrescente
  } else if (sortState.dir === 'desc') {
    sortState = { key, dir: 'asc' };
  } else {
    sortState = { key: null, dir: null };  // spento
  }
  // Aggiorna aspetto bottoni
  document.querySelectorAll('.sort-btn').forEach(b => {
    b.classList.remove('sort-asc', 'sort-desc');
    const k = b.dataset.key;
    if (k === sortState.key) {
      b.classList.add(sortState.dir === 'asc' ? 'sort-asc' : 'sort-desc');
      b.textContent = SORT_LABELS[k] + (sortState.dir === 'asc' ? ' ↑' : ' ↓');
    } else {
      b.textContent = SORT_LABELS[k];
    }
  });
  // Aggiorna label sul bottone tendina
  const toggleBtn = document.getElementById('sortToggleBtn');
  if (sortState.key) {
    document.getElementById('sortBtnLabel').textContent = 'Ordina: ' + SORT_LABELS[sortState.key] + (sortState.dir === 'asc' ? ' ↑' : ' ↓');
    toggleBtn.classList.add('sort-active');
  } else {
    document.getElementById('sortBtnLabel').textContent = 'Ordina';
    toggleBtn.classList.remove('sort-active');
  }
  cercaGiocatori();
}

function onFilterRuoloChange() {
  const rfl = document.getElementById('filterRuolo').value;
  const gsFilter = document.getElementById('filterGolSubiti');
  const gsSort = document.getElementById('sortBtnGolSubiti');
  if (gsFilter) {
    gsFilter.style.display = rfl === 'P' ? '' : 'none';
    if (rfl !== 'P') gsFilter.value = '';
  }
  if (gsSort) {
    gsSort.style.display = rfl === 'P' ? '' : 'none';
    if (rfl !== 'P' && sortState.key === 'golSubiti') {
      sortState = { key: null, dir: null };
    }
  }
  cercaGiocatori();
}

function cercaGiocatori() {
  if (!document.getElementById('giocatoriList')) return;
  const q    = document.getElementById('searchInput').value.toLowerCase();
  const rfl  = document.getElementById('filterRuolo').value;
  const sqfl = parseInt(document.getElementById('filterSquadra').value) || 0;
  const gsMax = document.getElementById('filterGolSubiti') ? document.getElementById('filterGolSubiti').value : '';
  const el   = document.getElementById('giocatoriList');

  // Pre-calcola stats per evitare chiamate multiple durante il sort e il filtro gol subiti
  const statsCache = {};
  DB.giocatori.filter(g => g.attivo).forEach(g => { statsCache[g.id] = calcolaStatGiocatore(g.id); });

  let lista = DB.giocatori.filter(g => {
    if (!g.attivo) return false;
    const sq = squadraById(g.squadra_id);
    const match = !q || g.nome.toLowerCase().includes(q) || (sq && sq.nome.toLowerCase().includes(q));
    if (!match) return false;
    if (rfl && g.ruolo !== rfl) return false;
    if (sqfl && g.squadra_id !== sqfl) return false;
    if (gsMax !== '' && g.ruolo === 'P') {
      const gs = statsCache[g.id].golSubiti;
      if (gs > parseInt(gsMax)) return false;
    }
    return true;
  });

  // Ordinamento
  const { key, dir } = sortState;
  const mul = dir === 'asc' ? 1 : -1;
  if (key === 'nome') {
    lista.sort((a,b) => mul * a.nome.localeCompare(b.nome));
  } else if (key) {
    const field = { punti:'puntiTotali', media:'mediaPunti', presenze:'presenze', gol:'gol', golSubiti:'golSubiti', espulsioni:'espulsioni', autogol:'autogol' }[key];
    lista.sort((a,b) => mul * (statsCache[a.id][field] - statsCache[b.id][field]));
  } else {
    lista.sort((a,b) => a.nome.localeCompare(b.nome));
  }

  if (!lista.length) { el.innerHTML = '<p style="color:#aaa">Nessun giocatore trovato.</p>'; return; }

  el.innerHTML = lista.map(g => {
    const sq = squadraById(g.squadra_id);
    const ruoloLabel = {P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante'}[g.ruolo];
    const stats = statsCache[g.id];
    const portaInv = g.ruolo === 'P' ? `<span style="color:var(--verde);font-weight:600;margin-left:6px;">🧤${stats.portaInviolata}</span>` : '';
    const espStr = stats.espulsioni > 0 ? `<span style="color:#c0392b;font-weight:600;margin-left:6px;">🟥${stats.espulsioni}</span>` : '';
    const agStr = stats.autogol > 0 ? `<span style="color:#e67e22;font-weight:600;margin-left:6px;">⚽↩${stats.autogol}</span>` : '';
    return `<div class="player-item" style="cursor:pointer;" onclick="mostraStatGiocatore(${g.id})">
      ${avatarSVG('avatar-sm')}
      <div style="flex:1">
        <div class="player-name">${g.nome}</div>
        <div class="player-meta">${sq ? sq.nome : ''}</div>
      </div>
      <div style="text-align:right;font-size:0.8rem;color:#666;">
        <div>${g.ruolo==='P' ? `⚽ ${stats.golSubiti} gs` : `⚽ ${stats.gol} gol`} &nbsp;|&nbsp; 📊 ${stats.puntiTotali.toFixed(1)} pt${portaInv}${espStr}${agStr}</div>
        <div style="color:#aaa;font-size:0.75rem;">${stats.presenze} pres. &nbsp;|&nbsp; media ${stats.mediaPunti.toFixed(2)} pt</div>
      </div>
      <span class="badge badge-${g.ruolo}">${ruoloLabel}</span>
    </div>`;
  }).join('');
}

function calcolaStatGiocatore(gId) {
  let gol = 0, golSubiti = 0, puntiTotali = 0, presenze = 0, portaInviolata = 0, espulsioni = 0, autogol = 0;
  // Scorri tutte le giornate pubblicate
  DB.giornate.filter(g => g.stato === 'pubblicata').forEach(gd => {
    const r = (DB.risultatiDettaglio || []).find(x => x.giornata_id === gd.id && x.giocatore_id === gId);
    if (r && r.haGiocato) {
      presenze++;
      gol += r.gol || 0;
      golSubiti += r.golSubiti || 0;
      puntiTotali += r.puntiAssegnati || 0;
      if (r.portaInviolata) portaInviolata++;
      if (r.espulso) espulsioni++;
      if (r.autogol) autogol++;
    }
  });
  const mediaPunti = presenze > 0 ? puntiTotali / presenze : 0;
  return { gol, golSubiti, puntiTotali, presenze, portaInviolata, espulsioni, autogol, mediaPunti };
}

function mostraStatGiocatore(gId) {
  const g = giocatoreById(gId);
  if (!g) return;
  const sq = squadraById(g.squadra_id);
  const ruoloLabel = {P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante'}[g.ruolo];
  const stats = calcolaStatGiocatore(gId);

  // Storico per giornata — con colonna eventi unificata
  const righeStorico = DB.giornate.filter(gd => gd.stato === 'pubblicata').map(gd => {
    const r = (DB.risultatiDettaglio || []).find(x => x.giornata_id === gd.id && x.giocatore_id === gId);
    if (!r) return `<tr><td>G${gd.numero}</td><td style="color:#aaa">—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;
    if (!r.haGiocato) return `<tr><td>G${gd.numero}</td><td style="color:#888">N.S.</td><td>—</td><td>—</td><td>—</td><td>0</td></tr>`;
    const esito = r.esitoSquadra === 'V' ? '✅' : r.esitoSquadra === 'S' ? '❌' : r.esitoSquadra === 'P' ? '➖' : '—';
    const portaStr = g.ruolo === 'P' ? (r.portaInviolata ? '🧤' : `${r.golSubiti||0}gs`) : '—';
    const eventiStr = [r.espulso?'🟥':'', r.autogol?'🔄':''].filter(Boolean).join(' ') || '—';
    return `<tr>
      <td>G${gd.numero}</td>
      <td>${esito}</td>
      <td>${r.gol||0}</td>
      <td>${portaStr}</td>
      <td>${eventiStr}</td>
      <td style="font-weight:700;color:${(r.puntiAssegnati||0)>=0?'var(--verde)':'#c0392b'}">${(r.puntiAssegnati||0).toFixed(1)}</td>
    </tr>`;
  }).join('');

  // Griglia statistiche
  const statsGrid = `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px;">
      <div class="score-item"><div class="value">${stats.presenze}</div><div class="label">Presenze</div></div>
      <div class="score-item bonus"><div class="value">${g.ruolo==='P' ? stats.golSubiti : stats.gol}</div><div class="label">${g.ruolo==='P' ? 'Gol Sub.' : 'Gol'}</div></div>
      ${g.ruolo==='P'?`<div class="score-item bonus"><div class="value">${stats.portaInviolata}</div><div class="label">P.Inv.</div></div>`:`<div class="score-item malus"><div class="value">${stats.autogol}</div><div class="label">Autogol</div></div>`}
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px;">
      <div class="score-item malus"><div class="value">${stats.espulsioni}</div><div class="label">Espulsioni</div></div>
      <div class="score-item bonus"><div class="value">${stats.puntiTotali.toFixed(1)}</div><div class="label">Tot. Punti</div></div>
      <div class="score-item bonus"><div class="value">${stats.mediaPunti.toFixed(2)}</div><div class="label">Media/G</div></div>
    </div>`;

  document.getElementById('modalStatsContent').innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;">
      ${avatarSVG('avatar-lg')}
      <div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:1.6rem;letter-spacing:2px;color:var(--verde)">${g.nome}</div>
        <div style="color:#888;font-size:0.9rem;">${sq ? sq.nome : ''} — <span class="badge badge-${g.ruolo}">${ruoloLabel}</span></div>
      </div>
    </div>
    ${statsGrid}
    ${righeStorico ? `<table class="ranking-table" style="font-size:0.82rem;">
      <thead><tr><th>Gior.</th><th>Esito</th><th>Gol</th><th>${g.ruolo==='P'?'Porta':'—'}</th><th>Eventi</th><th>Punti</th></tr></thead>
      <tbody>${righeStorico}</tbody>
    </table>` : '<p style="color:#aaa">Nessuna giornata giocata.</p>'}
  `;
  document.getElementById('modalStats').style.display = 'flex';
}

// ════════════════════════════════════════════════════════

