// Helper: Title Case
function titleCase(str) {
    return str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
}

let certificateApplicationId = null;
let certificateApplicationPhotoData = null;

// Function to check for pre-fill data and populate the form
async function checkAndPreFillForm() {
    console.log('Checking for pre-fill data...');
    
    const preFillData = sessionStorage.getItem('certificatePreFillData');
    if (preFillData) {
        try {
            const data = JSON.parse(preFillData);
            console.log('Pre-fill data found:', data);
            if (data.certificateApplicationId) {
                certificateApplicationId = data.certificateApplicationId;
                certificateApplicationPhotoData = data.photoData || null;
                if (!isSupportedPhotoData(certificateApplicationPhotoData)) {
                    const photoResponse = await fetch(`${window.API_BASE || ''}/api/admin/certificate-applications/${certificateApplicationId}/photo`);
                    if (!photoResponse.ok) throw new Error('Unable to load the certificate applicant photo.');
                    certificateApplicationPhotoData = (await photoResponse.text()).trim();
                }
                if (!isSupportedPhotoData(certificateApplicationPhotoData)) {
                    throw new Error('The certificate applicant photo is missing or invalid. Please return to Pending Certificate and try again.');
                }
            }
            
            // Pre-fill the form fields
            const form = document.getElementById('certificateForm');
            if (form) {
                // Student Information
                if (data.registration) document.getElementById('registration').value = data.registration;
                if (data.name) document.getElementById('name').value = data.name.toUpperCase();
                if (data.fathersname) document.getElementById('fathersname').value = data.fathersname.toUpperCase();
                if (data.mothersname) document.getElementById('mothersname').value = data.mothersname.toUpperCase();
                if (data.dob) document.getElementById('dob').value = data.dob;
                if (data.rollno) document.getElementById('rollno').value = data.rollno;
                
                // Academic Information
                if (data.erollno) document.getElementById('erollno').value = data.erollno;
                if (data.IssueSession) document.getElementById('IssueSession').value = data.IssueSession;
                if (data.duration) document.getElementById('duration').value = data.duration;
                if (data.performance) document.getElementById('performance').value = data.performance;
                if (data.certificate) setCertificateCourseValue(data.certificate);
                if (data.Grade) document.getElementById('Grade').value = data.Grade;
                
                // Issue Information
                if (data.IssueDay) document.getElementById('IssueDay').value = data.IssueDay;
                if (data.IssueMonth) document.getElementById('IssueMonth').value = data.IssueMonth;
                if (data.IssueYear) document.getElementById('IssueYear').value = data.IssueYear;
                if (certificateApplicationPhotoData) {
                    const fileInputLabel = document.querySelector('.file-input-label');
                    if (fileInputLabel) fileInputLabel.textContent = 'Applicant photo loaded';
                    updatePhotoPreview(certificateApplicationPhotoData);
                }
                
                console.log('Form pre-filled successfully');
                
                // Show notification
                showPreFillNotification(data.name);
                
                // Scroll to the form
                setTimeout(() => {
                    form.scrollIntoView({ behavior: 'smooth' });
                }, 500);
            }
            
            // Clear the session storage data after use
            sessionStorage.removeItem('certificatePreFillData');
            
        } catch (error) {
            console.error('Error parsing pre-fill data:', error);
            alert(error.message || 'Unable to load the certificate application.');
            sessionStorage.removeItem('certificatePreFillData');
        }
    }
}

function setCertificateCourseValue(course) {
    const select = document.getElementById('certificate');
    if (![...select.options].some(option => option.value === course)) {
        select.add(new Option(course, course));
    }
    select.value = course;
}

function isSupportedPhotoData(photoData) {
    return typeof photoData === 'string' && /^data:image\/(?:jpeg|png);base64,/i.test(photoData);
}

