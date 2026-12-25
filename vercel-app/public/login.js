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

// Start a fresh document so pending responses and form values cannot cross modes.
function leaveFridge() {
  stopScanner();
  appContent.hidden = true;
  location.reload();
}
document.addEventListener('bmo:signed-out', leaveFridge);
document.querySelector('#guest-action').addEventListener('click', event => {
  if (!event.target.closest('#guest-start') || document.querySelector('#login-form button').disabled) return;
  try {
    window.readGuestInventory();
    showApp('guest');
  } catch {
    document.querySelector('#login-message').textContent = 'Cannot open local storage. Check browser permissions or try the sample fridge.';
  }
});
document.querySelector('#demo-start').addEventListener('click', () => showApp('demo'));
const ownerDetails = document.querySelector('.welcome details');
const resumeOwner = document.querySelector('#resume-owner');
resumeOwner.addEventListener('click', () => showApp('owner'));
ownerDetails.addEventListener('toggle', async () => {
  if (!ownerDetails.open) return;
  try {
    const response = await fetch('/api/session', {cache:'no-store'});
    const signedIn = response.ok && (await response.json()).signed_in;
    resumeOwner.hidden = !signedIn;
    document.querySelector('#login-form').hidden = signedIn;
  } catch {
    resumeOwner.hidden = true;
    document.querySelector('#login-form').hidden = false;
  }
});
document.querySelector('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  const password = document.querySelector('#login-password');
  const message = document.querySelector('#login-message');
  const choices = document.querySelectorAll('#guest-start, #demo-start');
  choices.forEach(choice => choice.disabled = true);
  button.disabled = true; message.textContent = 'Signing in...';
  try {
    const response = await fetch('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password:password.value}) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Sign-in failed.');
    password.value = ''; message.textContent = ''; showApp('owner');
  } catch(error) { message.textContent = error.message; }
  finally {
    button.disabled = false;
    choices.forEach(choice => choice.disabled = false);
  }
});
document.querySelector('#sign-out').addEventListener('click', async () => {
  try {
    if (window.fridgeMode !== 'owner') return leaveFridge();
    const response = await fetch('/api/logout', { method:'POST' });
    if (!response.ok) throw new Error('Sign-out failed.');
    leaveFridge();
  } catch(error) { setMessage(error.message, true); }
});
