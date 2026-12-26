/* Moon in Bloom: visual preference only. No account or database writes. */
(() => {
  'use strict';
  const modes = Object.freeze({
    bloom: {name:'Bloom', arabic:'تفتّح', icon:'☀'},
    afterglow: {name:'Afterglow', arabic:'وهج الغروب', icon:'✧'},
    moonlight: {name:'Moonlight', arabic:'ضوء القمر', icon:'☾'}
  });
  const isMode = value => typeof value === 'string' && Object.hasOwn(modes,value);
  const key = 'moon-bloom-atmosphere-v1:';
  const activeKey = key+'active-account';
  const sessionKey = key+'session-mode';
  const read = (type,k) => { try {return window[type].getItem(k);} catch {return null;} };
  const write = (type,k,v) => { try {window[type].setItem(k,v);} catch {} };
  const remove = (type,k) => { try {window[type].removeItem(k);} catch {} };
  let account = read('sessionStorage',activeKey);
  let mode = 'bloom';

  function savedFor(id) {
    if (!id) return 'bloom';
    const saved = read('localStorage',key+id);
    if (isMode(saved)) return saved;
    // The session copy keeps navigation working even when persistent storage
    // is blocked by privacy settings. Never use another account's mode.
    const session = read('sessionStorage',sessionKey);
    if (id === read('sessionStorage',activeKey) && isMode(session)) return session;
    return 'bloom';
  }

  function render() {
    document.documentElement.dataset.bloomAtmosphere = mode;
    const $ = id => document.getElementById(id);
    const current = modes[mode];
    if ($('bloomAtmosphereName')) {
      $('bloomAtmosphereName').textContent = current.name;
      $('bloomAtmosphereArabic').textContent = current.arabic;
      $('bloomAtmosphereIcon').textContent = current.icon;
      $('bloomAtmosphereOpen').setAttribute('aria-label',
        'Atmosphere: '+current.name+' — الإضاءة: '+current.arabic);
    }
    for (const choice of document.querySelectorAll('[data-atmosphere-choice]')) {
      choice.setAttribute('aria-pressed', String(choice.dataset.atmosphereChoice === mode));
    }
  }

  function setAccount(id) {
    if (typeof id !== 'string' || !id) {
      account = null;
      remove('sessionStorage',activeKey);
      remove('sessionStorage',sessionKey);
      mode = 'bloom';
    } else {
      // Read before changing the session account to avoid inheriting the
      // previous account's setting on a shared device.
      const next = id === account && isMode(mode) && !isMode(read('localStorage',key+id))
        ? mode : savedFor(id);
      account = id;
      mode = next;
      write('sessionStorage',activeKey,account);
      write('sessionStorage',sessionKey,mode);
    }
    render();
  }

  function setMode(next) {
    if (!isMode(next)) return false;
    mode = next;
    if (account) {
      write('localStorage',key+account,mode);
      write('sessionStorage',activeKey,account);
      write('sessionStorage',sessionKey,mode);
    }
    render();
    return true;
  }

  // Synchronous initialization before the room paints. Existing authenticated
  // clients confirm the active account later, without opening another client.
  mode = savedFor(account);
  render();
  window.BloomAtmosphere = Object.freeze({setAccount,setMode,getMode:()=>mode});

  function bindReception() {
    const open = document.getElementById('bloomAtmosphereOpen');
    const dialog = document.getElementById('bloomAtmosphereDialog');
    if (!open || !dialog || open.dataset.bound) return;
    open.dataset.bound = '1';
    render();
    open.addEventListener('click', () => {
      if (!dialog.open) dialog.showModal();
    });
    document.getElementById('bloomAtmosphereClose').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => open.focus());
    dialog.addEventListener('click', event => {if (event.target===dialog) {
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();
    }});
    for (const button of dialog.querySelectorAll('[data-atmosphere-choice]')) {
      button.addEventListener('click', () => {setMode(button.dataset.atmosphereChoice);dialog.close();});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindReception, {once:true});
  else bindReception();
  // Re-read the preference when returning from the back/forward cache or
  // when the same account changes it in another tab.
  window.addEventListener('pageshow', () => {
    const active = read('sessionStorage',activeKey);
    if (active !== account) setAccount(active);
    else if (account) {mode=savedFor(account);render();}
  });
  window.addEventListener('storage', event => {
    if (account && event.key===key+account) {
      mode=isMode(event.newValue)?event.newValue:'bloom';
      write('sessionStorage',sessionKey,mode);
      render();
    }
  });
})();