// Function to show pre-fill notification
function showPreFillNotification(studentName) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'prefill-notification';
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-check-circle"></i>
            <span>Certificate form pre-filled for ${studentName.toUpperCase()}</span>
            <button class="notification-close" onclick="this.parentElement.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;
    
    // Add animation styles
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        .prefill-notification .notification-content {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .prefill-notification .notification-close {
            background: none;
            border: none;
            color: white;
            cursor: pointer;
            padding: 0;
            margin-left: 10px;
        }
    `;
    document.head.appendChild(style);
    
    // Add to page
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Test function to manually show certificate details panel
function testCertificateDetails() {
    console.log('Test function called');
    const testData = {
        name: 'John Doe',
        registration: 'REG123456',
        certificate: 'Computer Science',
        Grade: 'A+'
    };
    
    console.log('Showing test certificate details with data:', testData);
    showCertificateDetails(testData, 'TEST-CERT-001');
}

// Global variable to store the last generated PDF
let lastGeneratedPDF = null;
let editingCertificateId = null;
let editingCertificatePhotoData = null;

// Reusable function to generate PDF from certificate data
async function generateCertificatePDF(data, photoFile = null) {
    try {
        // Prepare QR data as a formatted string for readability
        const verificationBase = new URL('verify-certificate.html', window.location.href);
        verificationBase.searchParams.set('id', data.certificateId || data.registration || '');
        const qrDataString = verificationBase.toString();

        // Generate QR code
        const qrDataUrl = await new Promise((resolve, reject) => {
            QRCode.toDataURL(qrDataString, { width: 200, margin: 2 }, (err, url) => {
                if (err) reject(err);
                else resolve(url);
            });
        });
        
        // Generate barcode (using registration number for reliability)
        JsBarcode("#barcodeCanvas", data.registration || '', { format: "CODE128", displayValue: false });
        const barcodeDataUrl = document.getElementById('barcodeCanvas').toDataURL("image/png");
        
        // Watermark
        const watermarkCanvas = document.getElementById('watermarkCanvas');
        const ctx = watermarkCanvas.getContext('2d');
        ctx.clearRect(0, 0, 400, 400);
        ctx.fillStyle = 'rgba(200, 200, 200, 0.1)';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SAHA INSTITUTE', 200, 200);
        const watermarkDataUrl = watermarkCanvas.toDataURL('image/png');
        
        // Photo
        let photoDataUrl = typeof photoFile === 'string' ? photoFile : watermarkDataUrl;
        if (photoFile) {
            if (typeof photoFile !== 'string') {
                photoDataUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(reader.error || new Error('Unable to read the student photo'));
                    reader.readAsDataURL(photoFile);
                });
            }
        }
        
        // Generate PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', margin: 1 });
        
        // Add images
        doc.addImage(barcodeDataUrl, 'PNG', 450, 70, 85, 14);
        doc.addImage(qrDataUrl, 'JPEG', 80, 100, 85, 80);
        const photoFormat = photoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(photoDataUrl, photoFormat, 450, 100, 85, 70);
        
        // Add text fields
        doc.setFontSize(14);
        doc.text(`${data.registration || ''}`, 80, 80);
        doc.text(`${titleCase(data.name || '')}`, 220, 180);
        doc.text(`${titleCase(data.fathersname || '')}`, 220, 205);
        doc.text(`${titleCase(data.mothersname || '')}`, 220, 230);
        doc.text(`${data.dob || ''}`, 440, 230);
        doc.text(`${data.rollno || ''}`, 145, 260);
        doc.text(`${data.erollno || ''}`, 310, 260);
        doc.text(`${data.IssueSession || ''}`, 440, 260);
        doc.text(`${data.duration || ''}`, 220, 290);
        doc.text(`${titleCase(data.performance || '')}`, 345, 340);
        doc.setFont("helvetica", "bold");
        doc.text(`${titleCase(data.certificate || '')}`, 300, 430, null, null, "center");
        
        // Table Headers
        const tableStartY = 465;
        const pageWidth = doc.internal.pageSize.width;
        const rectangleWidth = 440;
        const x = ((pageWidth - rectangleWidth) / 2) + 10;
        doc.setFontSize(11);
        doc.setLineWidth(2);
        doc.rect(x, tableStartY, rectangleWidth, 15);
        doc.text("S.NO", 95, tableStartY + 10);
        doc.text("Subject", 130, tableStartY + 10);
        doc.text("Total", 330, tableStartY + 10);
        doc.text("Theory", 365, tableStartY + 10);
        doc.text("Practical", 410, tableStartY + 10);
        doc.text("Obtained", 465, tableStartY + 10);
        
        // Add Rows
        const rows = data.rows || [];
        let totalTheory = 0;
        let totalPractical = 0;
        let totalObtained = 0;
        const maxRows = 6;
        let maxMarks = 0;
        doc.setFont("times", "normal");
        for (let index = 0; index < maxRows; index++) {
            const rowY = tableStartY + 15 + index * 15;
            doc.rect(x, rowY, rectangleWidth, 15);
            if (rows[index] !== undefined) {
                doc.text(`${index + 1}`, 95, rowY + 10);
                doc.text(`${rows[index].subject || ""}`, 130, rowY + 10);
                doc.text(`100`, 330, rowY + 10);
                doc.text(`${rows[index].theory || ""}`, 365, rowY + 10);
                doc.text(`${rows[index].practical || ""}`, 410, rowY + 10);
                doc.text(`${rows[index].obtained || ""}`, 465, rowY + 10);
                maxMarks += 100;
                totalTheory += rows[index].theory ? parseInt(rows[index].theory, 10) : 0;
                totalPractical += rows[index].practical ? parseInt(rows[index].practical, 10) : 0;
                totalObtained += rows[index].obtained ? parseInt(rows[index].obtained, 10) : 0;
            }
        }
        
        // Add Total Row
        const totalRowY = tableStartY + 15 + maxRows * 15;
        doc.rect(x, totalRowY, rectangleWidth, 15);
        doc.text("Total", 130, totalRowY + 10);
        doc.text(`${maxMarks}`, 320, totalRowY + 10);
        doc.text(`${totalTheory}`, 365, totalRowY + 10);
        doc.text(`${totalPractical}`, 410, totalRowY + 10);
        doc.text(`${totalObtained}`, 465, totalRowY + 10);
        
        // Add Issue Details
        doc.setFontSize(16);
        doc.text(`${data.Grade || ''}`, 240, 610);
        doc.text(`${data.IssueDay || ''}`, 240, 635);
        doc.text(` ${titleCase(data.IssueMonth || '')} ${data.IssueYear || ''}`, 355, 635);
        
        // Generate PDF blob
        const pdfBlob = doc.output('blob');
        return pdfBlob;
    } catch (error) {
        console.error('Error generating PDF:', error);
        throw error;
    }
}

// Function to convert backend certificate data to frontend format
function convertCertificateDataToFormData(certificate) {
    let rows = [];
    if (certificate.subjectRowsJson) {
        rows = JSON.parse(certificate.subjectRowsJson);
        if (!Array.isArray(rows)) throw new Error('Stored certificate subject rows are invalid');
    }
    return {
        name: certificate.studentName || '',
        fathersname: certificate.fathersName || '',
        mothersname: certificate.mothersName || '',
        dob: certificate.dateOfBirth || '',
        registration: certificate.registrationNumber || '',
        rollno: certificate.rollNumber || '',
        erollno: certificate.examRollNumber || '',
        IssueSession: certificate.issueSession || '',
        duration: certificate.courseDuration || '',
        performance: certificate.performance || '',
        certificate: certificate.type || '',
        Grade: certificate.grade || '',
        IssueDay: certificate.issueDay || new Date().getDate(),
        IssueMonth: certificate.issueMonth || new Date().toLocaleString('default', { month: 'long' }),
        IssueYear: certificate.issueYear || new Date().getFullYear(),
        rows
    };
}

async function loadCertificatePhoto(certificateId) {
    const response = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}/photo`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Failed to fetch the saved certificate photo');
    return response.text();
}

