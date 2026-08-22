document.addEventListener('DOMContentLoaded', () => {
    const notification = document.getElementById('notification');
    const notificationMessage = document.getElementById('notificationMessage');
    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');
    const btnLoader = document.querySelector('.btn-loader');
    const btnText = loginBtn.querySelector('span');
    const btnIcon = loginBtn.querySelector('i:not(.fa-spinner)');
    let selectedRole = 'ADMIN';

    document.querySelectorAll('.login-role-card').forEach(card => card.addEventListener('click', () => {
        selectedRole = card.dataset.loginRole;
        document.querySelectorAll('.login-role-card').forEach(item => {
            const active = item === card;
            item.classList.toggle('active', active);
            item.setAttribute('aria-selected', String(active));
        });
        const student = selectedRole === 'STUDENT';
        document.getElementById('loginIdLabel').textContent = student ? 'Student ID' : 'Admin Username';
        document.getElementById('username').placeholder = student ? 'Enter Student ID, e.g. STU0001' : 'Enter admin username';
        document.getElementById('loginButtonText').textContent = student ? 'Sign in as Student' : 'Sign in as Admin';
        document.getElementById('username').focus();
    }));

    function notify(message, error = false) {
        notificationMessage.textContent = message;
        notification.className = `notification ${error ? 'error' : 'success'} show`;
        setTimeout(() => notification.classList.remove('show'), 4000);
    }

    function loading(active) {
        loginBtn.disabled = active;
        btnIcon.style.display = active ? 'none' : 'inline-block';
        btnText.style.display = active ? 'none' : 'inline-block';
        btnLoader.style.display = active ? 'inline-block' : 'none';
        loginBtn.classList.toggle('loading', active);
    }

    loginForm.addEventListener('submit', async event => {
        event.preventDefault();
        const loginId = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        if (!loginId || !password) return notify('Please enter both login ID and password', true);
        loading(true);
        try {
            const response = await fetch(`${window.API_BASE || ''}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ loginId, password })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.message || 'Login failed');
            if (result.role !== selectedRole) {
                throw new Error(`This account belongs to the ${result.role === 'STUDENT' ? 'Student' : 'Admin'} portal. Please select the correct login.`);
            }
            window.SahaAuth.clearAuth();
            // Persist the JWT across refreshes. Its server-signed expiration still
            // limits the session, and logout removes it immediately.
            const storage = localStorage;
            storage.setItem('accessToken', result.accessToken);
            storage.setItem('userRole', result.role);
            storage.setItem('username', result.displayName);
            storage.setItem('isLoggedIn', 'true');
            storage.setItem('loginTime', new Date().toISOString());
            notify('Login successful. Redirecting...');
            setTimeout(() => window.location.href = result.role === 'STUDENT'
                ? 'student-panel.html' : 'dashboard.html', 500);
        } catch (error) {
            loading(false);
            notify(error.message, true);
            document.getElementById('password').value = '';
        }
    });

    if (window.SahaAuth.token() && window.SahaAuth.role()) {
        window.location.replace(window.SahaAuth.role() === 'STUDENT'
            ? 'student-panel.html' : 'dashboard.html');
    }
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.getElementById('themeToggle')?.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
    });
    document.getElementById('username').focus();
});
