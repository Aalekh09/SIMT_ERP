// Keep each action locked until its asynchronous handler has settled.
(function () {
    const pending = new WeakSet();
    const style = document.createElement('style');
    style.textContent = 'button[aria-busy="true"], input[aria-busy="true"] { opacity:.6; cursor:wait; }';
    document.head.appendChild(style);
    const wrappers = new WeakMap();
    function wrap(handler) {
        if (typeof handler !== 'function') return handler;
        if (wrappers.has(handler)) return wrappers.get(handler);
        const wrapped = function (event) {
            const owner = event.type === 'submit' ? event.target : (event.currentTarget instanceof Element ? event.currentTarget : event.target.closest?.('button'));
            if (!owner) return handler.call(this, event);
            if (pending.has(owner)) { event.preventDefault(); event.stopImmediatePropagation(); return; }
            // Invoke before disabling so FormData still includes the form's controls.
            const buttons = owner.matches('form') ? [...owner.querySelectorAll('button, input[type="submit"]')] : [owner];
            const states = buttons.map(button => [button, button.disabled, button.getAttribute('aria-busy')]);
            pending.add(owner);
            let result;
            try { result = handler.call(this, event); }
            catch (error) { pending.delete(owner); throw error; }
            if (!result || typeof result.then !== 'function') { pending.delete(owner); return result; }
            buttons.forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
            return Promise.resolve(result).finally(() => {
                pending.delete(owner);
                states.forEach(([button, disabled, busy]) => {
                    button.disabled = disabled;
                    if (busy === null) button.removeAttribute('aria-busy'); else button.setAttribute('aria-busy', busy);
                });
            });
        };
        wrappers.set(handler, wrapped);
        wrappers.set(wrapped, wrapped);
        return wrapped;
    }
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, handler, options) {
        return add.call(this, type, type === 'submit' || type === 'click' ? wrap(handler) : handler, options);
    };
    EventTarget.prototype.removeEventListener = function (type, handler, options) {
        return remove.call(this, type, type === 'submit' || type === 'click' ? wrappers.get(handler) || handler : handler, options);
    };
    // Property handlers (including dynamically inserted inline buttons) are installed at dispatch time.
    ['submit', 'click'].forEach(type => add.call(document, type, event => {
        const owner = type === 'submit' ? event.target : event.target.closest?.('[onclick]');
        if (owner && owner['on' + type]) owner['on' + type] = wrap(owner['on' + type]);
    }, true));
})();

(function () {
    const TOKEN_KEY = 'accessToken';
    const token = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    const role = () => sessionStorage.getItem('userRole') || localStorage.getItem('userRole');
    const clearAuth = () => [localStorage, sessionStorage].forEach(storage =>
        ['accessToken', 'userRole', 'username', 'isLoggedIn', 'loginTime'].forEach(key => storage.removeItem(key)));
    const loginUrl = () => window.location.pathname.includes('/pages/') ? '../login.html' : 'login.html';
    const syncAuthPrefs = () => {
        const activeToken = token();
        if (!activeToken) return;
        const activeRole = role() || '';
        const activeUsername = sessionStorage.getItem('username') || localStorage.getItem('username') || '';
        sessionStorage.setItem('isLoggedIn', 'true');
        sessionStorage.setItem('userRole', activeRole);
        if (activeUsername) sessionStorage.setItem('username', activeUsername);
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userRole', activeRole);
        if (activeUsername) localStorage.setItem('username', activeUsername);
    };
    window.SahaAuth = { token, role, clearAuth, syncAuthPrefs };

    // Existing admin pages still read these non-sensitive compatibility values
    // from localStorage. Keep them synchronized even when the JWT itself is
    // intentionally scoped to sessionStorage. Prefer the active session values
    // over any stale persisted localStorage values to prevent brief role flashes
    // when a user switches between admin and teacher accounts in the same browser.
    syncAuthPrefs();

    const originalFetch = window.fetch.bind(window);
    window.fetch = async function (input, init = {}) {
        const requestUrl = typeof input === 'string' ? input : input.url;
        const apiBase = window.API_BASE || window.location.origin;
        const isApi = requestUrl.startsWith('/api/') || requestUrl.startsWith(apiBase + '/api/');
        if (isApi && token()) {
            const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
            headers.set('Authorization', `Bearer ${token()}`);
            init = { ...init, headers };
        }
        const response = await originalFetch(input, init);
        if (isApi && response.status === 401 && !requestUrl.includes('/api/auth/login')) {
            clearAuth();
            window.location.replace(loginUrl());
        }
        return response;
    };

    const page = window.location.pathname.split('/').pop() || 'index.html';
    if (page !== 'login.html') {
        const expectedRole = page === 'student-panel.html' ? 'STUDENT'
            : page === 'teacher-panel.html' ? 'TEACHER' : 'ADMIN';
        const allowedRoles = page === 'teacher-panel.html' ? ['ADMIN', 'TEACHER'] : [expectedRole];
        if (!token() || !allowedRoles.includes(role())) window.location.replace(loginUrl());
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('.sidebar-logout, [data-logout]').forEach(link =>
            link.addEventListener('click', clearAuth));

        // Older admin screens did not include a mobile navigation trigger.
        // Add one consistently without interfering with pages that own their menu.
        const sidePanel = document.querySelector('.side-panel');
        const overlay = document.querySelector('.mobile-menu-overlay');
        let menuToggle = document.getElementById('mobileMenuToggle');
        if (sidePanel && overlay && !menuToggle) {
            menuToggle = document.createElement('button');
            menuToggle.type = 'button';
            menuToggle.id = 'mobileMenuToggle';
            menuToggle.className = 'mobile-menu-toggle shared-mobile-menu-toggle';
            menuToggle.setAttribute('aria-label', 'Open navigation menu');
            menuToggle.setAttribute('aria-expanded', 'false');
            menuToggle.dataset.sharedMenu = 'true';
            sidePanel.id ||= 'sidePanel';
            menuToggle.setAttribute('aria-controls', sidePanel.id);
            menuToggle.innerHTML = '<i class="fas fa-bars" aria-hidden="true"></i>';
            const topbar = document.createElement('div');
            topbar.className = 'mobile-topbar';
            menuToggle.classList.remove('shared-mobile-menu-toggle');
            topbar.appendChild(menuToggle);
            const brand = document.createElement('span');
            brand.textContent = 'Saha ERP';
            topbar.appendChild(brand);
            (document.querySelector('.content-panel, .main-content, .content-area') || document.body).prepend(topbar);

            const closeMenu = () => {
                sidePanel.classList.remove('mobile-active');
                overlay.classList.remove('active');
                document.body.classList.remove('mobile-menu-open');
                menuToggle.setAttribute('aria-expanded', 'false');
            };

            menuToggle.addEventListener('click', () => {
                const opening = !sidePanel.classList.contains('mobile-active');
                sidePanel.classList.toggle('mobile-active', opening);
                overlay.classList.toggle('active', opening);
                document.body.classList.toggle('mobile-menu-open', opening);
                menuToggle.setAttribute('aria-expanded', String(opening));
            });
            overlay.addEventListener('click', closeMenu);
            sidePanel.querySelectorAll('a, button[data-tab]').forEach(link => link.addEventListener('click', closeMenu));
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape') closeMenu();
            });
            window.addEventListener('resize', () => {
                if (window.innerWidth > 1024) closeMenu();
            });
        }
    });
})();