function updatePhotoPreview(photoData) {
    const photoPreview = document.getElementById('photoPreview');
    if (!photoPreview) return;
    if (photoData) {
        photoPreview.src = photoData;
        photoPreview.style.display = 'block';
    } else {
        photoPreview.removeAttribute('src');
        photoPreview.style.display = 'none';
    }
}

// Function to show certificate details panel
function showCertificateDetails(data, certificateId, pdfBlob = null) {
    console.log('showCertificateDetails called with:', data, certificateId);
    
    const detailsPanel = document.getElementById('certificateDetailsPanel');
    console.log('Details panel element:', detailsPanel);
    
    if (!detailsPanel) {
        console.error('Certificate details panel not found!');
        return;
    }
    
    // Store the PDF blob for download functionality
    if (pdfBlob) {
        lastGeneratedPDF = pdfBlob;
    }
    
    // Show the certificate details panel
    detailsPanel.style.display = 'block';
    
    // Populate certificate details with null checks
    const detailStudentName = document.getElementById('detailStudentName');
    const detailRegistrationNo = document.getElementById('detailRegistrationNo');
    const detailIssueDate = document.getElementById('detailIssueDate');
    const detailCertificateId = document.getElementById('detailCertificateId');
    const detailCourseName = document.getElementById('detailCourseName');
    const detailGrade = document.getElementById('detailGrade');
    const detailStatus = document.getElementById('detailStatus');
    const detailFatherName = document.getElementById('detailFatherName');
    const detailMotherName = document.getElementById('detailMotherName');
    const detailPerformance = document.getElementById('detailPerformance');
    const detailDuration = document.getElementById('detailDuration');
    const detailIssueSession = document.getElementById('detailIssueSession');
    const certificateTimestamp = document.getElementById('certificateTimestamp');
    
    if (detailStudentName) detailStudentName.textContent = titleCase(data.name);
    if (detailRegistrationNo) detailRegistrationNo.textContent = data.registration;
    if (detailIssueDate) detailIssueDate.textContent = new Date().toLocaleDateString();
    if (detailCertificateId) detailCertificateId.textContent = certificateId || 'CERT-' + data.registration;
    if (detailCourseName) detailCourseName.textContent = titleCase(data.certificate);
    if (detailGrade) detailGrade.textContent = data.Grade;
    if (detailStatus) detailStatus.textContent = 'Issued';
    if (detailFatherName) detailFatherName.textContent = titleCase(data.fathersname || '-');
    if (detailMotherName) detailMotherName.textContent = titleCase(data.mothersname || '-');
    if (detailPerformance) detailPerformance.textContent = titleCase(data.performance || '-');
    if (detailDuration) detailDuration.textContent = data.duration || '-';
    if (detailIssueSession) detailIssueSession.textContent = data.IssueSession || '-';
    if (certificateTimestamp) certificateTimestamp.textContent = `Last updated: ${new Date().toLocaleString()}`;
    
    // Update status badge
    const statusElement = document.getElementById('certificateStatus');
    if (statusElement) {
        statusElement.textContent = 'Issued';
        statusElement.className = 'certificate-status status-issued';
    }
    
    console.log('Certificate details populated successfully');
    console.log('Certificate details panel updated');
}

// Function to load existing certificate data
let certificatePage = 0;
let certificatePageSize = 10;
let certificateSearch = '';
let certificateStatus = '';
let certificateSearchTimer;

async function loadExistingCertificates(page = certificatePage) {
    try {
        const query = new URLSearchParams({ page, size: certificatePageSize, search: certificateSearch, status: certificateStatus });
        const response = await fetch(`${window.API_BASE || ''}/api/certificates?${query}`);
        
        if (response.ok) {
            const result = await response.json();
            if (!Array.isArray(result.content)) throw new Error('Certificate pagination requires the updated backend. Restart the backend and refresh this page.');
            if (page > 0 && page >= result.totalPages) return loadExistingCertificates(Math.max(0, result.totalPages - 1));
            certificatePage = page;
            populateCertificatesTable(result.content, result.totalElements);
            updateCertificatePager(result);
            updateCertificateTimestamp();
        } else {
            console.error('Failed to load certificates');
            populateCertificatesTable([], 0);
        }
    } catch (error) {
        console.error('Error loading certificates:', error);
        populateCertificatesTable([], 0);
    }
}

