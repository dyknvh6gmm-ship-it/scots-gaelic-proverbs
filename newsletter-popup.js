/* Newsletter sign-up pop-up for the home page (English and Gaelic together).
   Shows after the temporary Seillean notice is closed, or a few seconds after
   the page loads once that notice has gone. Never shows to logged-in visitors,
   to people who have already signed up here, or for 30 days after someone
   closes it. */
(function () {
  'use strict';
  var KEY = 'gws-nl-popup';
  var WAIT_MS = 30 * 24 * 60 * 60 * 1000;
  var SB_URL = 'https://kgbmdazcupgyypfvvqbv.supabase.co';
  var SB_KEY = 'sb_publishable_wU4B6n7leK-r1kcrhuOzJw_pUAkC4Mm';

  try {
    var saved = localStorage.getItem(KEY);
    if (saved === 'done') return;
    if (saved && Date.now() - Number(saved) < WAIT_MS) return;
  } catch (e) {}

  var T = {
    h: ['Get the daily proverb by email', 'Faigh seanfhacal an latha air post-d'],
    p: ['A free Gaelic and Scots proverb in your inbox every morning. No password needed.',
        'Seanfhacal Gàidhlig is Albais an-asgaidh nad bhogsa-puist gach madainn. Gun fhacal-faire.'],
    btn: ['Sign me up', 'Clàraich mi'],
    code: ['Check your email and enter the code we sent you.', 'Thoir sùil air do phost-d agus cuir a-steach an còd a chuir sinn thugad.'],
    confirm: ['Confirm', 'Dearbh'],
    sending: ['Sending…', 'Ga chur…'],
    errSend: ['Could not send the code. Please try again.', 'Cha b’ urrainn dhuinn an còd a chur. Feuch a-rithist.'],
    errCode: ['That code did not work. Please try again.', 'Cha do dh’obraich an còd sin. Feuch a-rithist.'],
    done: ['You are signed up. Tapadh leibh!', 'Tha thu air do chlàradh. Tapadh leibh!'],
    close: ['Close', 'Dùin']
  };
  function both(k) { return T[k][0] + ' / ' + T[k][1]; }
  function lines(k) { return T[k][0] + '\n' + T[k][1]; }

  var sb = null, pendingEmail = '', box = null;

  function loadSupabase() {
    return new Promise(function (resolve) {
      if (window.supabase && window.supabase.createClient) { resolve(); return; }
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }

  function remember(val) { try { localStorage.setItem(KEY, val); } catch (e) {} }

  function build() {
    var dark = document.documentElement.getAttribute('data-gws-theme') === 'dark';
    box = document.createElement('div');
    box.id = 'gws-nl-popup';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', T.h[0]);
    box.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:10001;' +
      'width:min(460px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px;border-radius:14px;' +
      'border:2px solid ' + (dark ? '#b48ad6' : '#5b2a86') + ';background:' + (dark ? '#27242c' : '#fff') + ';' +
      'color:' + (dark ? '#f3eee6' : '#2b2320') + ';box-shadow:0 10px 28px rgba(0,0,0,.25);' +
      'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif';
    var inputCss = 'flex:1;min-width:0;box-sizing:border-box;border:1px solid rgba(142,108,156,.5);border-radius:10px;' +
      'padding:10px 12px;font:inherit;font-size:.95rem;background:' + (dark ? '#1d2039' : '#fff') + ';color:inherit';
    var btnCss = 'border:0;border-radius:10px;padding:10px 14px;font-weight:700;font-size:.88rem;cursor:pointer;' +
      'background:#5b2a86;color:#fff;white-space:nowrap';
    box.innerHTML =
      '<button type="button" data-x style="position:absolute;top:6px;right:10px;border:0;background:none;font-size:1.4rem;line-height:1;cursor:pointer;color:inherit">×</button>' +
      '<b data-h style="display:block;font-size:1rem;padding-right:22px;line-height:1.3"></b>' +
      '<span data-p style="display:block;font-size:.86rem;opacity:.8;margin:6px 0 10px;white-space:pre-line"></span>' +
      '<form data-ef style="display:flex;gap:8px;margin:0"><input data-email type="email" required autocomplete="email" placeholder="you@example.com" style="' + inputCss + '"><button type="submit" style="' + btnCss + '"></button></form>' +
      '<form data-cf style="display:none;gap:8px;margin:0"><input data-code inputmode="numeric" autocomplete="one-time-code" maxlength="8" required style="' + inputCss + '"><button type="submit" style="' + btnCss + '"></button></form>' +
      '<span data-s style="display:block;font-size:.82rem;margin-top:8px;min-height:1em;white-space:pre-line"></span>';
    box.querySelector('[data-h]').textContent = both('h');
    box.querySelector('[data-p]').textContent = lines('p');
    box.querySelector('[data-ef] button').textContent = both('btn');
    box.querySelector('[data-cf] button').textContent = both('confirm');
    box.querySelector('[data-x]').setAttribute('aria-label', both('close'));
    document.body.appendChild(box);

    var ef = box.querySelector('[data-ef]'), cf = box.querySelector('[data-cf]'), st = box.querySelector('[data-s]');
    function status(k, err) { st.textContent = k ? lines(k) : ''; st.style.color = err ? '#c0392b' : ''; }

    box.querySelector('[data-x]').onclick = function () { remember(String(Date.now())); box.remove(); };

    ef.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (box.querySelector('[data-email]').value || '').trim();
      if (!email || !sb) { status('errSend', true); return; }
      var b = ef.querySelector('button'); b.disabled = true; status('sending');
      sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + '/my-account.html' } }).then(function (res) {
        b.disabled = false;
        if (res.error) { status('errSend', true); return; }
        pendingEmail = email;
        ef.style.display = 'none'; cf.style.display = 'flex';
        status('code'); box.querySelector('[data-code]').focus();
      });
    });

    cf.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = (box.querySelector('[data-code]').value || '').replace(/\s+/g, '');
      if (!code || !sb) return;
      var b = cf.querySelector('button'); b.disabled = true;
      sb.auth.verifyOtp({ email: pendingEmail, token: code, type: 'email' }).then(function (res) {
        b.disabled = false;
        if (res.error || !res.data || !res.data.user) { status('errCode', true); return; }
        var u = res.data.user;
        sb.from('subscribers').upsert({ user_id: u.id, email: u.email, newsletter_opt_in: true }, { onConflict: 'user_id' }).then(function () {});
        remember('done');
        cf.style.display = 'none';
        box.querySelector('[data-p]').style.display = 'none';
        status('done');
        setTimeout(function () { if (box) box.remove(); }, 4000);
      });
    });
  }

  function showWhenReady(delay) {
    setTimeout(function () {
      loadSupabase().then(function () {
        if (!(window.supabase && window.supabase.createClient)) return;
        sb = window.supabase.createClient(SB_URL, SB_KEY);
        sb.auth.getSession().then(function (r) {
          if (r && r.data && r.data.session) return;
          if (!document.getElementById('gws-nl-popup')) build();
        });
      });
    }, delay);
  }

  function start() {
    var notice = document.getElementById('gws-notice');
    if (notice && window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (!document.getElementById('gws-notice')) { mo.disconnect(); showWhenReady(1200); }
      });
      mo.observe(document.body, { childList: true });
    } else {
      showWhenReady(8000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else setTimeout(start, 0);
})();
