const applicationsEndpoint = `${window.API_BASE || ''}/api/admin/certificate-applications`;
const applicationsBody = document.getElementById('applicationsTableBody');
const applicationsMessage = document.getElementById('applicationsMessage');
const applicationSummary = document.getElementById('applicationSummary');
const detailsDialog = document.getElementById('applicationDetailsDialog');
let applications = [];
let selectedApplicationId = null;

document.getElementById('refreshApplications').addEventListener('click', loadApplications);
document.getElementById('applicationSearch').addEventListener('input', renderApplications);
document.getElementById('closeApplicationDialog').addEventListener('click', () => detailsDialog.close());
document.getElementById('dialogGenerateCertificate').addEventListener('click', () => {
    const application = applications.find(item => item.id === selectedApplicationId);
    if (application) openHardcopyGeneration(application);
});
applicationsBody.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const application = applications.find(item => item.id === Number(button.dataset.applicationId));
    if (!application) return;
    if (button.dataset.action === 'details') await showApplicationDetails(application);
    if (button.dataset.action === 'generate') await openHardcopyGeneration(application);
});

async function loadApplications() {
    applicationsMessage.className = 'applications-message';
    applicationsMessage.textContent = 'Loading pending applications…';
    try {
        const response = await fetch(applicationsEndpoint);
        const result = await response.json().catch(() => []);
        if (!response.ok) throw new Error(result.message || 'Unable to load pending certificate applications.');
        if (!Array.isArray(result)) throw new Error('The certificate applications response was not a list.');
        applications = result;
        renderApplications();
        applicationsMessage.textContent = applications.length
            ? `${applications.length} pending application${applications.length === 1 ? '' : 's'} ready for review.`
            : 'There are no pending certificate applications.';
    } catch (error) {
        applicationsMessage.className = 'applications-message error';
        applicationsMessage.textContent = error.message;
        applications = [];
        applicationsBody.replaceChildren();
        applicationSummary.replaceChildren();
    }
}