// Function to display certificate data in the panel
function displayCertificateData(certificate) {
    console.log('Displaying certificate data:', certificate);
    
    // Add null checks for all elements
    const detailStudentName = document.getElementById('detailStudentName');
    const detailRegistrationNo = document.getElementById('detailRegistrationNo');
    const detailIssueDate = document.getElementById('detailIssueDate');
    const detailCertificateId = document.getElementById('detailCertificateId');
    const detailCourseName = document.getElementById('detailCourseName');
    const detailGrade = document.getElementById('detailGrade');
    const detailStatus = document.getElementById('detailStatus');
    const detailFatherName = document.getElementById('detailFatherName');
    const detailMotherName = document.getElementById('detailMotherName');
    const detailPerformance = document.getElementById('detailPerformance');
    const detailDuration = document.getElementById('detailDuration');
    const detailIssueSession = document.getElementById('detailIssueSession');
    const certificateTimestamp = document.getElementById('certificateTimestamp');
    const statusElement = document.getElementById('certificateStatus');
    
    if (detailStudentName) detailStudentName.textContent = certificate.studentName || certificate.student?.name || 'Unknown Student';
    if (detailRegistrationNo) detailRegistrationNo.textContent = certificate.registrationNumber || '-';
    if (detailIssueDate) detailIssueDate.textContent = certificate.issueDate ? new Date(certificate.issueDate).toLocaleDateString() : '-';
    if (detailCertificateId) detailCertificateId.textContent = certificate.id ? 'CERT-' + certificate.id : '-';
    if (detailCourseName) detailCourseName.textContent = certificate.type || '-';
    if (detailGrade) detailGrade.textContent = certificate.grade || '-';
    if (detailStatus) detailStatus.textContent = certificate.status || 'Active';
    if (detailFatherName) detailFatherName.textContent = certificate.fathersName || '-';
    if (detailMotherName) detailMotherName.textContent = certificate.mothersName || '-';
    if (detailPerformance) detailPerformance.textContent = certificate.performance || '-';
    if (detailDuration) detailDuration.textContent = certificate.courseDuration || '-';
    if (detailIssueSession) detailIssueSession.textContent = certificate.issueSession || '-';
    if (certificateTimestamp) certificateTimestamp.textContent = `Last updated: ${certificate.issueDate ? new Date(certificate.issueDate).toLocaleString() : 'Unknown'}`;
    
    // Update status badge
    if (statusElement) {
        statusElement.textContent = certificate.status || 'Active';
        statusElement.className = `certificate-status ${certificate.status === 'Issued' ? 'status-issued' : 'status-pending'}`;
    }
}

// Function to display empty certificate data
function displayEmptyCertificateData() {
    console.log('Displaying empty certificate data');
    
    // Add null checks for all elements
    const detailStudentName = document.getElementById('detailStudentName');
    const detailRegistrationNo = document.getElementById('detailRegistrationNo');
    const detailIssueDate = document.getElementById('detailIssueDate');
    const detailCertificateId = document.getElementById('detailCertificateId');
    const detailCourseName = document.getElementById('detailCourseName');
    const detailGrade = document.getElementById('detailGrade');
    const detailStatus = document.getElementById('detailStatus');
    const statusElement = document.getElementById('certificateStatus');
    
    if (detailStudentName) detailStudentName.textContent = 'No certificates found';
    if (detailRegistrationNo) detailRegistrationNo.textContent = '-';
    if (detailIssueDate) detailIssueDate.textContent = '-';
    if (detailCertificateId) detailCertificateId.textContent = '-';
    if (detailCourseName) detailCourseName.textContent = '-';
    if (detailGrade) detailGrade.textContent = '-';
    if (detailStatus) detailStatus.textContent = 'No Data';
    
    // Update status badge
    if (statusElement) {
        statusElement.textContent = 'No Data';
        statusElement.className = 'certificate-status status-pending';
    }
}

