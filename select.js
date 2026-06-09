//  SEARCHABLE SELECT COMPONENT
// ════════════════════════════════════════════════════════
function buildSearchableSelect(containerId, giocatori, ruolo, onSelect) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;

  let selectedId = null;

  const trigger = document.createElement('button');
  trigger.className = 'ss-trigger';
  trigger.type = 'button';
  trigger.textContent = 'Cerca o seleziona…';

  const dropdown = document.createElement('div');
  dropdown.className = 'ss-dropdown';

  const searchInput = document.createElement('input');
  searchInput.className = 'ss-search';
  searchInput.placeholder = '🔍 Cerca per nome o squadra…';
  searchInput.type = 'text';

  const list = document.createElement('div');
  list.className = 'ss-list';

  dropdown.appendChild(searchInput);
  dropdown.appendChild(list);
  wrap.appendChild(trigger);
  wrap.appendChild(dropdown);
  wrap.className = 'search-select-wrap';

  function renderList(q='') {
    const filtered = giocatori.filter(g => {
      const sq = squadraById(g.squadra_id);
      return !q || g.nome.toLowerCase().includes(q.toLowerCase()) || (sq && sq.nome.toLowerCase().includes(q.toLowerCase()));
    });
    if (!filtered.length) {
      list.innerHTML = '<div class="ss-empty">Nessun giocatore trovato</div>';
      return;
    }
    list.innerHTML = filtered.map(g => {
      const sq = squadraById(g.squadra_id);
      return `<div class="ss-option${g.id===selectedId?' selected':''}" data-id="${g.id}">
        <div>${g.nome}</div>
        <div class="opt-meta">${sq ? sq.nome : ''}</div>
      </div>`;
    }).join('');
    list.querySelectorAll('.ss-option').forEach(opt => {
      opt.addEventListener('click', () => {
        selectedId = parseInt(opt.dataset.id);
        const g  = giocatoreById(selectedId);
        const sq = squadraById(g.squadra_id);
        trigger.textContent = `${g.nome} (${sq ? sq.nome : ''})`;
        wrap.classList.remove('open');
        onSelect(selectedId);
      });
    });
  }

  trigger.addEventListener('click', e => {
    e.stopPropagation();
    wrap.classList.toggle('open');
    if (wrap.classList.contains('open')) {
      searchInput.value = '';
      renderList('');
      setTimeout(() => searchInput.focus(), 50);
    }
  });

  searchInput.addEventListener('input', () => renderList(searchInput.value));
  searchInput.addEventListener('click', e => e.stopPropagation());
  dropdown.addEventListener('click', e => e.stopPropagation());

  document.addEventListener('click', () => wrap.classList.remove('open'));

  renderList();

  // API to reset
  wrap._reset = () => {
    selectedId = null;
    trigger.textContent = 'Cerca o seleziona…';
  };
  wrap._getValue = () => selectedId;
  wrap._setValue = (id) => {
    selectedId = id;
    if (id) {
      const g = giocatoreById(id); const sq = squadraById(g.squadra_id);
      trigger.textContent = `${g.nome} (${sq ? sq.nome : ''})`;
    }
    renderList('');
  };
}

// ════════════════════════════════════════════════════════