function renderApplications() {
    const search = document.getElementById('applicationSearch').value.trim().toLowerCase();
    const filtered = applications.filter(application => [
        application.name, application.fathersName, application.studentCode, application.studentId,
        application.course, application.phoneNumber
    ].join(' ').toLowerCase().includes(search));
    applicationSummary.innerHTML = `<span>Pending applications <strong>${applications.length}</strong></span><span>Showing <strong>${filtered.length}</strong></span>`;
    applicationsBody.innerHTML = filtered.length ? filtered.map(application => `
            <tr>
                <td><strong>${escapeHtml(application.name)}</strong><br><small>Father: ${escapeHtml(application.fathersName)}</small></td>
                <td>${escapeHtml(application.studentCode || application.studentId)}</td>
                <td>${escapeHtml(application.course)}</td>
                <td>${escapeHtml(application.phoneNumber)}</td>
                <td>${application.remainingAmount === null || application.remainingAmount === undefined ? 'Not available' : escapeHtml(`₹${Number(application.remainingAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`)}</td>
                <td><span class="application-status">Pending review</span></td>
                <td>${escapeHtml(formatDate(application.submittedAt))}</td>
                <td class="application-actions">
                    <button type="button" data-action="details" data-application-id="${application.id}" aria-label="View application details"><i class="fas fa-eye"></i> Details</button>
                    <button type="button" class="primary" data-action="generate" data-application-id="${application.id}" aria-label="Generate certificate for ${escapeHtml(application.name)}" ${application.remainingAmount === null || application.remainingAmount === undefined || Number(application.remainingAmount) !== 0 ? 'disabled title="Fee balance must be zero"' : ''}><i class="fas fa-file-alt"></i> Generate</button>
                </td>
            </tr>`).join('')
        : `<tr><td colspan="8">${applications.length ? 'No pending applications match your search.' : 'No pending certificate applications.'}</td></tr>`;
}

async function showApplicationDetails(application) {
    selectedApplicationId = application.id;
    document.getElementById('applicationDetailsContent').textContent = 'Loading application documents…';
    detailsDialog.showModal();
    try {
        const [response, documentsResponse] = await Promise.all([
            fetch(`${applicationsEndpoint}/${application.id}`),
            fetch(`${applicationsEndpoint}/${application.id}/documents`)
        ]);
        const [details, documents] = await Promise.all([
            response.json().catch(() => ({})),
            documentsResponse.json().catch(() => ({}))
        ]);
        if (!response.ok || !documentsResponse.ok) throw new Error(details.message || documents.message || 'Unable to load application documents.');
        document.getElementById('applicationDetailsContent').innerHTML = `
            <div class="application-details">
                <div><label>Student name</label>${escapeHtml(details.name)}</div>
                <div><label>Student ID</label>${escapeHtml(details.studentCode || details.studentId)}</div>
                <div><label>Father's name</label>${escapeHtml(details.fathersName)}</div>
                <div><label>Mother's name</label>${escapeHtml(details.mothersName)}</div>
                <div><label>Date of birth</label>${escapeHtml(details.dateOfBirth)}</div>
                <div><label>Phone number</label>${escapeHtml(details.phoneNumber)}</div>
                <div><label>Course</label>${escapeHtml(details.course)}</div>
                <div><label>Course duration</label>${escapeHtml(details.courseDuration)}</div>
                <div><label>Current fee balance</label>${escapeHtml(details.remainingAmount)}</div>
                <div><label>Address</label>${escapeHtml(details.address)}</div>
                <div><label>Submitted</label>${escapeHtml(formatDate(details.submittedAt))}</div>
                <div><label>Student photo</label><img class="application-photo" src="${documents.photoData}" alt="Student photo"></div>
                <div><label>10th marksheet</label><a href="${documents.marksheetData}" target="_blank" rel="noopener">Open ${escapeHtml(documents.marksheetContentType === 'application/pdf' ? 'PDF marksheet' : 'marksheet image')}</a></div>
            </div>`;
    } catch (error) {
        document.getElementById('applicationDetailsContent').textContent = error.message;
    }
}

async function openHardcopyGeneration(application) {
    const button = document.querySelector(`[data-action="generate"][data-application-id="${application.id}"]`);
    if (button) button.disabled = true;
    try {
        const [response, documentsResponse] = await Promise.all([
            fetch(`${applicationsEndpoint}/${application.id}`),
            fetch(`${applicationsEndpoint}/${application.id}/documents`)
        ]);
        const [details, documents] = await Promise.all([
            response.json().catch(() => ({})),
            documentsResponse.json().catch(() => ({}))
        ]);
        if (!response.ok || !documentsResponse.ok) {
            throw new Error(details.message || documents.message || 'Unable to load the application photo.');
        }
        if (typeof documents.photoData !== 'string' || !/^data:image\/(?:jpeg|png);base64,/i.test(documents.photoData)) {
            throw new Error('The applicant photo is missing or invalid. Please ask the student to upload the photo again.');
        }
        sessionStorage.setItem('certificatePreFillData', JSON.stringify({
            certificateApplicationId: details.id,
            registration: details.studentCode || String(details.studentId),
            rollno: details.studentCode || String(details.studentId),
            name: details.name,
            fathersname: details.fathersName,
            mothersname: details.mothersName,
            dob: dateForInput(details.dateOfBirth),
            certificate: details.course || '',
            duration: details.courseDuration || '',
            photoData: documents.photoData
        }));
        window.location.href = 'hardcopy-certificate.html';
    } catch (error) {
        applicationsMessage.className = 'applications-message error';
        applicationsMessage.textContent = error.message;
        if (button) button.disabled = false;
    }
}

function dateForInput(value) {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}

function formatDate(value) {
    return value ? new Date(value).toLocaleString('en-IN') : '—';
}

function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = value === null || value === undefined ? '—' : String(value);
    return element.innerHTML;
}

loadApplications();