// Function to populate certificates table
function populateCertificatesTable(certificates, totalCount = certificates.length) {
    const tableBody = document.getElementById('certificatesTableBody');
    const certificateCount = document.getElementById('certificateCount');
    
    if (!tableBody) {
        console.error('Certificates table body not found');
        return;
    }
    
    // Clear existing rows
    tableBody.innerHTML = '';

    if (certificateCount) {
        certificateCount.textContent = `${totalCount} certificate${totalCount !== 1 ? 's' : ''} found`;
        certificateCount.style.color = '';
    }
    
    if (certificates.length === 0) {
        // Show no data row
        const noDataRow = document.createElement('tr');
        noDataRow.className = 'no-data-row';
        noDataRow.innerHTML = `
            <td colspan="8" class="no-data-cell">
                <div class="no-data-content">
                    <i class="fas fa-certificate"></i>
                    <p>No certificates found</p>
                    <small>Generate your first certificate using the form above</small>
                </div>
            </td>
        `;
        tableBody.appendChild(noDataRow);
        return;
    }
    
    certificates.forEach((certificate, index) => {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td class="certificate-id">
                CERT-${certificate.id || (index + 1)}
            </td>
            <td class="student-name">
                <div class="student-info-cell">
                    <div class="name">${certificate.studentName || certificate.student?.name || 'Unknown Student'}</div>
                    <div class="father-name">Father: ${certificate.fathersName || 'N/A'}</div>
                </div>
            </td>
            <td>${certificate.registrationNumber || '-'}</td>
            <td>${certificate.type || '-'}</td>
            <td>${certificate.grade || '-'}</td>
            <td>${certificate.issueDate ? new Date(certificate.issueDate).toLocaleDateString() : '-'}</td>
            <td>
                <span class="status-badge ${getStatusClass(certificate.status)}">
                    ${certificate.status || 'Active'}
                </span>
            </td>
            <td>
                <div class="table-actions">
                    <button class="table-action-btn btn-table-view" onclick="return viewCertificateFromTable(${certificate.id})" title="View Certificate">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="table-action-btn btn-table-download" onclick="return downloadCertificateFromTable(${certificate.id})" title="Download PDF">
                        <i class="fas fa-download"></i>
                    </button>
                    <button class="table-action-btn btn-table-edit" onclick="return editCertificateFromTable(${certificate.id})" title="Edit Certificate">
                        <i class="fas fa-edit"></i>
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function updateCertificatePager(result) {
    const pager = document.getElementById('certificatePager');
    if (!pager) return;
    const start = result.totalElements ? certificatePage * certificatePageSize + 1 : 0;
    const end = certificatePage * certificatePageSize + result.content.length;
    pager.innerHTML = `
        <div class="certificate-page-summary">
            <span class="certificate-page-range">Showing <strong>${start}-${end}</strong> of <strong>${result.totalElements}</strong> certificates</span>
            <label class="certificate-page-size-label">Rows per page
                <select id="certificatePageSize" aria-label="Certificates per page"><option value="10">10</option><option value="25">25</option><option value="50">50</option></select>
            </label>
        </div>
        <div class="certificate-page-actions">
            <button type="button" class="certificate-page-button" id="certificatePreviousPage" ${certificatePage === 0 ? 'disabled' : ''}><i class="fas fa-chevron-left" aria-hidden="true"></i> Previous</button>
            <span class="certificate-page-number">Page ${result.totalPages ? certificatePage + 1 : 0} of ${result.totalPages}</span>
            <button type="button" class="certificate-page-button certificate-page-next" id="certificateNextPage" ${certificatePage + 1 >= result.totalPages ? 'disabled' : ''}>Next <i class="fas fa-chevron-right" aria-hidden="true"></i></button>
        </div>`;
    const size = document.getElementById('certificatePageSize');
    size.value = String(certificatePageSize);
    size.addEventListener('change', event => { certificatePageSize = Number(event.target.value); loadExistingCertificates(0); });
    document.getElementById('certificatePreviousPage').addEventListener('click', () => loadExistingCertificates(certificatePage - 1));
    document.getElementById('certificateNextPage').addEventListener('click', () => loadExistingCertificates(certificatePage + 1));
}

// Function to get status class for styling
function getStatusClass(status) {
    switch (status?.toLowerCase()) {
        case 'issued':
            return 'status-issued';
        case 'active':
            return 'status-active';
        case 'pending':
            return 'status-pending';
        default:
            return 'status-active';
    }
}

// Function to update certificate timestamp
function updateCertificateTimestamp() {
    const certificateTimestamp = document.getElementById('certificateTimestamp');
    if (certificateTimestamp) {
        certificateTimestamp.textContent = `Last updated: ${new Date().toLocaleString()}`;
    }
}

// Table action functions
async function viewCertificateFromTable(certificateId) {
    console.log('Viewing certificate:', certificateId);
    try {
        // Fetch certificate data from backend
        const response = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}`);
        if (!response.ok) {
            throw new Error('Failed to fetch certificate data');
        }
        const certificate = await response.json();
        
        // Check if PDF file exists on backend
        if (certificate.pdfFilePath) {
            // Fetch the stored PDF from backend
            const pdfResponse = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}/pdf`);
            if (pdfResponse.ok) {
                const pdfBlob = await pdfResponse.blob();
                lastGeneratedPDF = pdfBlob;
                const pdfUrl = URL.createObjectURL(pdfBlob);
                window.open(pdfUrl, '_blank');
                return;
            }
        }
        
        // Fallback: If PDF not found, regenerate it
        console.log('PDF not found on server, regenerating...');
        const formData = convertCertificateDataToFormData(certificate);
        formData.photoData = await loadCertificatePhoto(certificateId);
        const pdfBlob = await generateCertificatePDF(formData, formData.photoData);
        lastGeneratedPDF = pdfBlob;
        const pdfUrl = URL.createObjectURL(pdfBlob);
        window.open(pdfUrl, '_blank');
    } catch (error) {
        console.error('Error viewing certificate:', error);
        alert('Failed to load certificate. Please try again.');
    }
}

async function downloadCertificateFromTable(certificateId) {
    console.log('Downloading certificate:', certificateId);
    try {
        // Fetch certificate data from backend
        const response = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}`);
        if (!response.ok) {
            throw new Error('Failed to fetch certificate data');
        }
        const certificate = await response.json();
        
        // Check if PDF file exists on backend
        if (certificate.pdfFilePath) {
            // Fetch the stored PDF from backend
            const pdfResponse = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}/pdf`);
            if (pdfResponse.ok) {
                const pdfBlob = await pdfResponse.blob();
                lastGeneratedPDF = pdfBlob;
                
                // Download PDF
                const link = document.createElement('a');
                link.href = URL.createObjectURL(pdfBlob);
                link.download = `certificate_${certificate.registrationNumber || certificateId}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(link.href);
                return;
            }
        }
        
        // Fallback: If PDF not found, regenerate it
        console.log('PDF not found on server, regenerating...');
        const formData = convertCertificateDataToFormData(certificate);
        formData.photoData = await loadCertificatePhoto(certificateId);
        const pdfBlob = await generateCertificatePDF(formData, formData.photoData);
        lastGeneratedPDF = pdfBlob;
        
        // Download PDF
        const link = document.createElement('a');
        link.href = URL.createObjectURL(pdfBlob);
        link.download = `certificate_${formData.registration || certificateId}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    } catch (error) {
        console.error('Error downloading certificate:', error);
        alert('Failed to download certificate. Please try again.');
    }
}

