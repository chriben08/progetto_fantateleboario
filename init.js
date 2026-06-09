// INIT PAGINE
function safeRun(fn) {
  try { if (typeof fn === 'function') fn(); } catch (e) { console.warn('Init error:', e); }
}

updatePrivateNavigation();
if (!redirectIfProtected()) {
  safeRun(aggiornaStatusGiornata);

  const page = document.body ? document.body.dataset.page : 'home';
  const initByPage = {
    home: () => { renderSquadre(); },
    registrazione: () => { renderUtenti(); if (SESSION.utente) mostraLoggedIn(); },
    miasquadra: () => { initFormazione(); },
    storicoformazioni: () => { populateMyTeamSelect(); renderStoricoFormazioni(); },
    classifica: () => { aggiornaClassifica(); aggiornaSelectGiornateClass(); },
    giocatori: () => { populateSquadreFilter(); cercaGiocatori(); },
    redazione: () => { initRedazione(); }
  };

  safeRun(initByPage[page]);
}

document.addEventListener('click', () => {
  document.querySelectorAll('.search-select-wrap.open').forEach(w => w.classList.remove('open'));
});
