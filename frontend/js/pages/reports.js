// DOM Elements
const reportPeriod = document.getElementById('reportPeriod');
const customDateRange = document.getElementById('customDateRange');
const startDate = document.getElementById('startDate');
const endDate = document.getElementById('endDate');
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

const apiPageOrigin = window.API_BASE || ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost:4455' : window.location.origin);
const API_BASE = apiPageOrigin.replace(/\/$/, '');
const REPORTS_API_BASE = `${API_BASE}/api/reports`;

async function loadOperationalSummary() {
    const target = document.getElementById('operationalSummaryDetails');
    if (!target) return;
    try {
        const response = await fetch(`${REPORTS_API_BASE}/operational-summary`);
        if (!response.ok) throw new Error('Unable to load operational summary');
        const data = await response.json();
        document.getElementById('dailyCollection').textContent = `₹${Number(data.dailyCollection || 0).toLocaleString('en-IN')}`;
        document.getElementById('monthlyCollection').textContent = `₹${Number(data.monthlyCollection || 0).toLocaleString('en-IN')}`;
        document.getElementById('enquiryConversion').textContent = `${data.enquiryConversion.rate || 0}% (${data.enquiryConversion.converted || 0}/${data.enquiryConversion.total || 0})`;
        const aging = Object.entries(data.feeAging || {}).map(([band, amount]) => `<span>${band}: <strong>₹${Number(amount).toLocaleString('en-IN')}</strong></span>`).join('');
        const courses = Object.entries(data.admissionsByCourse || {}).map(([course, count]) => `<li>${course}: <strong>${count}</strong></li>`).join('') || '<li>No admissions yet</li>';
        const teachers = (data.teacherPerformance || []).map(row => `<li>${row.teacher}: <strong>${row.assignedStudents}</strong> students, ${row.completedStudents} completed</li>`).join('') || '<li>No teacher assignments yet</li>';
        target.innerHTML = `<div class="report-status-summary">${aging}</div><div class="reports-grid"><div><h4>Admissions by course</h4><ul>${courses}</ul></div><div><h4>Teacher & student performance</h4><ul>${teachers}</ul></div></div>`;
    } catch (error) { target.textContent = error.message; }
}

// Chart instances
let revenueChart, studentChart, courseChart, paymentMethodChart;

// Initialize charts
function initializeCharts() {
    // Revenue Chart
    const revenueCtx = document.getElementById('revenueChart').getContext('2d');
    revenueChart = new Chart(revenueCtx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Revenue',
                data: [],
                borderColor: '#3498db',
                tension: 0.4,
                fill: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => '₹' + value.toLocaleString()
                    }
                }
            }
        }
    });

    // Student Chart
    const studentCtx = document.getElementById('studentChart').getContext('2d');
    studentChart = new Chart(studentCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'New Students',
                data: [],
                backgroundColor: '#2ecc71'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });

    // Course Chart
    const courseCtx = document.getElementById('courseChart').getContext('2d');
    courseChart = new Chart(courseCtx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: [
                    '#3498db',
                    '#2ecc71',
                    '#e74c3c',
                    '#f1c40f',
                    '#9b59b6'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right'
                }
            }
        }
    });

    // Payment Method Chart
    const paymentCtx = document.getElementById('paymentMethodChart').getContext('2d');
    paymentMethodChart = new Chart(paymentCtx, {
        type: 'pie',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: [
                    '#3498db',
                    '#2ecc71',
                    '#e74c3c',
                    '#f1c40f'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right'
                }
            }
        }
    });
}