async function editCertificateFromTable(certificateId) {
    console.log('Editing certificate:', certificateId);
    try {
        // Fetch certificate data from backend
        const response = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}`);
        if (!response.ok) {
            throw new Error('Failed to fetch certificate data');
        }
        const certificate = await response.json();
        
        // Convert to form data format
        const formData = convertCertificateDataToFormData(certificate);
        const photoData = await loadCertificatePhoto(certificateId);
        
        // Populate form with certificate data
        const form = document.getElementById('certificateForm');
        if (form) {
            editingCertificateId = certificateId;
            editingCertificatePhotoData = photoData;
            document.getElementById('photo').value = '';
            document.getElementById('registration').value = formData.registration;
            document.getElementById('name').value = formData.name.toUpperCase();
            document.getElementById('fathersname').value = formData.fathersname.toUpperCase();
            document.getElementById('mothersname').value = formData.mothersname.toUpperCase();
            document.getElementById('dob').value = formData.dob;
            document.getElementById('rollno').value = formData.rollno;
            document.getElementById('erollno').value = formData.erollno;
            document.getElementById('IssueSession').value = formData.IssueSession;
            document.getElementById('duration').value = formData.duration;
            document.getElementById('performance').value = formData.performance;
            if (formData.certificate) setCertificateCourseValue(formData.certificate);
            document.getElementById('Grade').value = formData.Grade;
            document.getElementById('IssueDay').value = formData.IssueDay;
            document.getElementById('IssueMonth').value = formData.IssueMonth;
            document.getElementById('IssueYear').value = formData.IssueYear;
            if (window.populateCertificateSubjects) window.populateCertificateSubjects(formData.rows);
            const fileInputLabel = document.querySelector('.file-input-label');
            if (fileInputLabel) fileInputLabel.textContent = photoData ? 'Saved photo loaded' : 'Choose Photo';
            updatePhotoPreview(photoData);
            
            // Scroll to form
            form.scrollIntoView({ behavior: 'smooth' });
            
            // Show notification
            alert('Certificate data loaded into form. You can now edit and regenerate the certificate.');
        }
    } catch (error) {
        console.error('Error loading certificate for editing:', error);
        alert('Failed to load certificate data. Please try again.');
    }
}

// Function to filter certificates based on search
function filterCertificates() {
    const searchInput = document.getElementById('certificateSearchInput');
    if (!searchInput) return;
    certificateSearch = searchInput.value.trim();
    clearTimeout(certificateSearchTimer);
    certificateSearchTimer = setTimeout(() => loadExistingCertificates(0), 300);
}

// Duplicate certificate checking function removed - allowing multiple certificates per student

// Duplicate warning modal function removed - allowing multiple certificates per student

// Duplicate warning functions removed - allowing multiple certificates per student

// Delete duplicate certificate function removed - allowing multiple certificates per student

// Function to show notification
function showCertificateNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `certificate-notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            <span>${message}</span>
            <button class="notification-close" onclick="this.parentElement.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;
    
    // Add styles if not already added
    if (!document.getElementById('certificateNotificationStyles')) {
        const styles = document.createElement('style');
        styles.id = 'certificateNotificationStyles';
        styles.textContent = `
            .certificate-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 10000;
                max-width: 400px;
            }
            
            .certificate-notification.success {
                background: #10b981;
                color: white;
            }
            
            .certificate-notification.error {
                background: #ef4444;
                color: white;
            }
            
            .certificate-notification.info {
                background: #3b82f6;
                color: white;
            }
            
            .certificate-notification .notification-content {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            
            .certificate-notification .notification-close {
                background: none;
                border: none;
                color: white;
                cursor: pointer;
                padding: 0;
                margin-left: auto;
                opacity: 0.8;
            }
            
            .certificate-notification .notification-close:hover {
                opacity: 1;
            }
        `;
        document.head.appendChild(styles);
    }
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Make functions globally accessible
window.showCertificateNotification = showCertificateNotification;

// Function to save certificate to backend
async function saveCertificateToBackend(data, existingCertificateId = null) {
    try {
        const certificateData = {
            type: data.certificate || "Certificate",
            issueDate: new Date().toISOString().split('T')[0],
            validUntil: null,
            remarks: `Course: ${data.certificate || 'N/A'}, Duration: ${data.duration || 'N/A'}, Grade: ${data.Grade || 'N/A'}`,
            status: "Issued",
            // Additional fields for hardcopy certificate
            studentName: data.name,
            registrationNumber: data.registration,
            rollNumber: data.rollno,
            examRollNumber: data.erollno,
            courseDuration: data.duration,
            performance: data.performance,
            grade: data.Grade,
            issueSession: data.IssueSession,
            issueDay: data.IssueDay ? parseInt(data.IssueDay) : null,
            issueMonth: data.IssueMonth || null,
            issueYear: data.IssueYear ? parseInt(data.IssueYear) : null,
            fathersName: data.fathersname,
            mothersName: data.mothersname,
            dateOfBirth: data.dob,
            subjectRowsJson: JSON.stringify(data.rows || []),
            photoData: data.photoData || null
        };
        
        console.log('Sending certificate data to backend:', certificateData);
        
        const response = await fetch(`${window.API_BASE || ''}/api/certificates${existingCertificateId ? `/${existingCertificateId}` : ''}`, {
            method: existingCertificateId ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(certificateData)
        });
        
        console.log('Backend response status:', response.status);
        console.log('Backend response headers:', response.headers);
        
        if (response.ok) {
            const savedCertificate = await response.json();
            console.log('Certificate saved successfully:', savedCertificate);
            return savedCertificate.id;
        } else {
            const errorText = await response.text();
            console.error('Failed to save certificate to backend. Status:', response.status);
            console.error('Error response:', errorText);
            return null;
        }
    } catch (error) {
        console.error('Error saving certificate:', error);
        console.error('Error details:', error.message);
        return null;
    }
}

async function uploadCertificatePdf(certificateId, data, pdfBlob) {
    if (!certificateId || !pdfBlob) return;
    const formData = new FormData();
    formData.append('pdf', pdfBlob, `certificate_${data.registration}.pdf`);
    const response = await fetch(`${window.API_BASE || ''}/api/certificates/${certificateId}/upload-pdf`, { method: 'POST', body: formData });
    if (!response.ok) throw new Error('Certificate saved but its PDF could not be uploaded');
}

// Ensure the DOM is fully loaded before running the script
document.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM loaded, initializing certificate page...');
    
    // Check for pre-fill data from student list
    await checkAndPreFillForm();
    
    // Load existing certificates when page loads
    await loadExistingCertificates();
    
    // Add subject rows logic
    const subjectsArea = document.getElementById('subjectsArea');
    const addSubjectBtn = document.getElementById('addSubjectBtn');
    let subjectCount = 0;

    function addSubjectRow() {
        if (subjectCount >= 6) return;
        const tr = document.createElement('tr');
        tr.className = 'subject-row';
        tr.innerHTML = `
            <td><input type="text" name="subject${subjectCount}" placeholder="Subject Name" required></td>
            <td><input type="number" name="theory${subjectCount}" placeholder="Theory" min="0" max="30" required class="marks-input"></td>
            <td><input type="number" name="practical${subjectCount}" placeholder="Practical" min="0" max="70" required class="marks-input"></td>
            <td><input type="number" name="obtained${subjectCount}" placeholder="Obtained" min="0" max="100" required readonly style="background:#e9ecef;"></td>
            <td><button type="button" onclick="removeCertificateSubjectRow(this)">Remove</button></td>
        `;
        subjectsArea.appendChild(tr);
        subjectCount++;
    }

    window.removeCertificateSubjectRow = function(button) {
        button.closest('tr').remove();
        Array.from(subjectsArea.querySelectorAll('tr')).forEach((row, index) => {
            row.querySelector('[name^="subject"]').name = `subject${index}`;
            row.querySelector('[name^="theory"]').name = `theory${index}`;
            row.querySelector('[name^="practical"]').name = `practical${index}`;
            row.querySelector('[name^="obtained"]').name = `obtained${index}`;
        });
        subjectCount = subjectsArea.querySelectorAll('tr').length;
    };

    window.populateCertificateSubjects = function(rows) {
        subjectsArea.replaceChildren();
        subjectCount = 0;
        rows.forEach(row => {
            addSubjectRow();
            const index = subjectCount - 1;
            subjectsArea.querySelector(`[name="subject${index}"]`).value = row.subject || '';
            subjectsArea.querySelector(`[name="theory${index}"]`).value = row.theory || '';
            subjectsArea.querySelector(`[name="practical${index}"]`).value = row.practical || '';
            subjectsArea.querySelector(`[name="obtained${index}"]`).value = row.obtained || '';
        });
        if (rows.length === 0) addSubjectRow();
    };

    // Add event listener to the table body for delegation
    subjectsArea.addEventListener('input', function(e) {
        if (e.target.classList.contains('marks-input')) {
            const row = e.target.closest('tr');
            const theoryInput = row.querySelector('input[name^="theory"]');
            const practicalInput = row.querySelector('input[name^="practical"]');
            const obtainedInput = row.querySelector('input[name^="obtained"]');

            const theory = parseInt(theoryInput.value, 10) || 0;
            const practical = parseInt(practicalInput.value, 10) || 0;

            // Cap the values to their max
            if (theory > 30) theoryInput.value = 30;
            if (practical > 70) practicalInput.value = 70;

            obtainedInput.value = (parseInt(theoryInput.value, 10) || 0) + (parseInt(practicalInput.value, 10) || 0);
        }
    });

    if (addSubjectBtn) {
        addSubjectBtn.onclick = addSubjectRow;
        // Add one row by default
        addSubjectRow();
    }

    // Custom file input label
    const fileInput = document.getElementById('photo');
    const fileInputLabel = document.querySelector('.file-input-label');
    if (fileInput && fileInputLabel) {
        fileInput.addEventListener('change', function() {
            fileInputLabel.textContent = this.files[0] ? this.files[0].name : 'Choose File';
            if (this.files[0]) {
                const reader = new FileReader();
                reader.onload = () => updatePhotoPreview(reader.result);
                reader.onerror = () => console.error('Unable to preview the selected student photo:', reader.error);
                reader.readAsDataURL(this.files[0]);
            } else {
                updatePhotoPreview(editingCertificatePhotoData);
            }
        });
    }
    const photoPreview = document.getElementById('photoPreview');
    const photoPreviewDialog = document.getElementById('photoPreviewDialog');
    if (photoPreview && photoPreviewDialog) {
        photoPreview.addEventListener('click', () => {
            document.getElementById('photoPreviewDialogImage').src = photoPreview.src;
            photoPreviewDialog.showModal();
        });
        document.getElementById('closePhotoPreviewDialog').addEventListener('click', () => photoPreviewDialog.close());
    }

    // Certificate details panel action buttons
    const viewCertificateBtn = document.getElementById('viewCertificateBtn');
    const downloadCertificateBtn = document.getElementById('downloadCertificateBtn');
    const printCertificateBtn = document.getElementById('printCertificateBtn');
    const editCertificateBtn = document.getElementById('editCertificateBtn');
    const refreshCertificatesBtn = document.getElementById('refreshCertificatesBtn');

    if (viewCertificateBtn) {
        viewCertificateBtn.addEventListener('click', function() {
            if (lastGeneratedPDF) {
                // Open certificate in new window for viewing
                const pdfUrl = URL.createObjectURL(lastGeneratedPDF);
                window.open(pdfUrl, '_blank');
            } else {
                alert('No certificate available for viewing. Please generate a certificate first.');
            }
        });
    }

    if (downloadCertificateBtn) {
        downloadCertificateBtn.addEventListener('click', function() {
            if (lastGeneratedPDF) {
                // Create download link from the stored PDF blob
                const link = document.createElement('a');
                link.href = URL.createObjectURL(lastGeneratedPDF);
                link.download = `certificate_${document.getElementById('detailRegistrationNo').textContent}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(link.href);
            } else {
                alert('No certificate available for download. Please generate a certificate first.');
            }
        });
    }

    if (printCertificateBtn) {
        printCertificateBtn.addEventListener('click', function() {
            if (lastGeneratedPDF) {
                // Open print dialog for the certificate
                const pdfUrl = URL.createObjectURL(lastGeneratedPDF);
                const printWindow = window.open(pdfUrl, '_blank');
                printWindow.onload = function() {
                    printWindow.print();
                };
            } else {
                alert('No certificate available for printing. Please generate a certificate first.');
            }
        });
    }

    if (editCertificateBtn) {
        editCertificateBtn.addEventListener('click', function() {
            // Scroll to form for editing
            document.getElementById('certificateForm').scrollIntoView({ behavior: 'smooth' });
        });
    }

    if (refreshCertificatesBtn) {
        refreshCertificatesBtn.addEventListener('click', async function() {
            console.log('Refreshing certificates...');
            this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Refreshing...';
            this.disabled = true;
            
            try {
                await loadExistingCertificates();
                console.log('Certificates refreshed successfully');
            } catch (error) {
                console.error('Error refreshing certificates:', error);
            } finally {
                this.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh';
                this.disabled = false;
            }
        });
    }

    // Add search functionality
    const certificateSearchInput = document.getElementById('certificateSearchInput');
    if (certificateSearchInput) {
        certificateSearchInput.addEventListener('input', filterCertificates);
    }
    document.getElementById('statusFilter')?.addEventListener('change', event => {
        certificateStatus = event.target.value;
        loadExistingCertificates(0);
    });

    const certificateForm = document.getElementById('certificateForm');
    if (certificateForm) {
        console.log('Certificate form found and event listener attached');
        certificateForm.onsubmit = async function(e) {
            console.log('Certificate form submitted');
            e.preventDefault();
            const form = e.target;
            // Gather form data
            const data = {};
            for (const el of form.elements) {
                if (el.name && el.type !== 'file') data[el.name] = el.value;
            }
            console.log('Form data gathered:', data);
            
            // Duplicate certificate check removed - allowing multiple certificates per student
            
            // Gather subjects
            const rows = [];
            for (let i = 0; i < 6; i++) {
                const subject = form[`subject${i}`];
                if (subject) {
                    rows.push({
                        subject: subject.value,
                        theory: form[`theory${i}`].value,
                        practical: form[`practical${i}`].value,
                        obtained: form[`obtained${i}`].value
                    });
                }
            }
            data.rows = rows;
            console.log('Subject rows gathered:', rows);
            
            // Save first so the generated PDF's QR code contains the actual certificate ID.
            const photoInput = form['photo'];
            const photoFile = photoInput.files && photoInput.files[0] ? photoInput.files[0] : null;
            data.photoData = photoFile
                ? await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(reader.error || new Error('Unable to read the student photo'));
                    reader.readAsDataURL(photoFile);
                })
                : (editingCertificatePhotoData || certificateApplicationPhotoData);
            const isApplicationGeneration = Boolean(certificateApplicationId);
            if (isApplicationGeneration && !isSupportedPhotoData(data.photoData)) {
                alert('The applicant photo is not available. Please return to Pending Certificate and try again; no certificate was generated.');
                return;
            }
            const wasEditing = Boolean(editingCertificateId);
            const certificateId = await saveCertificateToBackend(data, editingCertificateId);
            if (!certificateId) throw new Error('Certificate could not be saved');
            data.certificateId = certificateId;
            const pdfBlob = await generateCertificatePDF(data, data.photoData);
            lastGeneratedPDF = pdfBlob;
            await uploadCertificatePdf(certificateId, data, pdfBlob);
            if (certificateApplicationId) {
                const applicationResponse = await fetch(
                    `${window.API_BASE || ''}/api/admin/certificate-applications/${certificateApplicationId}/generated`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ certificateId })
                    }
                );
                if (!applicationResponse.ok) {
                    const message = await applicationResponse.text();
                    throw new Error(`Certificate was saved, but the application status could not be updated: ${message}`);
                }
                certificateApplicationId = null;
                certificateApplicationPhotoData = null;
            }
            
            // Save PDF file immediately
            const link = document.createElement('a');
            link.href = URL.createObjectURL(pdfBlob);
            link.download = `certificate_${data.registration}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            console.log('PDF saved successfully');
            
            editingCertificateId = null;
            
            // Refresh the certificate table to show the new certificate
            await loadExistingCertificates();
            
            // Show success message
            if (certificateId) {
                alert(wasEditing ? 'Certificate updated and saved successfully!' : 'Certificate generated and saved successfully!');
            } else {
                alert('Certificate generated but failed to save to database. Please check the backend logs.');
            }
        };
    } else {
        console.error('Certificate form not found!');
    }
});
