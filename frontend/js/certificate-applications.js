const applicationsEndpoint = `${window.API_BASE || ''}/api/admin/certificate-applications`;
const applicationsBody = document.getElementById('applicationsTableBody');
const applicationsMessage = document.getElementById('applicationsMessage');
const detailsDialog = document.getElementById('applicationDetailsDialog');
let applications = [];
let selectedApplicationId = null;

document.getElementById('refreshApplications').addEventListener('click', loadApplications);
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
        applications = result;
        applicationsBody.innerHTML = applications.map(application => `
            <tr>
                <td>${escapeHtml(application.name)}</td>
                <td>${escapeHtml(application.studentCode || application.studentId)}</td>
                <td>${escapeHtml(application.course)}</td>
                <td>${escapeHtml(application.phoneNumber)}</td>
                <td>${application.remainingAmount === null || application.remainingAmount === undefined ? 'Not available' : escapeHtml(`₹${Number(application.remainingAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`)}</td>
                <td>${escapeHtml(formatDate(application.submittedAt))}</td>
                <td class="application-actions">
                    <button type="button" data-action="details" data-application-id="${application.id}"><i class="fas fa-eye"></i> Details</button>
                    <button type="button" class="primary" data-action="generate" data-application-id="${application.id}" ${application.remainingAmount === null || application.remainingAmount === undefined || Number(application.remainingAmount) !== 0 ? 'disabled title="Fee balance must be zero"' : ''}><i class="fas fa-file-alt"></i> Generate</button>
                </td>
            </tr>`).join('');
        applicationsMessage.textContent = applications.length
            ? `${applications.length} pending application${applications.length === 1 ? '' : 's'}.`
            : 'There are no pending certificate applications.';
    } catch (error) {
        applicationsMessage.className = 'applications-message error';
        applicationsMessage.textContent = error.message;
        applicationsBody.replaceChildren();
    }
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
