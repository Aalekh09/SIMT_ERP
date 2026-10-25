document.addEventListener('DOMContentLoaded', () => {
    const notification = document.getElementById('notification');
    const notificationMessage = document.getElementById('notificationMessage');
    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');
    const btnLoader = document.querySelector('.btn-loader');
    const btnText = loginBtn.querySelector('span');
    const btnIcon = loginBtn.querySelector('i:not(.fa-spinner)');
    const loginIdInput = document.getElementById('username');
    const credentialInput = document.getElementById('password');
    const credentialLabel = document.getElementById('credentialLabel');
    const credentialIcon = document.getElementById('credentialIcon');

    function updateCredentialField() {
        const studentId = /^(?:(?:STU|SIMT)\d+|\d+)$/i.test(loginIdInput.value.trim());
        const type = studentId ? 'date' : 'password';
        if (credentialInput.type === type) return;

        credentialInput.value = '';
        credentialInput.type = type;
        credentialInput.autocomplete = studentId ? 'bday' : 'current-password';
        credentialInput.placeholder = studentId ? '' : 'Enter your password';
        credentialLabel.textContent = studentId ? 'Date of Birth' : 'Password';
        credentialIcon.classList.toggle('fa-calendar-day', studentId);
        credentialIcon.classList.toggle('fa-lock', !studentId);
    }

    loginIdInput.addEventListener('input', updateCredentialField);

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
        const loginId = loginIdInput.value.trim();
        const password = credentialInput.value;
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
            credentialInput.value = '';
        }
    });

    if (window.SahaAuth.token() && window.SahaAuth.role()) {
        window.location.replace(window.SahaAuth.role() === 'STUDENT'
            ? 'student-panel.html' : 'dashboard.html');
    }
    document.documentElement.setAttribute('data-theme', 'light');
    loginIdInput.focus();
});
