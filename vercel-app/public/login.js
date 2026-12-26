const loginPanel = document.querySelector('#login-panel');
const appContent = document.querySelector('#app-content');

function showApp(mode) {
  window.fridgeMode = mode;
  const banner = document.querySelector('#guest-banner');
  banner.hidden = mode === 'owner';
  banner.textContent = mode === 'demo'
    ? 'Demo - sample food and temperatures. Changes reset on exit.'
    : 'Guest - saved only in this browser.';
  document.querySelector('.history-panel').hidden = mode === 'guest';
  document.querySelector('#lookup').hidden = mode !== 'owner';
  const exit = document.querySelector('#sign-out');
  exit.textContent = mode === 'owner' ? 'Sign out' : 'Back to welcome';
  loginPanel.hidden = true;
  appContent.hidden = false;
  exit.focus({preventScroll:true});
  document.dispatchEvent(new Event('bmo:signed-in'));
}

// Reload to isolate pending requests and form data between modes.
function leaveFridge() {
  stopScanner();
  appContent.hidden = true;
  location.reload();
}
document.addEventListener('bmo:signed-out', leaveFridge);
document.querySelector('#guest-action').addEventListener('click', event => {
  if (!event.target.closest('#guest-start') || document.querySelector('#login-form button')?.disabled) return;
  try {
    window.readGuestInventory();
    showApp('guest');
  } catch {
    document.querySelector('#login-message').textContent = 'Cannot open local storage. Check browser permissions or try the sample fridge.';
  }
});
document.querySelector('#demo-start').addEventListener('click', () => showApp('demo'));
async function openPrivateLink() {
  const key = location.hash.slice(1);
  if (!/^[a-f0-9]{64}$/.test(key)) return;
  history.replaceState(null, '', location.pathname + location.search);
  const headers = {'x-bmo-access': key, 'Content-Type':'application/json'};
  const response = await fetch('/api/access', {method:'POST', headers});
  if (!response.ok || loginPanel.hidden) return;
  const {signed_in} = await response.json();
  const status = document.querySelector('#login-message');
  status.insertAdjacentHTML('beforebegin', `
          <button id="resume-owner" class="primary wide" hidden>Open signed-in fridge</button>
          <form id="login-form">
            <label>Owner password<input id="login-password" type="password" autocomplete="current-password" required></label>
            <button type="submit" class="primary wide">Sign in as owner</button>
          </form>
  `);
  const resume = document.querySelector('#resume-owner');
  resume.hidden = !signed_in;
  resume.addEventListener('click', () => showApp('owner'));
  document.querySelector('#login-form').hidden = signed_in;
  document.querySelector('#login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    const password = document.querySelector('#login-password');
    const message = document.querySelector('#login-message');
    const choices = document.querySelectorAll('#guest-start, #demo-start');
    choices.forEach(choice => choice.disabled = true);
    button.disabled = true; message.textContent = 'Signing in...';
    try {
      const response = await fetch('/api/login', { method:'POST', headers, body:JSON.stringify({password:password.value}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Sign-in failed.');
      password.value = ''; message.textContent = ''; showApp('owner');
    } catch(error) { message.textContent = error.message; }
    finally {
      button.disabled = false;
      choices.forEach(choice => choice.disabled = false);
    }
  });
}
// Opening the shortcut in an existing tab can change only the fragment.
window.addEventListener('hashchange', () => {
  if (/^#[a-f0-9]{64}$/.test(location.hash)) location.reload();
});
openPrivateLink().catch(() => {
  document.querySelector('#login-message').textContent = 'Could not open the private link. Reopen it to retry.';
});
document.querySelector('#sign-out').addEventListener('click', async () => {
  try {
    if (window.fridgeMode !== 'owner') return leaveFridge();
    const response = await fetch('/api/logout', { method:'POST' });
    if (!response.ok) throw new Error('Sign-out failed.');
    leaveFridge();
  } catch(error) { setMessage(error.message, true); }
});
