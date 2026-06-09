//  REGISTRAZIONE / LOGIN
// ════════════════════════════════════════════════════════
function switchRegMode(mode) {
  document.getElementById('regPanel').classList.toggle('hidden', mode !== 'register');
  document.getElementById('loginPanel').classList.toggle('hidden', mode !== 'login');
  document.getElementById('loggedPanel').classList.toggle('hidden', true);
  document.querySelectorAll('#regModeTabs .admin-tab').forEach((b,i) => {
    b.classList.toggle('active', (i===0 && mode==='register') || (i===1 && mode==='login'));
  });
}

function registraUtente() {
  const nome     = document.getElementById('regNome').value.trim();
  const cognome  = document.getElementById('regCognome').value.trim();
  const nickname = document.getElementById('regNickname').value.trim();
  const email    = document.getElementById('regEmail').value.trim();
  const pwd      = document.getElementById('regPassword').value;
  const comune   = document.getElementById('regComune').value.trim();
  const dob      = document.getElementById('regDob').value;
  const nomeSquadra = document.getElementById('regNomeSquadra').value.trim();
  const privacy  = document.getElementById('regPrivacy').checked;

  if (!nome||!cognome||!nickname||!email||!pwd||!nomeSquadra) {
    showAlert('regAlert','Compila tutti i campi obbligatori.','error'); return;
  }
  if (pwd.length < 6) { showAlert('regAlert','Password troppo corta (min. 6 caratteri).','error'); return; }
  if (!privacy) { showAlert('regAlert','Devi accettare l\'informativa privacy.','error'); return; }
  if (DB.utenti.find(u => u.nickname.toLowerCase() === nickname.toLowerCase())) {
    showAlert('regAlert','Nickname già in uso. Scegline un altro.','error'); return;
  }
  if (DB.utenti.find(u => u.email.toLowerCase() === email.toLowerCase())) {
    showAlert('regAlert','Email già registrata.','error'); return;
  }
  if (DB.utenti.find(u => u.nome_squadra.toLowerCase() === nomeSquadra.toLowerCase())) {
    showAlert('regAlert','Nome squadra già in uso. Scegline un altro.','error'); return;
  }
  const u = { id: DB.nextId.utente++, nome, cognome, nickname, email, pwd, comune, dob,
              tel: document.getElementById('regTel').value.trim(),
              nome_squadra: nomeSquadra, punti_totali: 0,
              marketing: document.getElementById('regMarketing').checked };
  DB.utenti.push(u);
  SESSION.utente = u;
  saveToStorage();
  showAlert('regAlert', `Benvenuto, <strong>${nickname}</strong>! Il tuo account è pronto.`, 'success');
  renderUtenti();
  mostraLoggedIn();
}

function loginUtente() {
  const login = document.getElementById('loginUser').value.trim();
  const pwd   = document.getElementById('loginPass').value;
  const u = DB.utenti.find(u => (u.nickname.toLowerCase()===login.toLowerCase() || u.email.toLowerCase()===login.toLowerCase()) && u.pwd===pwd);
  if (!u) { showAlert('loginAlert','Credenziali non valide.','error'); return; }
  SESSION.utente = u;
  saveToStorage();
  mostraLoggedIn();
}

function mostraLoggedIn() {
  if (!SESSION.utente) return;
  document.getElementById('regPanel')?.classList.add('hidden');
  document.getElementById('loginPanel')?.classList.add('hidden');
  document.getElementById('loggedPanel')?.classList.remove('hidden');
  const info = document.getElementById('loggedInfo');
  if (info) info.innerHTML = `Sei connesso come <strong>${SESSION.utente.nickname}</strong> — ${SESSION.utente.nome_squadra}`;
  updatePrivateNavigation();
  if (typeof initFormazione === 'function' && document.getElementById('formazioneForm')) initFormazione();
}

function logoutUtente() {
  SESSION.utente = null;
  saveToStorage();
  updatePrivateNavigation();
  document.getElementById('loggedPanel')?.classList.add('hidden');
  if (document.body.dataset.authRequired === 'true') {
    window.location.href = '/accesso';
    return;
  }
  switchRegMode('login');
  if (typeof initFormazione === 'function' && document.getElementById('formazioneForm')) initFormazione();
}

function renderUtenti() {
  const el = document.getElementById('utentiList');
  if (!DB.utenti.length) { el.innerHTML = '<p style="color:#aaa">Nessun partecipante ancora.</p>'; return; }
  el.innerHTML = DB.utenti.map(u =>
    `<div class="player-item">
      ${avatarSVG('avatar-sm')}
      <div style="flex:1"><div class="player-name">${u.nickname}</div><div class="player-meta">${u.nome_squadra}</div></div>
      <strong style="color:var(--verde)">${u.punti_totali.toFixed(1)} pt</strong>
    </div>`
  ).join('');
}

// ════════════════════════════════════════════════════════


