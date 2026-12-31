const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
window.API_BASE = window.API_BASE || (isLocalHost ? 'http://localhost:4455' : 'https://simt-erp-1-new.onrender.com');