// Fetch and update data
async function fetchReportData() {
    try {
        const period = reportPeriod.value;
        let url = `${REPORTS_API_BASE}`;
        
        if (period === 'custom') {
            url += `?startDate=${startDate.value}&endDate=${endDate.value}`;
        } else {
            url += `?period=${period}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        updateCharts(data);
        updateTables(data);
    } catch (error) {
        console.error('Error fetching report data:', error);
        showNotification('Error loading report data', 'error');
    }
}

// Update charts with new data
function updateCharts(data) {
    // Update Revenue Chart
    revenueChart.data.labels = data.revenue.labels;
    revenueChart.data.datasets[0].data = data.revenue.values;
    revenueChart.update();

    // Update Student Chart
    studentChart.data.labels = data.students.labels;
    studentChart.data.datasets[0].data = data.students.values;
    studentChart.update();

    // Update Course Chart
    courseChart.data.labels = data.courses.labels;
    courseChart.data.datasets[0].data = data.courses.values;
    courseChart.update();

    // Update Payment Method Chart
    paymentMethodChart.data.labels = data.paymentMethods.labels;
    paymentMethodChart.data.datasets[0].data = data.paymentMethods.values;
    paymentMethodChart.update();
}

// Update tables with new data
function updateTables(data) {
    // Revenue Table
    const revenueTable = document.querySelector('#revenue-tab tbody');
    revenueTable.innerHTML = data.revenue.details.map(item => `
        <tr>
            <td>${item.date}</td>
            <td>₹${item.totalRevenue.toLocaleString()}</td>
            <td>${item.newStudents}</td>
            <td>₹${item.averagePayment.toLocaleString()}</td>
        </tr>
    `).join('');

    // Students Table
    const studentsTable = document.querySelector('#students-tab tbody');
    studentsTable.innerHTML = data.students.details.map(item => `
        <tr>
            <td>${item.course}</td>
            <td>${item.totalStudents}</td>
            <td>${item.activeStudents}</td>
            <td>${item.completionRate}%</td>
        </tr>
    `).join('');

    // Courses Table
    const coursesTable = document.querySelector('#courses-tab tbody');
    coursesTable.innerHTML = data.courses.details.map(item => `
        <tr>
            <td>${item.name}</td>
            <td>${item.enrollments}</td>
            <td>₹${item.revenue.toLocaleString()}</td>
            <td>${item.popularity}%</td>
        </tr>
    `).join('');

    // Payments Table
    const paymentsTable = document.querySelector('#payments-tab tbody');
    paymentsTable.innerHTML = data.paymentMethods.details.map(item => `
        <tr>
            <td>${item.method}</td>
            <td>${item.count}</td>
            <td>₹${item.totalAmount.toLocaleString()}</td>
            <td>${item.percentage}%</td>
        </tr>
    `).join('');
}

// Tab switching
function switchTab(tabName) {
    tabButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    tabContents.forEach(content => {
        content.classList.toggle('active', content.id === `${tabName}-tab`);
    });
}

// Export report
function exportReport(format) {
    const period = reportPeriod.value;
    let url = `${REPORTS_API_BASE}/export?format=${format}`;
    
    if (period === 'custom') {
        url += `&startDate=${startDate.value}&endDate=${endDate.value}`;
    } else {
        url += `&period=${period}`;
    }

    window.location.href = url;
}

// Event Listeners
// reportPeriod.addEventListener('change', () => {
//     customDateRange.style.display = reportPeriod.value === 'custom' ? 'flex' : 'none';
//     fetchReportData();
// });

// startDate.addEventListener('change', fetchReportData);
// endDate.addEventListener('change', fetchReportData);

// tabButtons.forEach(btn => {
//     btn.addEventListener('click', () => switchTab(btn.dataset.tab));
// });

// === Mobile Menu Functionality ===
function initializeMobileMenu() {
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const mobileMenuOverlay = document.getElementById('mobileMenuOverlay');
    const sidePanel = document.querySelector('.side-panel');
    
    if (mobileMenuToggle && mobileMenuOverlay && sidePanel && !mobileMenuToggle.dataset.sharedMenu) {
        // Toggle mobile menu
        mobileMenuToggle.addEventListener('click', function() {
            sidePanel.classList.toggle('mobile-active');
            mobileMenuOverlay.classList.toggle('active');
            document.body.classList.toggle('mobile-menu-open');
        });
        
        // Close menu when overlay is clicked
        mobileMenuOverlay.addEventListener('click', function() {
            sidePanel.classList.remove('mobile-active');
            mobileMenuOverlay.classList.remove('active');
            document.body.classList.remove('mobile-menu-open');
        });
        
        // Close menu when a navigation item is clicked (on mobile)
        const tabButtons = sidePanel.querySelectorAll('.tab-btn');
        tabButtons.forEach(button => {
            button.addEventListener('click', function() {
                if (window.innerWidth <= 768) {
                    sidePanel.classList.remove('mobile-active');
                    mobileMenuOverlay.classList.remove('active');
                    document.body.classList.remove('mobile-menu-open');
                }
            });
        });
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Initialize mobile menu
    initializeMobileMenu();
    loadOperationalSummary();
    
    // Wait a bit for MonthlyAdmissionReports to initialize first
    setTimeout(() => {
        // Only load the charts/tables that exist in the current HTML
        loadStudentAdmissions();
        loadMonthlyPayments();
        loadPendingFees();
        // loadEnquirySummary(); // Only if you add this table to the HTML
        
        // Students by month picker
        const monthPicker = document.getElementById('studentsMonthPicker');
        if (monthPicker) {
            monthPicker.value = getCurrentMonthString();
            loadStudentsByMonth();
            monthPicker.addEventListener('change', loadStudentsByMonth);
        }
        
        // Pending fees month picker
        const pendingFeesMonthPicker = document.getElementById('pendingFeesMonthPicker');
        if (pendingFeesMonthPicker) {
            pendingFeesMonthPicker.value = getCurrentMonthString();
            pendingFeesMonthPicker.addEventListener('change', loadPendingFeesByMonth);
        }
    }, 100);
});

// Enhanced notification system — delegates to global toast if available
function showNotification(message, type = 'success') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    // Fallback inline toast
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-triangle'}"></i>
            <span>${message}</span>
        </div>
    `;
    notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 14px 20px;
        background: ${type === 'success' ? '#10b981' : '#ef4444'};
        color: white; border-radius: 10px; box-shadow: 0 8px 25px rgba(0,0,0,0.15);
        z-index: 10000; font-weight: 500; transform: translateX(120%); transition: transform 0.3s ease;
    `;
    notification.querySelector('.notification-content').style.cssText = 'display:flex;align-items:center;gap:10px;';
    document.body.appendChild(notification);
    setTimeout(() => { notification.style.transform = 'translateX(0)'; }, 50);
    setTimeout(() => {
        notification.style.transform = 'translateX(120%)';
        setTimeout(() => { if (notification.parentNode) notification.remove(); }, 300);
    }, 4000);
}

// Global pagination instances for reports
let studentAdmissionsPagination = null;
let monthlyPaymentsPagination = null;
let pendingFeesPagination = null;
let studentsByMonthPagination = null;
let allStudentsPagination = null;

// Initialize all students pagination
function initializeAllStudentsPagination() {
    allStudentsPagination = new TablePagination({
        containerId: 'all-students-container',
        tableId: 'allStudentsTable',
        data: [],
        pageSize: 15,
        renderRow: (student, index) => {
            const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN') : 'N/A';
            const timing = student.timingStartTime && student.timingEndTime 
                ? `${student.timingStartTime} - ${student.timingEndTime}` 
                : 'N/A';
            const totalFee = student.totalCourseFee ? `₹${parseFloat(student.totalCourseFee).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            const paidAmount = student.paidAmount ? `₹${parseFloat(student.paidAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            const remainingAmount = student.remainingAmount ? `₹${parseFloat(student.remainingAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            
            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${student.name || 'N/A'}</td>
                    <td>${student.fatherName || 'N/A'}</td>
                    <td>${student.motherName || 'N/A'}</td>
                    <td>${student.dob || 'N/A'}</td>
                    <td>${student.email || 'N/A'}</td>
                    <td>${student.phoneNumber || 'N/A'}</td>
                    <td>${student.address || 'N/A'}</td>
                    <td>${student.courses || 'N/A'}</td>
                    <td>${student.courseDuration || 'N/A'}</td>
                    <td>${totalFee}</td>
                    <td>${paidAmount}</td>
                    <td>${remainingAmount}</td>
                    <td>${admissionDate}</td>
                    <td>${timing}</td>
                </tr>
            `;
        },
        searchFilter: (student, searchTerm) => {
            const term = searchTerm.toLowerCase();
            return (student.name && student.name.toLowerCase().includes(term)) ||
                   (student.fatherName && student.fatherName.toLowerCase().includes(term)) ||
                   (student.phoneNumber && student.phoneNumber.includes(term)) ||
                   (student.email && student.email.toLowerCase().includes(term)) ||
                   (student.courses && student.courses.toLowerCase().includes(term));
        }
    });
    
    window.all_students_containerPagination = allStudentsPagination;
}

// === All Students Details Feature ===
let allStudentsData = [];
let allStudentsCurrentPage = 1;
const allStudentsPageSize = 15;

const normalizeReportTime = value => value ? String(value).slice(0, 5) : '';

async function enrichStudentsWithBatchTimings(students) {
    if (students.length && students.every(student => student.timingStartTime && student.timingEndTime)) return students;
    try {
        const batchesResponse = await fetch(`${API_BASE}/api/batches`);
        if (!batchesResponse.ok) return students;
        const batches = await batchesResponse.json();
        const assignments = await Promise.all(batches.map(async batch => {
            const response = await fetch(`${API_BASE}/api/batches/${batch.id}/students`);
            return response.ok ? { batch, students: await response.json() } : { batch, students: [] };
        }));
        const timingByStudentId = new Map();
        assignments.forEach(({ batch, students: assignedStudents }) => assignedStudents.forEach(student => {
            timingByStudentId.set(String(student.id), {
                start: normalizeReportTime(batch.startTime),
                end: normalizeReportTime(batch.endTime)
            });
        }));
        return students.map(student => {
            const timing = timingByStudentId.get(String(student.id));
            return timing ? { ...student, timingStartTime: timing.start, timingEndTime: timing.end } : student;
        });
    } catch (error) {
        console.warn('Could not load batch timing assignments:', error);
        return students;
    }
}
window.enrichStudentsWithBatchTimings = enrichStudentsWithBatchTimings;
window.normalizeReportTime = normalizeReportTime;

async function loadAllStudents() {
    console.log('loadAllStudents called');
    const countDiv = document.getElementById('allStudentsCount');
    const tableBody = document.querySelector('#allStudentsTable tbody');
    
    console.log('countDiv:', countDiv);
    console.log('tableBody:', tableBody);
    
    if (countDiv) {
        countDiv.textContent = 'Loading students...';
        countDiv.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/students`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const students = await enrichStudentsWithBatchTimings(await response.json());
        allStudentsData = students;
        allStudentsCurrentPage = 1;
        
        if (students.length === 0) {
            if (countDiv) countDiv.textContent = 'Total Students: 0';
            if (tableBody) tableBody.innerHTML = '<tr><td colspan="14" style="text-align:center;padding:20px;">No students found</td></tr>';
            return;
        }
        
        if (countDiv) countDiv.textContent = `Total Students: ${students.length}`;
        renderAllStudentsPage();
        addAllStudentsPaginationControls();
        
    } catch (err) {
        console.error('Error loading all students:', err);
        if (countDiv) countDiv.textContent = 'Error: ' + err.message;
        if (tableBody) tableBody.innerHTML = '<tr><td colspan="14" style="text-align:center;padding:20px;color:red;">Error: ' + err.message + '</td></tr>';
        showNotification('Error loading all students data: ' + err.message, 'error');
    }
}

function renderAllStudentsPage() {
    const tableBody = document.querySelector('#allStudentsTable tbody');
    if (!tableBody) return;
    
    const startIndex = (allStudentsCurrentPage - 1) * allStudentsPageSize;
    const endIndex = startIndex + allStudentsPageSize;
    const pageStudents = allStudentsData.slice(startIndex, endIndex);
    
    tableBody.innerHTML = pageStudents.map((student, index) => {
        const globalIndex = startIndex + index + 1;
        const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN') : 'N/A';
        const timing = student.timingStartTime && student.timingEndTime 
            ? `${student.timingStartTime} - ${student.timingEndTime}` 
            : 'N/A';
        const totalFee = student.totalCourseFee ? `₹${parseFloat(student.totalCourseFee).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
        const paidAmount = student.paidAmount ? `₹${parseFloat(student.paidAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
        const remainingAmount = student.remainingAmount ? `₹${parseFloat(student.remainingAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
        
        return `
            <tr>
                <td style="text-align:center"><input type="checkbox" ${student.completed === true ? 'checked' : ''} onchange="toggleStudentComplete(${student.id}, this)" aria-label="Mark ${student.name || 'student'} complete"></td>
                <td>${globalIndex}</td>
                <td>${student.name || 'N/A'}</td>
                <td>${student.fatherName || 'N/A'}</td>
                <td>${student.motherName || 'N/A'}</td>
                <td>${student.dob || 'N/A'}</td>
                <td>${student.email || 'N/A'}</td>
                <td>${student.phoneNumber || 'N/A'}</td>
                <td>${student.address || 'N/A'}</td>
                <td>${student.courses || 'N/A'}</td>
                <td>${student.courseDuration || 'N/A'}</td>
                <td>${totalFee}</td>
                <td>${paidAmount}</td>
                <td>${remainingAmount}</td>
                <td>${admissionDate}</td>
                <td>${timing}</td>
            </tr>
        `;
    }).join('');
}

function addAllStudentsPaginationControls() {
    const container = document.getElementById('all-students-container');
    if (!container) return;
    
    const existingPagination = container.querySelector('.pagination-controls');
    if (existingPagination) existingPagination.remove();
    
    const totalPages = Math.ceil(allStudentsData.length / allStudentsPageSize);
    
    if (totalPages <= 1) return;
    
    const paginationDiv = document.createElement('div');
    paginationDiv.className = 'pagination-controls';
    paginationDiv.style.cssText = `
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 10px;
        margin-top: 20px;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
    `;
    
    paginationDiv.innerHTML = `
        <button id="prevAllStudentsPage" style="padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer;">Previous</button>
        <span id="allStudentsPageInfo" style="font-weight: 600;">Page ${allStudentsCurrentPage} of ${totalPages}</span>
        <button id="nextAllStudentsPage" style="padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer;">Next</button>
    `;
    
    container.appendChild(paginationDiv);
    
    document.getElementById('prevAllStudentsPage').onclick = function() {
        if (allStudentsCurrentPage > 1) {
            allStudentsCurrentPage--;
            renderAllStudentsPage();
            document.getElementById('allStudentsPageInfo').textContent = `Page ${allStudentsCurrentPage} of ${totalPages}`;
            document.getElementById('prevAllStudentsPage').disabled = allStudentsCurrentPage === 1;
            document.getElementById('nextAllStudentsPage').disabled = allStudentsCurrentPage === totalPages;
        }
    };
    
    document.getElementById('nextAllStudentsPage').onclick = function() {
        if (allStudentsCurrentPage < totalPages) {
            allStudentsCurrentPage++;
            renderAllStudentsPage();
            document.getElementById('allStudentsPageInfo').textContent = `Page ${allStudentsCurrentPage} of ${totalPages}`;
            document.getElementById('prevAllStudentsPage').disabled = allStudentsCurrentPage === 1;
            document.getElementById('nextAllStudentsPage').disabled = allStudentsCurrentPage === totalPages;
        }
    };
    
    document.getElementById('prevAllStudentsPage').disabled = allStudentsCurrentPage === 1;
    document.getElementById('nextAllStudentsPage').disabled = allStudentsCurrentPage === totalPages;
}

function exportAllStudentsToExcel() {
    if (allStudentsData.length === 0) {
        alert('No data to export');
        return;
    }
    
    const tempTable = document.createElement('table');
    tempTable.innerHTML = `
        <thead>
            <tr>
                <th>S.No</th>
                <th>Name</th>
                <th>Father's Name</th>
                <th>Mother's Name</th>
                <th>Date of Birth</th>
                <th>Email</th>
                <th>Phone Number</th>
                <th>Address</th>
                <th>Course</th>
                <th>Duration</th>
                <th>Total Fee</th>
                <th>Paid Amount</th>
                <th>Remaining Amount</th>
                <th>Admission Date</th>
                <th>Timing</th>
            </tr>
        </thead>
        <tbody>
            ${allStudentsData.map((student, index) => {
                const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN') : 'N/A';
                const timing = student.timingStartTime && student.timingEndTime 
                    ? `${student.timingStartTime} - ${student.timingEndTime}` 
                    : 'N/A';
                const totalFee = student.totalCourseFee ? `₹${parseFloat(student.totalCourseFee).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
                const paidAmount = student.paidAmount ? `₹${parseFloat(student.paidAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
                const remainingAmount = student.remainingAmount ? `₹${parseFloat(student.remainingAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
                
                return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${student.name || 'N/A'}</td>
                        <td>${student.fatherName || 'N/A'}</td>
                        <td>${student.motherName || 'N/A'}</td>
                        <td>${student.dob || 'N/A'}</td>
                        <td>${student.email || 'N/A'}</td>
                        <td>${student.phoneNumber || 'N/A'}</td>
                        <td>${student.address || 'N/A'}</td>
                        <td>${student.courses || 'N/A'}</td>
                        <td>${student.courseDuration || 'N/A'}</td>
                        <td>${totalFee}</td>
                        <td>${paidAmount}</td>
                        <td>${remainingAmount}</td>
                        <td>${admissionDate}</td>
                        <td>${timing}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    
    const wb = XLSX.utils.table_to_book(tempTable, { sheet: "All Students" });
    
    const ws = wb.Sheets[wb.SheetNames[0]];
    const colWidths = [
        { wch: 8 },   // S.No
        { wch: 25 },  // Name
        { wch: 20 },  // Father's Name
        { wch: 20 },  // Mother's Name
        { wch: 15 },  // DOB
        { wch: 25 },  // Email
        { wch: 15 },  // Phone
        { wch: 30 },  // Address
        { wch: 20 },  // Course
        { wch: 12 },  // Duration
        { wch: 12 },  // Total Fee
        { wch: 12 },  // Paid Amount
        { wch: 15 },  // Remaining Amount
        { wch: 15 },  // Admission Date
        { wch: 15 }   // Timing
    ];
    ws['!cols'] = colWidths;
    
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    XLSX.writeFile(wb, `All_Students_Details_${timestamp}.xlsx`);
}

// Export to window immediately after definition
window.loadAllStudents = loadAllStudents;
window.exportAllStudentsToExcel = exportAllStudentsToExcel;

// Add event listeners for all students buttons
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOMContentLoaded - setting up all students buttons');
    
    const loadAllStudentsBtn = document.getElementById('loadAllStudentsBtn');
    const exportAllStudentsBtn = document.getElementById('exportAllStudentsBtn');
    
    console.log('loadAllStudentsBtn:', loadAllStudentsBtn);
    console.log('exportAllStudentsBtn:', exportAllStudentsBtn);
    console.log('loadAllStudents function:', typeof loadAllStudents);
    
    if (loadAllStudentsBtn) {
        loadAllStudentsBtn.addEventListener('click', loadAllStudents);
    }
    
    if (exportAllStudentsBtn) {
        exportAllStudentsBtn.addEventListener('click', exportAllStudentsToExcel);
    }
    
    // Load all students data on page load
    console.log('About to call loadAllStudents in 500ms');
    setTimeout(() => {
        console.log('Timeout fired, calling loadAllStudents');
        if (typeof loadAllStudents === 'function') {
            loadAllStudents();
        } else {
            console.log('loadAllStudents is NOT a function');
        }
    }, 500);
});

// Initialize student admissions pagination
function initializeStudentAdmissionsPagination() {
    studentAdmissionsPagination = new TablePagination({
        containerId: 'student-admissions-container',
        tableId: 'studentAdmissionsTable',
        data: [],
        pageSize: 10,
        renderRow: (row, index) => `<tr><td>${row.month}</td><td>${row.count}</td></tr>`
    });
    
    window.student_admissions_containerPagination = studentAdmissionsPagination;
}

// 1. Monthly Student Admissions - Enhanced with Interactive Reports
async function loadStudentAdmissions() {
    try {
        const res = await fetch(`${REPORTS_API_BASE}/monthly-student-admissions`);
        if (!res.ok) throw new Error('Failed to fetch data');
        
        const data = await res.json();
        
        // Initialize the interactive monthly reports if not already done
        if (!window.monthlyAdmissionReports && document.getElementById('monthsGrid')) {
            // The MonthlyAdmissionReports class will handle the interactive view
            // This function now serves as a fallback for the table view
        }
        
        // Still maintain the table view for compatibility
        const labels = data.map(row => MonthUtils ? MonthUtils.formatMonthYear(row.month) : row.month);
        const counts = data.map(row => row.count);
        
        // Chart (if chart element exists)
        if (document.getElementById('studentAdmissionsChart')) {
            renderBarChart('studentAdmissionsChart', labels, counts, 'New Students');
        }
        
        // Initialize pagination if not already done and table view is being used
        if (!studentAdmissionsPagination && document.getElementById('studentAdmissionsTable')) {
            initializeStudentAdmissionsPagination();
        }
        
        // Update table view if it exists
        if (studentAdmissionsPagination) {
            // Transform data to use formatted month names
            const formattedData = data.map(row => ({
                ...row,
                month: MonthUtils ? MonthUtils.formatMonthYear(row.month) : row.month
            }));
            
            // Add total row to data
            const total = counts.reduce((sum, val) => sum + val, 0);
            const dataWithTotal = [...formattedData, { month: 'Total', count: total, isTotal: true }];
            
            // Update pagination with new data
            studentAdmissionsPagination.updateData(dataWithTotal);
        }
        
    } catch (error) {
        console.error('Error loading student admissions:', error);
        if (studentAdmissionsPagination) {
            studentAdmissionsPagination.updateData([{ month: 'Error loading data', count: 'Please check server', isError: true }]);
        }
        showNotification('Error loading student admissions data', 'error');
    }
}

// Initialize monthly payments pagination
function initializeMonthlyPaymentsPagination() {
    monthlyPaymentsPagination = new TablePagination({
        containerId: 'monthly-payments-container',
        tableId: 'monthlyPaymentsTable',
        data: [],
        pageSize: 10,
        renderRow: (row, index) => `<tr><td>${row.month}</td><td>₹${row.totalPayments.toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr>`
    });
    
    window.monthly_payments_containerPagination = monthlyPaymentsPagination;
}

// 2. Monthly Payments Collected
async function loadMonthlyPayments() {
    try {
        const res = await fetch(`${REPORTS_API_BASE}/monthly-payments`);
        if (!res.ok) throw new Error('Failed to fetch data');
        
        const data = await res.json();
        const labels = data.map(row => row.month);
        const totals = data.map(row => row.totalPayments);
        
        // Chart
        renderBarChart('monthlyPaymentsChart', labels, totals, 'Total Payments (₹)');
        
        // Initialize pagination if not already done
        if (!monthlyPaymentsPagination) {
            initializeMonthlyPaymentsPagination();
        }
        
        // Update pagination with new data
        monthlyPaymentsPagination.updateData(data);
        
    } catch (error) {
        console.error('Error loading monthly payments:', error);
        if (!monthlyPaymentsPagination) {
            initializeMonthlyPaymentsPagination();
        }
        monthlyPaymentsPagination.updateData([{ month: 'Error loading data', totalPayments: 0, isError: true }]);
        showNotification('Error loading monthly payments data', 'error');
    }
}

// Initialize pending fees pagination
function initializePendingFeesPagination() {
    pendingFeesPagination = new TablePagination({
        containerId: 'pending-fees-container',
        tableId: 'pendingFeesTable',
        data: [],
        pageSize: 10,
        renderRow: (row, index) => {
            if (row.isTotal) {
                return `<tr style='font-weight:bold;background:#f9f9f9;'><td colspan='3' style='text-align:right;'>Total Pending Fees</td><td>₹${row.totalAmount.toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr>`;
            }
            const admissionDate = row.admissionDate ? new Date(row.admissionDate).toLocaleDateString('en-IN') : 'N/A';
            return `<tr><td>${row.studentName}</td><td>${row.course}</td><td>₹${row.pendingAmount}</td><td>${admissionDate}</td></tr>`;
        },
        searchFilter: (row, searchTerm) => {
            if (row.isTotal) return false; // Don't include total row in search
            const term = searchTerm.toLowerCase();
            return (row.studentName && row.studentName.toLowerCase().includes(term)) ||
                   (row.course && row.course.toLowerCase().includes(term)) ||
                   (row.pendingAmount && row.pendingAmount.toString().includes(term));
        }
    });
    
    window.pending_fees_containerPagination = pendingFeesPagination;
}

// 3. Pending Fees
async function loadPendingFees() {
    try {
        const res = await fetch(`${REPORTS_API_BASE}/pending-fees`);
        if (!res.ok) throw new Error('Failed to fetch data');
        
        const data = await res.json();
        const countDiv = document.getElementById('pendingFeesCount');
        
        // Initialize pagination if not already done
        if (!pendingFeesPagination) {
            initializePendingFeesPagination();
        }
        
        if (data.length) {
            let total = data.reduce((sum, row) => sum + Number(row.pendingAmount), 0);
            
            // Add total row to data
            const dataWithTotal = [...data, { 
                studentName: 'Total Pending Fees', 
                course: '', 
                pendingAmount: '', 
                admissionDate: '', 
                totalAmount: total, 
                isTotal: true 
            }];
            
            pendingFeesPagination.updateData(dataWithTotal);
            countDiv.textContent = `Total Students with Pending Fees: ${data.length}`;
        } else {
            pendingFeesPagination.updateData([]);
            countDiv.textContent = 'Total Students with Pending Fees: 0';
        }
    } catch (error) {
        console.error('Error loading pending fees:', error);
        if (!pendingFeesPagination) {
            initializePendingFeesPagination();
        }
        pendingFeesPagination.updateData([]);
        const countDiv = document.getElementById('pendingFeesCount');
        countDiv.textContent = 'Error loading pending fees data';
        showNotification('Error loading pending fees data', 'error');
    }
}

// 3.1. Pending Fees by Month
async function loadPendingFeesByMonth() {
    const month = document.getElementById('pendingFeesMonthPicker').value;
    const countDiv = document.getElementById('pendingFeesCount');
    
    if (!month) {
        await loadPendingFees();
        return;
    }
    
    // Initialize pagination if not already done
    if (!pendingFeesPagination) {
        initializePendingFeesPagination();
    }
    
    // Show loading state
    pendingFeesPagination.updateData([{ studentName: 'Loading...', course: '', pendingAmount: '', admissionDate: '' }]);
    countDiv.textContent = '';
    
    try {
        const response = await fetch(`${REPORTS_API_BASE}/pending-fees-by-month?month=${month}`);
        const data = await response.json();
        
        if (data.length) {
            let total = data.reduce((sum, row) => sum + Number(row.pendingAmount), 0);
            
            // Add total row to data
            const dataWithTotal = [...data, { 
                studentName: 'Total Pending Fees', 
                course: '', 
                pendingAmount: '', 
                admissionDate: '', 
                totalAmount: total, 
                isTotal: true 
            }];
            
            pendingFeesPagination.updateData(dataWithTotal);
            countDiv.textContent = `Students with Pending Fees (${month}): ${data.length}`;
        } else {
            pendingFeesPagination.updateData([]);
            countDiv.textContent = `Students with Pending Fees (${month}): 0`;
        }
    } catch (err) {
        pendingFeesPagination.updateData([]);
        countDiv.textContent = 'Error loading data';
    }
}

// 4. Enquiry Summary
async function loadEnquirySummary() {
    const res = await fetch(`${REPORTS_API_BASE}/monthly-enquiries`);
    const data = await res.json();
    const tbody = document.querySelector('#enquirySummaryTable tbody');
    tbody.innerHTML = data.map(row => `<tr><td>${row.month}</td><td>${row.totalEnquiries}</td></tr>`).join('');
}

// Chart.js Bar Chart Helper
function renderBarChart(canvasId, labels, data, label) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (window[canvasId + '_chart']) window[canvasId + '_chart'].destroy();
    window[canvasId + '_chart'] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label,
                data,
                backgroundColor: 'rgba(54, 162, 235, 0.6)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1,
                borderRadius: 6,
                maxBarThickness: 32
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: false }
            },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, grid: { color: '#eee' } }
            }
        }
    });
}

// Excel Export Helper
function exportTableToExcel(tableId) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const wb = XLSX.utils.table_to_book(table, {sheet: "Report"});
    XLSX.writeFile(wb, `${tableId}_${new Date().toISOString().slice(0,10)}.xlsx`);
}

// === Students By Month Feature ===
function getCurrentMonthString() {
    const now = new Date();
    return now.toISOString().slice(0, 7); // 'YYYY-MM'
}

// Initialize students by month pagination
function initializeStudentsByMonthPagination() {
    studentsByMonthPagination = new TablePagination({
        containerId: 'students-by-month-container',
        tableId: 'studentsByMonthTable',
        data: [],
        pageSize: 10,
        renderRow: (student, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${student.name || ''}</td>
                <td>${student.fatherName || ''}</td>
                <td>${student.courses || ''}</td>
            </tr>
        `,
        searchFilter: (student, searchTerm) => {
            const term = searchTerm.toLowerCase();
            return (student.name && student.name.toLowerCase().includes(term)) ||
                   (student.fatherName && student.fatherName.toLowerCase().includes(term)) ||
                   (student.courses && student.courses.toLowerCase().includes(term));
        }
    });
    
    window.students_by_month_containerPagination = studentsByMonthPagination;
}

// Initialize all students pagination
function initializeAllStudentsPagination() {
    allStudentsPagination = new TablePagination({
        containerId: 'all-students-container',
        tableId: 'allStudentsTable',
        data: [],
        pageSize: 15,
        renderRow: (student, index) => {
            const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN') : 'N/A';
            const timing = student.timingStartTime && student.timingEndTime 
                ? `${student.timingStartTime} - ${student.timingEndTime}` 
                : 'N/A';
            const totalFee = student.totalCourseFee ? `₹${parseFloat(student.totalCourseFee).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            const paidAmount = student.paidAmount ? `₹${parseFloat(student.paidAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            const remainingAmount = student.remainingAmount ? `₹${parseFloat(student.remainingAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'N/A';
            
            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${student.name || 'N/A'}</td>
                    <td>${student.fatherName || 'N/A'}</td>
                    <td>${student.motherName || 'N/A'}</td>
                    <td>${student.dob || 'N/A'}</td>
                    <td>${student.email || 'N/A'}</td>
                    <td>${student.phoneNumber || 'N/A'}</td>
                    <td>${student.address || 'N/A'}</td>
                    <td>${student.courses || 'N/A'}</td>
                    <td>${student.courseDuration || 'N/A'}</td>
                    <td>${totalFee}</td>
                    <td>${paidAmount}</td>
                    <td>${remainingAmount}</td>
                    <td>${admissionDate}</td>
                    <td>${timing}</td>
                </tr>
            `;
        },
        searchFilter: (student, searchTerm) => {
            const term = searchTerm.toLowerCase();
            return (student.name && student.name.toLowerCase().includes(term)) ||
                   (student.fatherName && student.fatherName.toLowerCase().includes(term)) ||
                   (student.phoneNumber && student.phoneNumber.includes(term)) ||
                   (student.email && student.email.toLowerCase().includes(term)) ||
                   (student.courses && student.courses.toLowerCase().includes(term));
        }
    });
    
    window.all_students_containerPagination = allStudentsPagination;
}

async function loadStudentsByMonth() {
    const month = document.getElementById('studentsMonthPicker').value;
    const countDiv = document.getElementById('studentsByMonthCount');
    
    // Initialize pagination if not already done
    if (!studentsByMonthPagination) {
        initializeStudentsByMonthPagination();
    }
    
    // Show loading state
    studentsByMonthPagination.updateData([{ name: 'Loading...', fatherName: '', courses: '' }]);
    countDiv.textContent = '';
    
    try {
        const response = await fetch(`${REPORTS_API_BASE}/students-by-month?month=${month}`);
        const students = await response.json();
        
        if (students.length === 0) {
            studentsByMonthPagination.updateData([]);
            countDiv.textContent = 'Total Students: 0';
            return;
        }
        
        countDiv.textContent = `Total Students: ${students.length}`;
        studentsByMonthPagination.updateData(students);
        
    } catch (err) {
        studentsByMonthPagination.updateData([]);
        countDiv.textContent = 'Error loading data';
    }
}
window.loadStudentsByMonth = loadStudentsByMonth;
window.loadPendingFeesByMonth = loadPendingFeesByMonth;

// Export all reports function
function exportAllReports() {
    const tables = [
        { id: 'studentAdmissionsTable', name: 'Student_Admissions' },
        { id: 'monthlyPaymentsTable', name: 'Monthly_Payments' },
        { id: 'pendingFeesTable', name: 'Pending_Fees' },
        { id: 'studentsByMonthTable', name: 'Students_By_Month' },
        { id: 'allStudentsTable', name: 'All_Students_Details' }
    ];
    
    tables.forEach(table => {
        const tableElement = document.getElementById(table.id);
        if (tableElement && tableElement.querySelector('tbody').children.length > 0) {
            setTimeout(() => {
                exportTableToExcel(table.id, table.name);
            }, 500);
        }
    });
    
    showNotification('All available reports are being exported...', 'success');
}

// Enhanced export function with custom filename
function exportTableToExcel(tableId, customName = null) {
    const table = document.getElementById(tableId);
    if (!table) return;
    
    const filename = customName || tableId;
    const wb = XLSX.utils.table_to_book(table, {sheet: "Report"});
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0,10)}.xlsx`);
}

// Make functions globally available
window.exportAllReports = exportAllReports;
window.exportTableToExcel = exportTableToExcel;

// === Receipt Lookup Functionality ===

// Lookup receipt number and show student details
async function lookupReceiptNumber() {
    const receiptInput = document.getElementById('receiptNumberInput');
    const receiptNumber = receiptInput.value.trim();
    
    if (!receiptNumber) {
        showNotification('Please enter a receipt number', 'error');
        return;
    }
    
    const panel = document.getElementById('receipt-details-panel');
    const content = document.getElementById('receipt-content');
    
    // Show panel and loading state
    panel.style.display = 'block';
    content.innerHTML = `
        <div class="receipt-loading">
            <i class="fas fa-spinner"></i>
            <h4>Looking up receipt...</h4>
            <p>Please wait while we fetch the details</p>
        </div>
    `;
    
    try {
        const response = await fetch(`${REPORTS_API_BASE}/receipt-lookup?receiptNumber=${encodeURIComponent(receiptNumber)}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.found) {
            displayReceiptDetails(data.receipt, data.student);
        } else {
            displayReceiptNotFound(receiptNumber);
        }
        
    } catch (error) {
        console.error('Error looking up receipt:', error);
        displayReceiptError(error.message);
    }
}

// Display receipt details with student information
function displayReceiptDetails(receipt, student) {
    const content = document.getElementById('receipt-content');
    
    // Format dates
    const paymentDate = receipt.paymentDate ? new Date(receipt.paymentDate).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }) : 'N/A';
    
    const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }) : 'N/A';
    
    // Calculate fee status
    const totalFee = parseFloat(student.totalCourseFee) || 0;
    const paidAmount = parseFloat(receipt.amount) || 0;
    const remainingAmount = totalFee - paidAmount;
    
    let feeStatus = 'paid';
    if (remainingAmount > 0) {
        feeStatus = 'pending';
    }
    
    content.innerHTML = `
        <div class="student-details-card">
            <h5 style="margin: 0 0 16px 0; color: #2c3e50; font-size: 1.1rem; font-weight: 700;">
                <i class="fas fa-user-graduate"></i> Student Information
            </h5>
            <div class="student-details-grid">
                <div class="detail-group">
                    <span class="detail-label">Student Name</span>
                    <span class="detail-value highlight">${student.name || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Father's Name</span>
                    <span class="detail-value">${student.fatherName || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Contact Number</span>
                    <span class="detail-value">${student.contactNumber || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Email</span>
                    <span class="detail-value">${student.email || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Course</span>
                    <span class="detail-value">${student.courses || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Admission Date</span>
                    <span class="detail-value">${admissionDate}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Total Course Fee</span>
                    <span class="detail-value amount">₹${totalFee.toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Fee Status</span>
                    <span class="status-indicator ${feeStatus}">
                        <i class="fas ${feeStatus === 'paid' ? 'fa-check-circle' : 'fa-clock'}"></i>
                        ${feeStatus === 'paid' ? 'Fully Paid' : `₹${remainingAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})} Pending`}
                    </span>
                </div>
            </div>
        </div>
        
        <div class="payment-details-card">
            <h5 style="margin: 0 0 16px 0; color: #2c3e50; font-size: 1.1rem; font-weight: 700;">
                <i class="fas fa-receipt"></i> Payment Details
            </h5>
            <div class="payment-details-grid">
                <div class="detail-group">
                    <span class="detail-label">Receipt Number</span>
                    <span class="detail-value highlight">${receipt.receiptNumber || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Payment Date</span>
                    <span class="detail-value">${paymentDate}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Amount Paid</span>
                    <span class="detail-value amount">₹${paidAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Payment Method</span>
                    <span class="detail-value">${receipt.paymentMethod || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Description</span>
                    <span class="detail-value">${receipt.description || 'N/A'}</span>
                </div>
                <div class="detail-group">
                    <span class="detail-label">Status</span>
                    <span class="status-indicator paid">
                        <i class="fas fa-check-circle"></i>
                        ${receipt.status || 'Completed'}
                    </span>
                </div>
            </div>
        </div>
    `;
    
    showNotification('Receipt details loaded successfully', 'success');
}

// Display receipt not found message
function displayReceiptNotFound(receiptNumber) {
    const content = document.getElementById('receipt-content');
    
    content.innerHTML = `
        <div class="receipt-error">
            <i class="fas fa-search"></i>
            <h4>Receipt Not Found</h4>
            <p>No receipt found with number: <strong>${receiptNumber}</strong></p>
            <p style="margin-top: 8px; font-size: 0.85rem;">Please check the receipt number and try again.</p>
        </div>
    `;
    
    showNotification('Receipt not found', 'error');
}

// Display error message
function displayReceiptError(errorMessage) {
    const content = document.getElementById('receipt-content');
    
    content.innerHTML = `
        <div class="receipt-error">
            <i class="fas fa-exclamation-triangle"></i>
            <h4>Error Loading Receipt</h4>
            <p>Unable to fetch receipt details.</p>
            <p style="margin-top: 8px; font-size: 0.85rem; opacity: 0.8;">${errorMessage}</p>
        </div>
    `;
    
    showNotification('Error loading receipt details', 'error');
}

// Close receipt details panel
function closeReceiptDetails() {
    const panel = document.getElementById('receipt-details-panel');
    panel.style.display = 'none';
    
    // Clear the input
    const receiptInput = document.getElementById('receiptNumberInput');
    receiptInput.value = '';
}

// Add Enter key support for receipt lookup
document.addEventListener('DOMContentLoaded', function() {
    const receiptInput = document.getElementById('receiptNumberInput');
    if (receiptInput) {
        receiptInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                lookupReceiptNumber();
            }
        });
    }
});

// Make functions globally available
window.lookupReceiptNumber = lookupReceiptNumber;
window.closeReceiptDetails = closeReceiptDetails;

// === Enhanced Report Management Functions ===

// Refresh all reports
async function refreshAllReports() {
    const refreshBtn = document.querySelector('.refresh-btn');
    const originalContent = refreshBtn.innerHTML;
    
    // Show loading state
    refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Refreshing...';
    refreshBtn.disabled = true;
    
    // Add loading class to all report cards
    const reportCards = document.querySelectorAll('.report-card');
    reportCards.forEach(card => card.classList.add('loading'));
    
    try {
        // Refresh all reports
        await Promise.all([
            loadStudentAdmissions(),
            loadMonthlyPayments(),
            loadPendingFees(),
            loadStudentsByMonth(),
            loadAllStudents()
        ]);
        
        showNotification('All reports refreshed successfully', 'success');
        
    } catch (error) {
        console.error('Error refreshing reports:', error);
        showNotification('Error refreshing some reports', 'error');
    } finally {
        // Restore button state
        refreshBtn.innerHTML = originalContent;
        refreshBtn.disabled = false;
        
        // Remove loading class from all report cards
        reportCards.forEach(card => card.classList.remove('loading'));
    }
}

// Enhanced period filter functionality
function handlePeriodChange() {
    const period = document.getElementById('reportPeriod').value;
    
    // Show notification about period change
    const periodLabels = {
        'current-month': 'Current Month',
        'last-month': 'Last Month',
        'last-3-months': 'Last 3 Months',
        'last-6-months': 'Last 6 Months',
        'current-year': 'Current Year',
        'all-time': 'All Time'
    };
    
    showNotification(`Filtering reports for: ${periodLabels[period]}`, 'success');
    
    // Refresh reports with new period
    refreshAllReports();
}

// Initialize period selector
document.addEventListener('DOMContentLoaded', function() {
    const periodSelect = document.getElementById('reportPeriod');
    if (periodSelect) {
        periodSelect.addEventListener('change', handlePeriodChange);
    }
});

// Enhanced export functionality with progress indication
async function exportAllReports() {
    const exportBtn = document.querySelector('.export-btn');
    const originalContent = exportBtn.innerHTML;
    
    // Show loading state
    exportBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Exporting...';
    exportBtn.disabled = true;
    
    try {
        const tables = [
            { id: 'studentAdmissionsTable', name: 'Student_Admissions' },
            { id: 'monthlyPaymentsTable', name: 'Monthly_Payments' },
            { id: 'pendingFeesTable', name: 'Pending_Fees' },
            { id: 'studentsByMonthTable', name: 'Students_By_Month' }
        ];
        
        let exportedCount = 0;
        
        for (const table of tables) {
            const tableElement = document.getElementById(table.id);
            if (tableElement && tableElement.querySelector('tbody').children.length > 0) {
                await new Promise(resolve => {
                    setTimeout(() => {
                        exportTableToExcel(table.id, table.name);
                        exportedCount++;
                        resolve();
                    }, 500 * exportedCount); // Stagger exports
                });
            }
        }
        
        if (exportedCount > 0) {
            showNotification(`Successfully exported ${exportedCount} reports`, 'success');
        } else {
            showNotification('No data available to export', 'error');
        }
        
    } catch (error) {
        console.error('Error exporting reports:', error);
        showNotification('Error exporting reports', 'error');
    } finally {
        // Restore button state
        exportBtn.innerHTML = originalContent;
        exportBtn.disabled = false;
    }
}

// Enhanced table export with better formatting
function exportTableToExcel(tableId, customName = null) {
    const table = document.getElementById(tableId);
    if (!table) return;
    
    // Clone table to avoid modifying original
    const tableClone = table.cloneNode(true);
    
    // Remove any action buttons or non-data elements
    const actionElements = tableClone.querySelectorAll('.action-btn, .close-btn, .lookup-btn');
    actionElements.forEach(el => el.remove());
    
    // Format the filename with timestamp
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = `${customName || tableId}_${timestamp}.xlsx`;
    
    // Create workbook and export
    const wb = XLSX.utils.table_to_book(tableClone, {
        sheet: customName || "Report",
        raw: false
    });
    
    // Add some styling to the workbook (basic)
    const ws = wb.Sheets[wb.SheetNames[0]];
    
    // Set column widths
    const colWidths = [];
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let C = range.s.c; C <= range.e.c; ++C) {
        colWidths.push({ wch: 20 }); // Set width to 20 characters
    }
    ws['!cols'] = colWidths;
    
    XLSX.writeFile(wb, filename);
}

// Make functions globally available
window.refreshAllReports = refreshAllReports;
window.exportAllReports = exportAllReports;
window.exportTableToExcel = exportTableToExcel;
