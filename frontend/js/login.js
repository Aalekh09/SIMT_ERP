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
    const credentialModeToggle = document.getElementById('credentialModeToggle');
    let isStudentId = false;
    let studentCredentialMode = 'dob';

    function updateCredentialField(clearValue = true) {
        const studentId = /^(?:(?:STU|SIMT)\d+|\d+)$/i.test(loginIdInput.value.trim());
        if (studentId !== isStudentId) {
            isStudentId = studentId;
            studentCredentialMode = 'dob';
            credentialModeToggle.hidden = !studentId;
        }

        const useDateOfBirth = studentId && studentCredentialMode === 'dob';
        const type = useDateOfBirth ? 'date' : 'password';
        if (credentialInput.type === type) return;

        if (clearValue) credentialInput.value = '';
        credentialInput.type = type;
        credentialInput.autocomplete = useDateOfBirth ? 'bday' : 'current-password';
        credentialInput.placeholder = useDateOfBirth ? '' : 'Enter your password';
        credentialLabel.textContent = useDateOfBirth ? 'Date of Birth' : 'Password';
        credentialIcon.classList.toggle('fa-calendar-day', useDateOfBirth);
        credentialIcon.classList.toggle('fa-lock', !useDateOfBirth);
        credentialModeToggle.textContent = studentCredentialMode === 'dob'
            ? 'Use password instead' : 'Use date of birth instead';
    }

    loginIdInput.addEventListener('input', updateCredentialField);
    credentialModeToggle.addEventListener('click', () => {
        studentCredentialMode = studentCredentialMode === 'dob' ? 'password' : 'dob';
        updateCredentialField();
        credentialInput.focus();
    });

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
            // Persist the JWT across refreshes. Keep the current session authoritative so
            // a previously logged-in admin account cannot briefly override a teacher role
            // during redirect and trigger the admin dashboard flash.
            const sessionStorageTarget = sessionStorage;
            sessionStorageTarget.setItem('accessToken', result.accessToken);
            sessionStorageTarget.setItem('userRole', result.role);
            sessionStorageTarget.setItem('username', result.displayName);
            sessionStorageTarget.setItem('isLoggedIn', 'true');
            sessionStorageTarget.setItem('loginTime', new Date().toISOString());
            localStorage.setItem('accessToken', result.accessToken);
            localStorage.setItem('userRole', result.role);
            localStorage.setItem('username', result.displayName);
            localStorage.setItem('isLoggedIn', 'true');
            localStorage.setItem('loginTime', new Date().toISOString());
            notify('Login successful. Redirecting...');
            setTimeout(() => window.location.replace(result.role === 'STUDENT'
                ? 'student-panel.html' : result.role === 'TEACHER'
                    ? 'teacher-panel.html' : 'dashboard.html'), 350);
        } catch (error) {
            loading(false);
            notify(error.message, true);
            credentialInput.value = '';
        }
    });

    if (window.SahaAuth.token() && window.SahaAuth.role()) {
        window.location.replace(window.SahaAuth.role() === 'STUDENT'
            ? 'student-panel.html' : window.SahaAuth.role() === 'TEACHER'
                ? 'teacher-panel.html' : 'dashboard.html');
    }
    document.documentElement.setAttribute('data-theme', 'light');
    loginIdInput.focus();
});
