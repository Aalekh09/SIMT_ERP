document.addEventListener('DOMContentLoaded', async () => {
    initializeStudentTheme();
    document.querySelector('[data-logout]').addEventListener('click', () => {
        window.SahaAuth.clearAuth();
        window.location.replace('login.html');
    });
    document.querySelectorAll('[data-panel]').forEach(button => button.addEventListener('click', () => {
        document.querySelectorAll('[data-panel]').forEach(item => item.classList.remove('active'));
        document.querySelectorAll('.student-panel').forEach(item => item.classList.remove('active'));
        button.classList.add('active');
        document.getElementById(`${button.dataset.panel}-panel`).classList.add('active');
    }));
    document.getElementById('printIdCard').addEventListener('click', () => window.print());
    document.getElementById('refreshFeeData').addEventListener('click', event =>
        refreshStudentFees(event.currentTarget));

    try {
        const [profile, fees, card, certificates, announcements, reminders] = await Promise.all([
            get('/api/student/me/profile'), get('/api/student/me/fees'), get('/api/student/me/id-card'),
            get('/api/student/me/certificates'), get('/api/student/me/announcements'),
            get('/api/student/me/reminders')
        ]);
        renderProfile(profile);
        renderFees(fees);
        renderCard(card);
        renderCertificates(certificates);
        renderUpdates(announcements, reminders);
        initializeIdCardApplication(profile, card).catch(error => {
            const status = document.getElementById('idCardApplicationStatus');
            status.className = 'form-message error';
            status.textContent = `Unable to load ID card application status: ${error.message}`;
            document.getElementById('idCardApplicationForm').hidden = false;
        });
        try {
            const certificateApplication = await get('/api/student/me/certificate-application');
            renderCertificateApplication(profile, fees, certificateApplication);
        } catch (error) {
            const status = document.getElementById('certificateApplicationStatus');
            status.hidden = false;
            status.className = 'form-message error';
            status.textContent = error.message;
            document.getElementById('certificateApplicationMessage').textContent =
                'Certificate application status is temporarily unavailable.';
            document.getElementById('certificateFeeBalance').textContent =
                fees.pendingAmount === null || fees.pendingAmount === undefined
                    ? 'Balance: not available'
                    : `Balance: ${money(fees.pendingAmount)}`;
        }
    } catch (error) {
        const box = document.getElementById('studentError');
        box.hidden = false;
        box.textContent = error.message;
    }
});

async function refreshStudentFees(button) {
    const status = document.getElementById('feeRefreshStatus');
    const icon = button.querySelector('i');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    icon.classList.add('fa-spin');
    status.textContent = 'Refreshing fee records…';
    try {
        const [fees, certificates] = await Promise.all([
            get('/api/student/me/fees'),
            get('/api/student/me/certificates')
        ]);
        renderFees(fees);
        renderCertificates(certificates);
        status.textContent = 'Fee records and course status are up to date.';
    } catch (error) {
        console.error('Error refreshing student fee records:', error);
        status.textContent = error.message || 'Unable to refresh fee records.';
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        icon.classList.remove('fa-spin');
    }
}

function initializeStudentTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    const button = document.getElementById('studentThemeToggle');
    const updateIcon = theme => {
        button.querySelector('i').className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    };
    updateIcon(savedTheme);
    button.addEventListener('click', () => {
        const nextTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', nextTheme);
        localStorage.setItem('theme', nextTheme);
        updateIcon(nextTheme);
    });
}

async function get(path, { timeoutMs } = {}) {
    const controller = timeoutMs ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        const response = await fetch(`${window.API_BASE || ''}${path}`,
            controller ? { signal: controller.signal } : undefined);
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || 'Unable to load student information');
        return body;
    } catch (error) {
        if (controller?.signal.aborted) throw new Error('The request timed out. Please try again.');
        throw error;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
    }
}

