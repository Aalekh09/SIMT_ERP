// Payment page chrome uses the ERP's existing styles and saved theme.
document.documentElement.setAttribute('data-theme', localStorage.getItem('theme') || 'light');
const paymentMenu = document.getElementById('sidePanel');
const paymentOverlay = document.getElementById('mobileMenuOverlay');
const paymentMenuButton = document.getElementById('mobileMenuToggle');
function closePaymentMenu() {
    paymentMenu.classList.remove('mobile-active');
    paymentOverlay.classList.remove('active');
    document.body.classList.remove('mobile-menu-open');
    paymentMenuButton.setAttribute('aria-expanded', 'false');
}
paymentMenuButton.addEventListener('click', () => {
    const open = paymentMenu.classList.toggle('mobile-active');
    paymentOverlay.classList.toggle('active', open);
    document.body.classList.toggle('mobile-menu-open', open);
    paymentMenuButton.setAttribute('aria-expanded', String(open));
});
paymentOverlay.addEventListener('click', closePaymentMenu);
document.addEventListener('keydown', event => { if (event.key === 'Escape') closePaymentMenu(); });
function updatePaymentClock() {
    const now = new Date();
    document.getElementById('titlebar-date').textContent = now.toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    });
    document.getElementById('titlebar-time').textContent = now.toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit'
    });
}
updatePaymentClock();
setInterval(updatePaymentClock, 30000);
