/* ============================================================
   RASOA EVENTS — HUB D'ACCUEIL
   Fichier : js/hub.js
   Version : 4.1
   - Badges gérés par badges.js
   - Applique les permissions au chargement
   - Filtre les cartes selon le rôle
   ============================================================ */
(function () {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  if (window.__hubInitialized) return;
  window.__hubInitialized = true;

  document.addEventListener('DOMContentLoaded', init);

  // ============================================================
  // INIT
  // ============================================================
  async function init() {
    console.log('🎉 Hub — initialisation');

    const connected = await ensureAuth();
    if (!connected) return;

    // ✅ Appliquer les permissions
    try {
      if (typeof window.applyPermissions === 'function') {
        window.applyPermissions();
        console.log('[hub] Permissions appliquées — rôle:', document.body.getAttribute('data-user-role'));
      } else {
        console.warn('[hub] applyPermissions() introuvable — fallback manuel');
        await applyRoleFallback();
      }
    } catch (e) {
      console.error('[hub] applyPermissions:', e);
      await applyRoleFallback();
    }

    // ✅ Filtrer les cartes
    try {
      filterHubCards();
    } catch (e) {
      console.warn('[hub] filterHubCards:', e);
    }

    applyGreeting();
    await loadAvatar();
    applyDate();
    startClock();

    animateCardsIn();
    bindCardEffects();
    bindSearch();
    bindHeaderActions();
    bindParallax();
    initParticles();

    // ✅ Stats gérées par badges.js
    if (window.Badges) {
      window.Badges.refresh().catch(e => console.warn('[hub] badges:', e));
    }

    hideLoader();
    $('#hubMain')?.classList.add('is-ready');

    console.log('✅ Hub prêt');
  }

  // ============================================================
  // FALLBACK RÔLE
  // ============================================================
  async function applyRoleFallback() {
    try {
      const user = window.currentUser
        || JSON.parse(localStorage.getItem('supabase_session') || 'null');

      let role = user?.user_metadata?.role || '';

      if (!role && window.supabaseClient && user?.id) {
        try {
          const { data } = await window.supabaseClient
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();
          if (data?.role) role = data.role;
        } catch (e) { /* ignore */ }
      }

      if (!role) role = 'EMPLOYE';
      window.currentRole = role;
      document.body.setAttribute('data-user-role', role);
      console.log('[hub] Fallback rôle appliqué:', role);
    } catch (e) {
      console.warn('[hub] applyRoleFallback:', e);
      document.body.setAttribute('data-user-role', 'EMPLOYE');
    }
  }

  // ============================================================
  // FILTRE DES CARTES
  // ============================================================
  function filterHubCards() {
    if (typeof window.getModuleAccess !== 'function') {
      console.warn('[hub] getModuleAccess indisponible — filtre ignoré');
      return;
    }

    // Cartes modules
    document.querySelectorAll('.hub-card[data-page]').forEach(card => {
      const page = card.dataset.page;
      const access = window.getModuleAccess(page);

      if (access === 'none') {
        card.remove();
        return;
      }

      if (access === 'read') {
        const titleEl = card.querySelector('.hub-card-title');
        if (titleEl && !card.querySelector('.hub-read-badge')) {
          const badge = document.createElement('span');
          badge.className = 'hub-read-badge';
          badge.textContent = 'Lecture';
          badge.style.cssText = [
            'display:inline-block',
            'font-size:9px',
            'font-weight:800',
            'text-transform:uppercase',
            'letter-spacing:0.08em',
            'padding:2px 8px',
            'border-radius:999px',
            'background:rgba(139,92,246,0.15)',
            'color:#c4b5fd',
            'margin-left:8px',
            'vertical-align:middle'
          ].join(';');
          titleEl.appendChild(badge);
        }
      }
    });

    // Cartes options
    document.querySelectorAll('.hub-option-card[data-page]').forEach(card => {
      const page = card.dataset.page;
      const access = (typeof window.getOptionAccess === 'function')
        ? window.getOptionAccess(page)
        : 'none';

      if (access === 'none') {
        card.remove();
      }
    });

    // Renommer pour EMPLOYE
    const role = window.currentRole || document.body.getAttribute('data-user-role');
    if (role === 'EMPLOYE') {
      const dashCard = document.querySelector('.hub-card[data-page="dashboard"]');
      if (dashCard) {
        const titleEl = dashCard.querySelector('.hub-card-title');
        const descEl  = dashCard.querySelector('.hub-card-desc');
        if (titleEl) titleEl.textContent = 'Mon espace';
        if (descEl)  descEl.textContent  = "Ma journée en un coup d'œil";
        dashCard.setAttribute('href', '/aujourdhui');
      }
    }

    // Supprimer la section Options si vide
    const optionsSection = document.querySelector('.hub-options');
    if (optionsSection) {
      const remaining = optionsSection.querySelectorAll('.hub-option-card').length;
      if (remaining === 0) optionsSection.remove();
    }

    // Masquer la grille si vide
    const grid = document.getElementById('hubGrid');
    if (grid && grid.querySelectorAll('.hub-card').length === 0) {
      const empty = document.getElementById('hubEmpty');
      if (empty) empty.hidden = false;
    }

    console.log('[hub] ✅ Cartes filtrées selon rôle:', role);

    // ✅ Refresh badges après le filtre
    if (window.Badges) {
      window.Badges.refresh().catch(() => {});
    }
  }

  // ============================================================
  // AUTH
  // ============================================================
  async function ensureAuth() {
    try {
      let tries = 0;
      while (typeof supabaseClient === 'undefined' && tries < 40) {
        await new Promise(r => setTimeout(r, 100));
        tries++;
      }
      if (typeof supabaseClient === 'undefined' || !supabaseClient) {
        console.warn('[hub] supabase non initialisé');
        window.location.href = '/login.html';
        return false;
      }

      // Attendre la session via SupabaseReady
      let session = null;
      if (window.SupabaseReady?.session) {
        try { session = await window.SupabaseReady.session(); } catch (e) {}
      }

      if (!session) {
        for (let i = 0; i < 3; i++) {
          try {
            const { data } = await supabaseClient.auth.getSession();
            if (data?.session) { session = data.session; break; }
          } catch (e) {}
          await new Promise(r => setTimeout(r, 300));
        }
      }

      if (!session) {
        // Fallback localStorage
        try {
          const cached = JSON.parse(localStorage.getItem('supabase_session') || 'null');
          if (cached && cached.id) {
            console.log('[hub] session trouvée dans localStorage');
            window.currentUser = cached;
            return true;
          }
        } catch (e) {}
      }

      if (!session) {
        console.log('[hub] pas de session → /login.html');
        window.location.replace('/login.html');
        return false;
      }

      if (window.Prefs?.init) {
        try { await window.Prefs.init(session.user.id); }
        catch (e) { console.warn('[hub] Prefs.init:', e); }
      }
      window.currentUser = session.user;
      return true;
    } catch (e) {
      console.error('[hub] ensureAuth:', e);
      window.location.replace('/login.html');
      return false;
    }
  }

  // ============================================================
  // SALUTATION
  // ============================================================
  function applyGreeting() {
    const h = new Date().getHours();
    const hello =
      h < 6  ? 'Bonne nuit 🌙' :
      h < 12 ? 'Bonjour ☀️' :
      h < 18 ? 'Bon après-midi 🌤️' :
               'Bonsoir 🌆';
    const el = $('#hubHello');
    if (el) el.textContent = hello;

    const user = window.currentUser
      || JSON.parse(localStorage.getItem('supabase_session') || 'null');
    const name =
      user?.user_metadata?.full_name ||
      user?.email?.split('@')[0] ||
      'Utilisateur';
    const nameEl = $('#hubUserName');
    if (nameEl) nameEl.textContent = name;
  }

  // ============================================================
  // AVATAR
  // ============================================================
  async function loadAvatar() {
    const wrap   = document.getElementById('hubAvatar');
    const letter = document.getElementById('hubAvatarLetter');
    const img    = document.getElementById('hubAvatarImg');
    if (!wrap || !letter || !img) return;

    const user = window.currentUser
      || JSON.parse(localStorage.getItem('supabase_session') || 'null');

    const name = user?.user_metadata?.full_name
      || user?.email?.split('@')[0]
      || 'Utilisateur';

    letter.textContent = (name.charAt(0) || 'U').toUpperCase();

    const cachedAvatar = localStorage.getItem('rasoa_avatar');
    if (cachedAvatar) {
      img.src = cachedAvatar;
      img.hidden = false;
      letter.hidden = true;
    }

    if (typeof supabaseClient === 'undefined' || !supabaseClient || !user?.id) return;

    try {
      const { data } = await supabaseClient
        .from('profiles')
        .select('avatar_url, full_name')
        .eq('id', user.id)
        .maybeSingle();

      if (data?.full_name) {
        const nameEl = document.getElementById('hubUserName');
        if (nameEl) nameEl.textContent = data.full_name;
        letter.textContent = (data.full_name.charAt(0) || 'U').toUpperCase();
      }

      const url = data?.avatar_url;
      if (url) {
        img.src = url;
        img.hidden = false;
        letter.hidden = true;
        localStorage.setItem('rasoa_avatar', url);
        img.onerror = () => {
          img.hidden = true;
          letter.hidden = false;
          localStorage.removeItem('rasoa_avatar');
        };
      } else {
        img.hidden = true;
        letter.hidden = false;
      }
    } catch (e) {
      console.warn('[hub] loadAvatar:', e.message);
    }
  }

  // ============================================================
  // DATE + HORLOGE
  // ============================================================
  function applyDate() {
    const el = $('#hubDate');
    if (!el) return;
    el.textContent = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function startClock() {
    const el = $('#hubClock');
    if (!el) return;
    const tick = () => {
      el.textContent = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit', minute: '2-digit'
      });
    };
    tick();
    setInterval(tick, 30_000);
  }

  // ============================================================
  // ANIMATION ENTRÉE CARTES
  // ============================================================
  function animateCardsIn() {
    const cards = $$('.hub-card');
    cards.forEach((card, i) => {
      card.style.animationDelay = `${80 + i * 55}ms`;
      setTimeout(() => card.classList.add('is-in'), 80 + i * 55);
    });

    const options = $$('.hub-option-card');
    options.forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(12px)';
      card.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      setTimeout(() => {
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, 600 + i * 100);
    });
  }

  // ============================================================
  // EFFETS CARTES
  // ============================================================
  function bindCardEffects() {
    $$('.hub-card').forEach((card) => {
      let rafId = null;

      card.addEventListener('mousemove', (e) => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = e.clientX - r.left;
          const y = e.clientY - r.top;

          card.style.setProperty('--mx', `${x}px`);
          card.style.setProperty('--my', `${y}px`);

          const cx = r.width / 2;
          const cy = r.height / 2;
          const dx = (x - cx) / cx;
          const dy = (y - cy) / cy;
          card.style.transform =
            `translateY(-8px) scale(1.025) rotateX(${-dy * 5}deg) rotateY(${dx * 5}deg)`;
          rafId = null;
        });
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });

      card.addEventListener('click', (e) => {
        const r = card.getBoundingClientRect();
        const size = Math.max(r.width, r.height);

        const ripple = document.createElement('span');
        ripple.className = 'hub-ripple';
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
        ripple.style.top  = (e.clientY - r.top  - size / 2) + 'px';
        card.appendChild(ripple);
        setTimeout(() => ripple.remove(), 700);

        const ring = document.createElement('span');
        ring.className = 'hub-click-ring';
        ring.style.left = (e.clientX - r.left) + 'px';
        ring.style.top  = (e.clientY - r.top)  + 'px';
        card.appendChild(ring);
        setTimeout(() => ring.remove(), 800);
      });
    });
  }

  // ============================================================
  // RECHERCHE
  // ============================================================
  function bindSearch() {
    const input = $('#hubSearch');
    if (!input) return;

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      let visible = 0;

      $$('.hub-card').forEach((card) => {
        const title = (card.querySelector('.hub-card-title')?.textContent || '').toLowerCase();
        const desc  = (card.querySelector('.hub-card-desc')?.textContent || '').toLowerCase();
        const kw    = (card.dataset.keywords || '').toLowerCase();

        const match = !q || title.includes(q) || desc.includes(q) || kw.includes(q);
        card.classList.toggle('is-hidden', !match);
        if (match) visible++;
      });

      $$('.hub-option-card').forEach((card) => {
        const title = (card.querySelector('.hub-option-title')?.textContent || '').toLowerCase();
        const desc  = (card.querySelector('.hub-option-desc')?.textContent || '').toLowerCase();
        const match = !q || title.includes(q) || desc.includes(q);
        card.classList.toggle('is-hidden', !match);
        if (match) visible++;
      });

      const empty = $('#hubEmpty');
      if (empty) empty.hidden = visible > 0;
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        input.focus();
        input.select();
      }
      if (e.key === 'Escape' && document.activeElement === input) {
        input.value = '';
        input.dispatchEvent(new Event('input'));
        input.blur();
      }
    });
  }

  // ============================================================
  // HEADER ACTIONS
  // ============================================================
  function bindHeaderActions() {
    const themeBtn  = $('#themeToggle');
    const themeIcon = $('#themeIcon');

    const syncIcon = () => {
      const theme = document.documentElement.getAttribute('data-theme');
      if (themeIcon) {
        themeIcon.className = theme === 'light' ? 'bi bi-sun' : 'bi bi-moon-stars';
      }
    };
    syncIcon();

    themeBtn?.addEventListener('click', () => {
      if (window.Prefs?.toggleTheme) {
        window.Prefs.toggleTheme().then(syncIcon);
      } else {
        const cur = document.documentElement.getAttribute('data-theme');
        const next = cur === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('rasoa:prefs', JSON.stringify({ theme: next }));
        syncIcon();
      }
    });

    $('#notifToggle')?.addEventListener('click', () => {
      if (typeof window.toggleNotifPanel === 'function') {
        window.toggleNotifPanel();
      } else if (typeof window.Notifications?.togglePanel === 'function') {
        window.Notifications.togglePanel();
      }
    });

    $('#logoutBtn')?.addEventListener('click', async () => {
      const doLogout = async () => {
        try {
          if (window.supabaseClient?.auth) await window.supabaseClient.auth.signOut();
        } catch (e) { console.warn(e); }
        window.location.href = '/login.html';
      };

      if (typeof window.showConfirm === 'function') {
        window.showConfirm('Voulez-vous vous déconnecter ?', 'Déconnexion', doLogout);
      } else if (confirm('Se déconnecter ?')) {
        doLogout();
      }
    });
  }

  // ============================================================
  // PARALLAXE
  // ============================================================
  function bindParallax() {
    const auroras = $$('.hub-bg-aurora');
    const glows   = $$('.hub-bg-glow');
    if (!auroras.length && !glows.length) return;

    let targetX = 0, targetY = 0;
    let currentX = 0, currentY = 0;
    let rafId = null;

    const onMove = (e) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      targetX = (e.clientX - cx) / cx;
      targetY = (e.clientY - cy) / cy;

      if (!rafId) rafId = requestAnimationFrame(animate);
    };

    const animate = () => {
      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      auroras.forEach((el, i) => {
        const factor = (i + 1) * 12;
        el.style.marginLeft = `${currentX * factor}px`;
        el.style.marginTop  = `${currentY * factor}px`;
      });
      glows.forEach((el, i) => {
        const factor = (i + 1) * 8;
        el.style.marginLeft = `${currentX * factor}px`;
        el.style.marginTop  = `${currentY * factor}px`;
      });

      if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
        rafId = requestAnimationFrame(animate);
      } else {
        rafId = null;
      }
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', () => {
      targetX = 0; targetY = 0;
      if (!rafId) rafId = requestAnimationFrame(animate);
    });
  }

  // ============================================================
  // PARTICULES
  // ============================================================
  function initParticles() {
    const canvas = document.getElementById('hubParticles');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let w, h, particles = [];
    let mouse = { x: -9999, y: -9999 };
    let rafId = null;

    const resize = () => {
      w = canvas.width  = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const isMobile = window.innerWidth < 700;
    const COUNT = isMobile ? 30 : 70;

    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.8 + 0.4,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        a: Math.random() * 0.5 + 0.2
      });
    }

    document.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    document.addEventListener('mouseleave', () => {
      mouse.x = -9999;
      mouse.y = -9999;
    });

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const d2 = dx * dx + dy * dy;
          const MAX_D = 130;
          if (d2 < MAX_D * MAX_D) {
            const d = Math.sqrt(d2);
            ctx.beginPath();
            ctx.strokeStyle = `rgba(196, 181, 253, ${0.12 * (1 - d / MAX_D)})`;
            ctx.lineWidth = 0.6;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        const dxm = p.x - mouse.x;
        const dym = p.y - mouse.y;
        const dm2 = dxm * dxm + dym * dym;
        if (dm2 < 100 * 100 && dm2 > 0.01) {
          const dm = Math.sqrt(dm2);
          p.x += (dxm / dm) * 1.5;
          p.y += (dym / dm) * 1.5;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(196, 181, 253, ${p.a})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };
    draw();

    window.addEventListener('beforeunload', () => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  // ============================================================
  // LOADER
  // ============================================================
  function hideLoader() {
    const l = document.getElementById('appLoader');
    if (!l) return;
    l.classList.add('hidden');
    setTimeout(() => l.remove(), 800);
  }

  // ============================================================
  // EXPOSITION
  // ============================================================
  window.HubFilters = { filterHubCards };

})();
