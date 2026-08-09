/**
 * Toast Notification System
 * Global professional toast stack — bottom-right, stacked, auto-dismiss.
 */
(function () {
    'use strict';

    // Create toast container once
    function getContainer() {
        let c = document.getElementById('toast-container');
        if (!c) {
            c = document.createElement('div');
            c.id = 'toast-container';
            document.body.appendChild(c);
        }
        return c;
    }

    const ICONS = {
        success: 'fa-check-circle',
        error:   'fa-times-circle',
        warning: 'fa-exclamation-triangle',
        info:    'fa-info-circle',
    };

    const COLORS = {
        success: { bg: '#ecfdf5', border: '#10b981', icon: '#10b981', text: '#065f46' },
        error:   { bg: '#fef2f2', border: '#ef4444', icon: '#ef4444', text: '#7f1d1d' },
        warning: { bg: '#fffbeb', border: '#f59e0b', icon: '#f59e0b', text: '#78350f' },
        info:    { bg: '#eff6ff', border: '#3b82f6', icon: '#3b82f6', text: '#1e3a5f' },
    };

    /**
     * Show a toast.
     * @param {string} message
     * @param {'success'|'error'|'warning'|'info'} type
     * @param {number} duration  ms before auto-dismiss (default 4000)
     */
    window.showToast = function (message, type = 'success', duration = 4000) {
        const container = getContainer();
        const col = COLORS[type] || COLORS.info;
        const icon = ICONS[type] || ICONS.info;

        const toast = document.createElement('div');
        toast.className = 'toast-item toast-' + type;
        toast.setAttribute('role', 'alert');
        toast.innerHTML = `
            <div class="toast-icon-wrap">
                <i class="fas ${icon}"></i>
            </div>
            <div class="toast-body">
                <span class="toast-msg">${message}</span>
                <div class="toast-progress"></div>
            </div>
            <button class="toast-close" aria-label="Dismiss">
                <i class="fas fa-times"></i>
            </button>
        `;

        // Apply colours via CSS custom props
        toast.style.setProperty('--t-bg',     col.bg);
        toast.style.setProperty('--t-border', col.border);
        toast.style.setProperty('--t-icon',   col.icon);
        toast.style.setProperty('--t-text',   col.text);
        toast.style.setProperty('--t-dur',    duration + 'ms');

        container.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            requestAnimationFrame(() => toast.classList.add('toast-show'));
        });

        // Close button
        toast.querySelector('.toast-close').addEventListener('click', () => dismiss(toast));

        // Auto dismiss
        const timer = setTimeout(() => dismiss(toast), duration);
        toast._timer = timer;
    };

    function dismiss(toast) {
        clearTimeout(toast._timer);
        toast.classList.remove('toast-show');
        toast.classList.add('toast-hide');
        toast.addEventListener('animationend', () => toast.remove(), { once: true });
        // Fallback removal
        setTimeout(() => { if (toast.parentNode) toast.remove(); }, 600);
    }

    // Convenience aliases
    window.showNotificationToast = window.showToast;

})();