const safe = value => value === null || value === undefined || value === '' ? '\u2014' : String(value);
const money = value => `\u20B9${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

function renderProfile(profile) {
    document.getElementById('welcomeName').textContent = safe(profile.name);
    document.getElementById('studentIdBadge').textContent = safe(profile.studentId);
    document.getElementById('sidebarName').textContent = safe(profile.name);
    document.getElementById('sidebarStudentId').textContent = safe(profile.studentId);
    const fields = [
        ['Student ID', profile.studentId], ['Name', profile.name], ['Date of Birth', profile.dob],
        ["Father's Name", profile.fatherName], ["Mother's Name", profile.motherName],
        ['Course', profile.course], ['Duration', profile.courseDuration], ['Email', profile.email],
        ['Phone', profile.phoneNumber], ['Address', profile.address], ['Admission Date', profile.admissionDate]
    ];
    document.getElementById('profileGrid').innerHTML = fields.map(([label, value]) =>
        `<div class="profile-field"><label>${label}</label><strong>${escapeHtml(safe(value))}</strong></div>`).join('');
}

function renderFees(fees) {
    const summary = [
        ['Course', safe(fees.course)], ['Total Fee', money(fees.totalFee)],
        ['Paid', money(fees.paidAmount)], ['Pending', money(fees.pendingAmount)]
    ];
    document.getElementById('feeSummary').innerHTML = summary.map(([label, value]) =>
        `<div class="fee-card"><label>${label}</label><strong>${escapeHtml(value)}</strong></div>`).join('');
    document.getElementById('paymentHistory').innerHTML = fees.paymentHistory.length
        ? fees.paymentHistory.map(item => `<tr><td>${item.paymentDate ? new Date(item.paymentDate).toLocaleDateString('en-IN') : '\u2014'}</td><td>${escapeHtml(safe(item.receiptNumber))}</td><td>${escapeHtml(safe(item.paymentMethod))}</td><td>${escapeHtml(safe(item.status))}</td><td>${money(item.amount)}</td><td><button class="receipt-download" data-receipt-id="${item.id}"><i class="fas fa-download"></i></button></td></tr>`).join('')
        : '<tr><td colspan="6">No payment history available.</td></tr>';
    document.querySelectorAll('[data-receipt-id]').forEach(button => button.addEventListener('click', () =>
        downloadReceipt(button.dataset.receiptId)));
}

function renderCard(card) {
    const photo = card.photo ? `${window.API_BASE || ''}/api/students/photo/${encodeURIComponent(card.photo)}` : '';
    document.getElementById('studentIdCard').innerHTML = `<div class="id-card-top"><div><strong>SIMT</strong><br><small>Saha Institute of Management & Technology</small></div><strong>STUDENT ID CARD</strong></div><div class="id-card-body"><div class="student-avatar">${photo ? `<img src="${photo}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="photo-image-fallback" style="display:none"><i class="fas fa-user-graduate"></i></span>` : '<i class="fas fa-user-graduate"></i>'}</div><div class="id-lines"><h2>${escapeHtml(safe(card.name))}</h2><p><b>ID:</b> ${escapeHtml(safe(card.studentId))}</p><p><b>Course:</b> ${escapeHtml(safe(card.course))}</p><p><b>Duration:</b> ${escapeHtml(safe(card.courseDuration))}</p><p><b>Admitted:</b> ${escapeHtml(safe(card.admissionDate))}</p></div></div>`;
}

async function initializeIdCardApplication(profile, card) {
    const form = document.getElementById('idCardApplicationForm');
    const status = document.getElementById('idCardApplicationStatus');
    const photoInput = form.elements.photo;
    const photoPreview = document.getElementById('idCardApplicationPhotoPreview');
    const submitButton = form.querySelector('button[type="submit"]');
    let previewUrl = null;
    form.elements.name.value = profile.name || '';
    form.elements.fathersName.value = profile.fatherName || '';
    form.elements.dateOfBirth.value = dateForInput(profile.dob);
    form.elements.phoneNumber.value = profile.phoneNumber || '';
    form.elements.address.value = profile.address || '';
    form.elements.batchTime.value = formatBatchTime(card);
    form.hidden = false;
    submitButton.disabled = true;
    status.className = 'form-message';
    status.textContent = 'Checking your application status…';

    photoInput.addEventListener('change', () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = null;
        const file = photoInput.files[0];
        if (!file) {
            photoPreview.hidden = true;
            photoPreview.removeAttribute('src');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            photoInput.value = '';
            photoPreview.hidden = true;
            photoPreview.removeAttribute('src');
            setIdCardApplicationMessage('Passport-size photo must be 2 MB or smaller.', 'error');
            return;
        }
        previewUrl = URL.createObjectURL(file);
        photoPreview.src = previewUrl;
        photoPreview.hidden = false;
    });
    form.addEventListener('submit', submitIdCardApplication);

    let application;
    try {
        application = await get('/api/student/me/id-card-application', { timeoutMs: 8000 });
    } finally {
        submitButton.disabled = false;
    }

    form.elements.name.value = application?.name || form.elements.name.value;
    form.elements.fathersName.value = application?.fathersName || form.elements.fathersName.value;
    form.elements.dateOfBirth.value = dateForInput(application?.dateOfBirth || form.elements.dateOfBirth.value);
    form.elements.phoneNumber.value = application?.phoneNumber || form.elements.phoneNumber.value;
    form.elements.address.value = application?.address || form.elements.address.value;
    form.elements.batchTime.value = application?.batchTime || form.elements.batchTime.value;
    if (application?.status === 'PENDING') {
        status.className = 'form-message pending';
        status.textContent = `Your application was submitted on ${new Date(application.submittedAt).toLocaleString('en-IN')} and is awaiting admin review.`;
        form.hidden = true;
        return;
    }
    if (application?.status === 'APPROVED') {
        status.className = 'form-message success';
        status.textContent = 'Your ID card application has been approved.';
        form.hidden = true;
        return;
    }
    if (application?.status === 'REJECTED') {
        status.className = 'form-message error';
        status.textContent = 'Your previous application was not approved. Update your details, upload a photo, and submit again.';
    } else {
        status.className = 'form-message';
        status.textContent = 'Complete the form to submit your application for admin review.';
    }
    form.hidden = false;
}

function formatBatchTime(card) {
    if (!card.timingStartTime || !card.timingEndTime) return '';
    return `${String(card.timingStartTime).slice(0, 5)} - ${String(card.timingEndTime).slice(0, 5)}`;
}

async function submitIdCardApplication(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setIdCardApplicationMessage('Submitting your application…', '');
    try {
        const response = await fetch(`${window.API_BASE || ''}/api/student/me/id-card-application`, {
            method: 'POST',
            body: new FormData(form)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || 'Unable to submit the ID card application.');
        setIdCardApplicationMessage('Your application has been submitted and is awaiting admin review.', 'success');
        form.hidden = true;
    } catch (error) {
        setIdCardApplicationMessage(error.message, 'error');
    }
}

function setIdCardApplicationMessage(message, state) {
    const status = document.getElementById('idCardApplicationStatus');
    status.className = `form-message${state ? ` ${state}` : ''}`;
    status.textContent = message;
}

function renderCertificates(data) {
    const status = document.getElementById('completionStatus');
    status.classList.toggle('complete', data.courseCompleted);
    status.innerHTML = `<i class="fas ${data.courseCompleted ? 'fa-check-circle' : 'fa-hourglass-half'}"></i> ${data.courseCompleted ? 'Course completed' : 'Course currently in progress'}`;
    document.getElementById('certificateList').innerHTML = data.certificates.map(item =>
        `<div class="portal-list-item"><div><h3>${escapeHtml(safe(item.type))}</h3><p>Issued ${escapeHtml(safe(item.issueDate))}${item.grade ? ` · Grade ${escapeHtml(item.grade)}` : ''}</p></div><span class="item-badge success">${escapeHtml(safe(item.status))}</span></div>`).join('');
}

function renderCertificateApplication(profile, fees, data) {
    const message = document.getElementById('certificateApplicationMessage');
    const balance = Number(fees.pendingAmount);
    document.getElementById('certificateFeeBalance').textContent =
        fees.pendingAmount === null || fees.pendingAmount === undefined
            ? 'Balance: not available'
            : `Balance: ${money(fees.pendingAmount)}`;
    message.textContent = data.message;

    const form = document.getElementById('certificateApplicationForm');
    const status = document.getElementById('certificateApplicationStatus');
    const application = data.application;
    if (application?.status === 'PENDING') {
        status.hidden = false;
        status.className = 'form-message success';
        status.textContent = `Your application was submitted on ${new Date(application.submittedAt).toLocaleString('en-IN')} and is pending review.`;
        return;
    }
    if (application?.status === 'CERTIFICATE_GENERATED') {
        status.hidden = false;
        status.className = 'form-message success';
        status.textContent = `Your certificate was generated (CERT-${application.generatedCertificateId}).`;
    }
    if (!data.eligible || balance !== 0) return;

    form.hidden = false;
    form.elements.name.value = profile.name || '';
    form.elements.fathersName.value = profile.fatherName || '';
    form.elements.mothersName.value = profile.motherName || '';
    form.elements.dateOfBirth.value = dateForInput(profile.dob);
    form.elements.phoneNumber.value = profile.phoneNumber || '';

    const photoInput = form.elements.photo;
    photoInput.addEventListener('change', () => {
        const file = photoInput.files[0];
        const preview = document.getElementById('certificateApplicationPhotoPreview');
        if (!file) {
            preview.hidden = true;
            preview.removeAttribute('src');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            photoInput.value = '';
            showCertificateApplicationMessage('Student photo must be 2 MB or smaller.', false);
            preview.hidden = true;
            preview.removeAttribute('src');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            preview.src = reader.result;
            preview.hidden = false;
        };
        reader.onerror = () => showCertificateApplicationMessage('Unable to preview the selected photo.', false);
        reader.readAsDataURL(file);
    });

    form.elements.marksheet.addEventListener('change', event => {
        const file = event.target.files[0];
        if (file && file.size > 4 * 1024 * 1024) {
            event.target.value = '';
            showCertificateApplicationMessage('10th marksheet must be 4 MB or smaller.', false);
        }
    });
    form.addEventListener('submit', submitCertificateApplication);
}

function dateForInput(value) {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}

async function submitCertificateApplication(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const message = document.getElementById('certificateApplicationStatus');
    message.hidden = false;
    message.className = 'form-message';
    message.textContent = 'Submitting your application…';
    try {
        const response = await fetch(`${window.API_BASE || ''}/api/student/me/certificate-application`, {
            method: 'POST',
            body
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || 'Unable to submit the application.');
        message.className = 'form-message success';
        message.textContent = 'Your certificate application was submitted successfully and is pending review.';
        form.hidden = true;
        document.getElementById('certificateApplicationMessage').textContent = result.message;
        form.reset();
        const preview = document.getElementById('certificateApplicationPhotoPreview');
        preview.hidden = true;
        preview.removeAttribute('src');
        preview.src = '';
    } catch (error) {
        message.className = 'form-message error';
        message.textContent = error.message;
    }
}

function showCertificateApplicationMessage(text, success) {
    const message = document.getElementById('certificateApplicationStatus');
    message.hidden = false;
    message.className = `form-message ${success ? 'success' : 'error'}`;
    message.textContent = text;
}

function renderUpdates(announcements, reminders) {
    document.getElementById('reminderList').innerHTML = reminders.map(item =>
        `<div class="portal-list-item"><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.message)}</p></div><span class="item-badge warning">Action required</span></div>`).join('');
    document.getElementById('announcementList').innerHTML = announcements.map(item =>
        `<div class="portal-list-item"><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.message)}</p></div><span class="item-badge">${new Date(item.publishedAt).toLocaleDateString('en-IN')}</span></div>`).join('');
}

function renderSessions(sessions) {
    document.getElementById('sessionList').innerHTML = sessions.map(item =>
        `<div class="portal-list-item"><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.device || 'Unknown device')}<br>Expires ${new Date(item.expiresAt).toLocaleString('en-IN')}</p></div><span class="item-badge success">Active</span></div>`).join('');
}

function initializePasswordForm() {
    document.getElementById('changePasswordForm').addEventListener('submit', async event => {
        event.preventDefault();
        const message = document.getElementById('passwordMessage');
        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        if (newPassword !== document.getElementById('confirmPassword').value) {
            message.className = 'form-message error'; message.textContent = 'New passwords do not match.'; return;
        }
        try {
            const response = await fetch(`${window.API_BASE || ''}/api/student/me/security/change-password`, {
                method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({currentPassword,newPassword})
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(body.message || 'Unable to change password');
            event.target.reset(); message.className = 'form-message success'; message.textContent = body.message;
        } catch (error) { message.className = 'form-message error'; message.textContent = error.message; }
    });
}

async function downloadReceipt(paymentId) {
    const receipt = await get(`/api/student/me/receipts/${paymentId}`);
    const content = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${escapeHtml(safe(receipt.receiptNumber))}</title><style>body{font-family:Arial;padding:40px;color:#172033}.receipt{max-width:650px;margin:auto;border:1px solid #ddd;padding:30px}h1{color:#1d4ed8}.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #eee}</style></head><body><div class="receipt"><h1>Saha Institute</h1><h2>Payment Receipt</h2><div class="row"><span>Receipt</span><b>${escapeHtml(safe(receipt.receiptNumber))}</b></div><div class="row"><span>Date</span><b>${receipt.paymentDate ? new Date(receipt.paymentDate).toLocaleString('en-IN') : '\u2014'}</b></div><div class="row"><span>Method</span><b>${escapeHtml(safe(receipt.paymentMethod))}</b></div><div class="row"><span>Status</span><b>${escapeHtml(safe(receipt.status))}</b></div><div class="row"><span>Amount</span><b>${money(receipt.amount)}</b></div></div></body></html>`;
    const url = URL.createObjectURL(new Blob([content], {type:'text/html'}));
    const link = document.createElement('a'); link.href = url; link.download = `Receipt_${receipt.receiptNumber || paymentId}.html`; link.click(); URL.revokeObjectURL(url);
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value;
    return div.innerHTML;
}
