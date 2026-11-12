const applicationsEndpoint = `${window.API_BASE || ''}/api/admin/id-card-applications`;
const applicationsBody = document.getElementById('applicationsTableBody');
const applicationsMessage = document.getElementById('applicationsMessage');
const detailsDialog = document.getElementById('applicationDetailsDialog');
let applications = [];
let selectedApplicationId = null;
let photoObjectUrl = null;

document.getElementById('refreshApplications').addEventListener('click', loadApplications);
document.getElementById('applicationSearch').addEventListener('input', renderApplications);
document.getElementById('applicationStatusFilter').addEventListener('change', renderApplications);
document.getElementById('closeApplicationDialog').addEventListener('click', () => detailsDialog.close());
detailsDialog.addEventListener('close', clearApplicationPhoto);
document.getElementById('dialogApproveApplication').addEventListener('click', () =>
    reviewApplication(selectedApplicationId, 'APPROVED'));
document.getElementById('dialogRejectApplication').addEventListener('click', () =>
    reviewApplication(selectedApplicationId, 'REJECTED'));
applicationsBody.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const applicationId = Number(button.dataset.applicationId);
    if (button.dataset.action === 'details') await showApplicationDetails(applicationId);
    if (button.dataset.action === 'approve') await reviewApplication(applicationId, 'APPROVED');
    if (button.dataset.action === 'reject') await reviewApplication(applicationId, 'REJECTED');
});

async function loadApplications() {
    applicationsMessage.className = 'applications-message';
    applicationsMessage.textContent = 'Loading ID card applications…';
    try {
        const response = await fetch(applicationsEndpoint);
        const result = await response.json().catch(() => []);
        if (!response.ok) throw new Error(result.message || 'Unable to load ID card applications.');
        applications = result;
        renderApplications();
        const pending = applications.filter(item => item.status === 'PENDING').length;
        applicationsMessage.textContent = applications.length
            ? `${applications.length} application${applications.length === 1 ? '' : 's'} loaded; ${pending} pending review.`
            : 'No ID card applications have been submitted.';
    } catch (error) {
        applicationsMessage.className = 'applications-message error';
        applicationsMessage.textContent = error.message;
        applications = [];
        applicationsBody.replaceChildren();
        document.getElementById('applicationSummary').replaceChildren();
    }
}

function renderApplications() {
    const search = document.getElementById('applicationSearch').value.trim().toLowerCase();
    const statusFilter = document.getElementById('applicationStatusFilter').value;
    const counts = ['PENDING', 'APPROVED', 'REJECTED'].map(status =>
        `<span>${status.charAt(0) + status.slice(1).toLowerCase()}: <strong>${applications.filter(item => item.status === status).length}</strong></span>`
    ).join('');
    document.getElementById('applicationSummary').innerHTML = `<span>Total: <strong>${applications.length}</strong></span>${counts}`;

    const filtered = applications.filter(application => {
        if (statusFilter !== 'ALL' && application.status !== statusFilter) return false;
        const searchable = [application.name, application.fathersName, application.studentCode,
            application.studentId, application.phoneNumber, application.batchTime].join(' ').toLowerCase();
        return searchable.includes(search);
    });
    applicationsBody.innerHTML = filtered.length ? filtered.map(application => `
        <tr>
            <td><strong>${escapeHtml(application.name)}</strong><br><small>${escapeHtml(application.fathersName)}</small></td>
            <td>${escapeHtml(application.studentCode || application.studentId)}</td>
            <td>${escapeHtml(formatDate(application.dateOfBirth, false))}</td>
            <td>${escapeHtml(application.phoneNumber)}</td>
            <td>${escapeHtml(application.batchTime)}</td>
            <td><span class="application-status ${application.status.toLowerCase()}">${escapeHtml(application.status)}</span></td>
            <td>${escapeHtml(formatDate(application.submittedAt))}</td>
            <td class="application-actions">
                <button type="button" data-action="details" data-application-id="${application.id}"><i class="fas fa-eye"></i> Details & photo</button>
                ${application.status === 'PENDING' ? `
                    <button type="button" class="approve-action" data-action="approve" data-application-id="${application.id}" aria-label="Approve application"><i class="fas fa-check"></i></button>
                    <button type="button" class="reject-action" data-action="reject" data-application-id="${application.id}" aria-label="Reject application"><i class="fas fa-times"></i></button>` : ''}
            </td>
        </tr>`).join('') : '<tr><td colspan="8">No applications match this search or status.</td></tr>';
}

