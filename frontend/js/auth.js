(function () {
    const TOKEN_KEY = 'accessToken';
    const token = () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
    const role = () => localStorage.getItem('userRole') || sessionStorage.getItem('userRole');
    const clearAuth = () => [localStorage, sessionStorage].forEach(storage =>
        ['accessToken', 'userRole', 'username', 'isLoggedIn', 'loginTime'].forEach(key => storage.removeItem(key)));
    const loginUrl = () => window.location.pathname.includes('/pages/') ? '../login.html' : 'login.html';
    window.SahaAuth = { token, role, clearAuth };

    // Existing admin pages still read these non-sensitive compatibility values
    // from localStorage. Keep them synchronized even when the JWT itself is
    // intentionally scoped to sessionStorage.
    if (token()) {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userRole', role() || '');
        const activeUsername = localStorage.getItem('username') || sessionStorage.getItem('username');
        if (activeUsername) localStorage.setItem('username', activeUsername);
    }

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
        const expectedRole = page === 'student-panel.html' ? 'STUDENT' : 'ADMIN';
        if (!token() || role() !== expectedRole) window.location.replace(loginUrl());
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('.sidebar-logout, [data-logout]').forEach(link =>
            link.addEventListener('click', clearAuth));
    });
})();
