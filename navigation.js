// NAVIGAZIONE PAGINE
function userIsLoggedIn() {
  return !!(SESSION && SESSION.utente);
}

function updatePrivateNavigation() {
  document.querySelectorAll('.nav-private').forEach(link => {
    link.classList.toggle('is-visible', userIsLoggedIn());
    link.classList.toggle('hidden', !userIsLoggedIn());
  });
}

function redirectIfProtected() {
  const body = document.body;
  if (body && body.dataset.authRequired === 'true' && !userIsLoggedIn()) {
    window.location.replace('/accesso');
    return true;
  }
  return false;
}