async function showApplicationDetails(applicationId) {
    selectedApplicationId = applicationId;
    const content = document.getElementById('applicationDetailsContent');
    content.textContent = 'Loading application details and photo…';
    document.getElementById('dialogApproveApplication').hidden = true;
    document.getElementById('dialogRejectApplication').hidden = true;
    detailsDialog.showModal();
    try {
        const response = await fetch(`${applicationsEndpoint}/${applicationId}`);
        const details = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(details.message || 'Unable to load application details.');
        const photoResponse = await fetch(`${applicationsEndpoint}/${applicationId}/photo`);
        if (!photoResponse.ok) {
            const photoError = await photoResponse.json().catch(() => ({}));
            throw new Error(photoError.message || 'Unable to load the applicant photo.');
        }
        const photo = await photoResponse.blob();
        if (!['image/jpeg', 'image/png'].includes(photo.type)) {
            throw new Error('The saved application photo has an unsupported format.');
        }
        clearApplicationPhoto();
        photoObjectUrl = URL.createObjectURL(photo);
        content.innerHTML = `
            <div class="application-details">
                <div class="id-card-photo-detail"><label>Passport-size photo</label><img src="${photoObjectUrl}" alt="Applicant passport-size photo"></div>
                <div><label>Student name</label>${escapeHtml(details.name)}</div>
                <div><label>Student ID</label>${escapeHtml(details.studentCode || details.studentId)}</div>
                <div><label>Father's name</label>${escapeHtml(details.fathersName)}</div>
                <div><label>Date of birth</label>${escapeHtml(formatDate(details.dateOfBirth, false))}</div>
                <div><label>Contact number</label>${escapeHtml(details.phoneNumber)}</div>
                <div><label>Batch time</label>${escapeHtml(details.batchTime)}</div>
                <div><label>Course</label>${escapeHtml(details.course)}</div>
                <div><label>Address</label>${escapeHtml(details.address)}</div>
                <div><label>Status</label><span class="application-status ${details.status.toLowerCase()}">${escapeHtml(details.status)}</span></div>
                <div><label>Submitted</label>${escapeHtml(formatDate(details.submittedAt))}</div>
                <div><label>Reviewed</label>${escapeHtml(formatDate(details.reviewedAt))}</div>
            </div>`;
        const pending = details.status === 'PENDING';
        document.getElementById('dialogApproveApplication').hidden = !pending;
        document.getElementById('dialogRejectApplication').hidden = !pending;
    } catch (error) {
        clearApplicationPhoto();
        content.textContent = error.message;
    }
}

async function reviewApplication(applicationId, status) {
    if (!applicationId) return;
    const application = applications.find(item => item.id === applicationId);
    if (!application || application.status !== 'PENDING') return;
    const action = status.toLowerCase();
    if (!window.confirm(`Are you sure you want to ${action} this ID card application?`)) return;
    applicationsMessage.className = 'applications-message';
    applicationsMessage.textContent = `Updating application…`;
    try {
        const response = await fetch(`${applicationsEndpoint}/${applicationId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || `Unable to ${action} the application.`);
        const index = applications.findIndex(item => item.id === applicationId);
        if (index >= 0) applications[index] = result;
        if (detailsDialog.open) detailsDialog.close();
        renderApplications();
        const outcome = status === 'APPROVED' ? 'approved' : 'rejected';
        applicationsMessage.className = 'applications-message';
        applicationsMessage.textContent = `Application ${outcome} successfully.`;
    } catch (error) {
        applicationsMessage.className = 'applications-message error';
        applicationsMessage.textContent = error.message;
    }
}

function clearApplicationPhoto() {
    if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
    photoObjectUrl = null;
}

function formatDate(value, includeTime = true) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('en-IN', includeTime ? {} : { dateStyle: 'medium' });
}

function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    return element.innerHTML;
}

loadApplications();
