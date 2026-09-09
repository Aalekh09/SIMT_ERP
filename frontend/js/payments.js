// Shared payment workflows; student pages do not load payment data at startup.
(function () {
const API_BASE = window.API_BASE || '';
const API_URL = API_BASE + '/api/students';
const PAYMENT_API_URL = API_BASE + '/api/payments';
let allPayments = [];
async function paymentError(response, fallback) {
    try {
        const body = await response.json();
        if (body.message) return body.message;
    } catch (_) { /* Some servers return an empty error response. */ }
    return fallback + ' (HTTP ' + response.status + ').';
}
function paymentStudentId(student) { return student.studentCode || ('STU' + String(student.id).padStart(4, '0')); }
function showNotification(message, type = false) {
    window.showToast(message, type === true || type === 'error' ? 'error' : 'success');
}
// Toggle receipt input based on selection
function toggleReceiptInput() {
    const receiptType = document.getElementById('receiptType').value;
    const manualReceiptGroup = document.getElementById('manualReceiptGroup');
    const manualReceiptInput = document.getElementById('manualReceiptNumber');

    if (receiptType === 'manual') {
        manualReceiptGroup.style.display = 'block';
        manualReceiptInput.required = true;
    } else {
        manualReceiptGroup.style.display = 'none';
        manualReceiptInput.required = false;
        manualReceiptInput.value = '';
    }
}

// Make function globally accessible
window.toggleReceiptInput = toggleReceiptInput;


const paymentForm = document.getElementById('paymentForm');
const addPaymentBtn = document.getElementById('addPaymentBtn');
const cancelPaymentBtn = document.getElementById('cancelPaymentBtn');
const studentSelect = document.getElementById('studentSelect');
const paymentsTableBody = document.querySelector('#paymentsTable tbody');

function updateSelectedPaymentStudent() {
    const option = studentSelect?.options[studentSelect.selectedIndex];
    const hasStudent = option && option.value;
    const strip = document.getElementById('paymentBalanceStrip');
    const summary = document.getElementById('selectedStudentSummary');
    if (strip) strip.style.display = hasStudent ? 'grid' : 'none';
    if (summary) summary.style.display = hasStudent ? 'flex' : 'none';
    if (!hasStudent) return;
    const total = Number(option.getAttribute('data-total') || 0);
    const paid = Number(option.getAttribute('data-paid') || 0);
    const balance = Number(option.getAttribute('data-balance') || 0);
    document.getElementById('summaryStudentName').textContent = option.getAttribute('data-name') || option.text;
    document.getElementById('summaryStudentId').textContent = `ID: ${option.text.split(' — ')[0]}`;
    document.getElementById('summaryStudentMeta').textContent = `Father: ${option.getAttribute('data-father') || 'N/A'} • ${option.getAttribute('data-course') || 'N/A'}`;
    document.getElementById('paymentTotalFee').textContent = `₹${total.toFixed(2)}`;
    document.getElementById('paymentAlreadyPaid').textContent = `₹${paid.toFixed(2)}`;
    document.getElementById('paymentBalanceDue').textContent = `₹${balance.toFixed(2)}`;
    const amount = document.getElementById('amount');
    amount.max = balance;
    amount.value = balance > 0 ? balance.toFixed(2) : '';
    document.getElementById('amountLimitHint').textContent = `Maximum payable: ₹${balance.toFixed(2)}. A higher amount is not allowed.`;
}

if (studentSelect) studentSelect.addEventListener('change', updateSelectedPaymentStudent);

// Initialize payment form
let paymentSubmissionPending = false;
if (paymentForm) {
    paymentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (paymentSubmissionPending) return;

        const studentId = studentSelect.value;
        if (!studentId) {
            showNotification('Please select a student', true);
            return;
        }

        const selectedOption = studentSelect.options[studentSelect.selectedIndex];
        const studentName = selectedOption.getAttribute('data-name') || selectedOption.text;
        const studentPhone = studentSelect.options[studentSelect.selectedIndex].getAttribute('data-phone');
        const paymentAmount = parseFloat(document.getElementById('amount').value);

        if (!paymentAmount || paymentAmount <= 0) {
            showNotification('Please enter a valid amount', true);
            return;
        }
        const maximumPayable = Number(selectedOption.getAttribute('data-balance') || 0);
        if (paymentAmount > maximumPayable) {
            showNotification(`Payment cannot exceed the remaining balance of ₹${maximumPayable.toFixed(2)}`, true);
            return;
        }

        const receiptType = document.getElementById('receiptType').value;
        const manualReceiptNumber = document.getElementById('manualReceiptNumber').value;

        const paymentData = {
            student: {
                id: studentId,
                name: studentName,
                phoneNumber: studentPhone
            },
            amount: paymentAmount,
            paymentMethod: document.getElementById('paymentMethod').value,
            description: document.getElementById('description').value || 'Course fee payment',
            manualReceiptNumber: receiptType === 'manual' ? manualReceiptNumber : null
        };

        const submitButton = paymentForm.querySelector('button[type="submit"]');
        const originalButtonContent = submitButton.innerHTML;
        paymentSubmissionPending = true;
        submitButton.disabled = true;
        submitButton.setAttribute('aria-busy', 'true');
        submitButton.textContent = 'Adding payment...';

        try {
            const paymentResponse = await fetch(PAYMENT_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paymentData)
            });

            if (paymentResponse.ok) {
                const payment = await paymentResponse.json();
                showNotification('Payment added successfully!');
                const modal = document.getElementById('addPaymentModal');
                if (modal) modal.style.display = 'none';
                paymentForm.reset();
                // Reset receipt input visibility after form reset
                toggleReceiptInput();
                generateReceipt(payment);
                await fetchPayments();
            } else {
                throw new Error(await paymentError(paymentResponse, 'Payment could not be saved'));
            }
        } catch (error) {
            showNotification(error.message || 'Error adding payment', true);
            console.error(error);
        } finally {
            paymentSubmissionPending = false;
            submitButton.disabled = false;
            submitButton.removeAttribute('aria-busy');
            submitButton.innerHTML = originalButtonContent;
        }
    });
}

// Initialize add payment button
if (addPaymentBtn) {
    addPaymentBtn.addEventListener('click', async () => {
        const modal = document.getElementById('addPaymentModal');
        if (modal) modal.style.display = 'block';
        await loadStudentsForPayment();
    });
}

// Initialize close modal button
const closeAddPaymentModalBtn = document.getElementById('closeAddPaymentModalBtn');
if (closeAddPaymentModalBtn) {
    closeAddPaymentModalBtn.addEventListener('click', () => {
        const modal = document.getElementById('addPaymentModal');
        if (modal) modal.style.display = 'none';
        paymentForm.reset();
        // Reset receipt input visibility after form reset
        toggleReceiptInput();
    });
}

// Initialize cancel payment button
if (cancelPaymentBtn) {
    cancelPaymentBtn.addEventListener('click', () => {
        const modal = document.getElementById('addPaymentModal');
        if (modal) modal.style.display = 'none';
        paymentForm.reset();
        // Reset receipt input visibility after form reset
        toggleReceiptInput();
    });
}

// Load students for payment form
async function loadStudentsForPayment() {
    try {
        const response = await fetch(API_URL);
        const students = await response.json();
        window._allStudentsForPayment = students.filter(student => Number(student.remainingAmount ?? 0) > 0);
        studentSelect.innerHTML = '<option value="">Select Student</option>';
        window._allStudentsForPayment.forEach(student => {
            const option = document.createElement('option');
            option.value = student.id;
            option.textContent = `${paymentStudentId(student)} — ${student.name} — Father: ${student.fatherName || 'N/A'} — ${student.courses || 'N/A'}`;
            option.setAttribute('data-name', student.name || '');
            option.setAttribute('data-phone', student.phoneNumber);
            option.setAttribute('data-father', student.fatherName || '');
            option.setAttribute('data-course', student.courses || '');
            option.setAttribute('data-total', student.totalCourseFee || 0);
            option.setAttribute('data-paid', student.paidAmount || 0);
            option.setAttribute('data-balance', student.remainingAmount || 0);
            studentSelect.appendChild(option);
        });
    } catch (error) {
        showNotification('Error loading students', true);
        console.error(error);
    }
}

// Fetch and display payments
let paymentPage = 0;
let paymentPageSize = 10;
let paymentSearch = '';
let paymentRequest = 0;
let paymentSearchTimer;
async function fetchPayments(page = paymentPage) {
    if (!paymentsTableBody) return;
    const request = ++paymentRequest;
    if (!document.getElementById('paymentPager')) initializePaymentsPagination();
    const pager = document.getElementById('paymentPager');
    pager.querySelectorAll('button').forEach(button => button.disabled = true);
    pager.querySelector('[role="status"]').textContent = 'Loading payments...';
    try {
        const query = new URLSearchParams({page, size: paymentPageSize, search: paymentSearch});
        const response = await fetch(PAYMENT_API_URL + '?' + query);
        if (!response.ok) throw new Error(await paymentError(response, 'Unable to load payments'));
        const result = await response.json();
        if (!Array.isArray(result.content)) throw new Error("Payment pagination requires the updated backend. Restart or deploy the backend, then refresh this page.");
        if (request !== paymentRequest) return;
        if (page > 0 && page >= result.totalPages) return fetchPayments(Math.max(0, result.totalPages - 1));
        paymentPage = page;
        allPayments = result.content;
        paymentsTableBody.innerHTML = result.content.length ? result.content.map(renderPaymentRow).join('') : '<tr><td colspan="9">No payments found</td></tr>';
        const start = result.totalElements ? page * paymentPageSize + 1 : 0;
        const end = page * paymentPageSize + result.content.length;
        pager.querySelector('[role="status"]').innerHTML = `Showing <strong>${start}-${end}</strong> of <strong>${result.totalElements}</strong> payments`;
        pager.querySelector('[data-page-number]').textContent = `Page ${result.totalPages ? page + 1 : 0} of ${result.totalPages}`;
        pager.querySelector('[data-prev]').disabled = page === 0;
        pager.querySelector('[data-next]').disabled = page + 1 >= result.totalPages;
    } catch (error) {
        if (request !== paymentRequest) return;
        pager.querySelector('[role="status"]').textContent = error.message + ' Use Refresh to retry.';
        showNotification('Error fetching payments', true);
    } finally {
        if (request === paymentRequest) pager.querySelector('[data-refresh]').disabled = false;
    }
}
function initializePaymentsPagination() {
    if (document.getElementById('paymentPager')) return;
    const pager = document.createElement('div');
    pager.id = 'paymentPager';
    pager.className = 'payment-pagination';
    pager.innerHTML = `<div class="payment-page-summary">
            <span role="status" aria-live="polite">Loading payments...</span>
            <label class="payment-page-size-label">Rows per page
                <select aria-label="Payments per page"><option>10</option><option>25</option><option>50</option></select>
            </label>
        </div>
        <div class="payment-page-actions">
            <button type="button" class="payment-page-button" data-prev><i class="fas fa-chevron-left" aria-hidden="true"></i> Previous</button>
            <span class="payment-page-number" data-page-number>Page 0 of 0</span>
            <button type="button" class="payment-page-button payment-page-next" data-next>Next <i class="fas fa-chevron-right" aria-hidden="true"></i></button>
            <button type="button" class="payment-refresh-button" data-refresh title="Refresh payments"><i class="fas fa-sync-alt" aria-hidden="true"></i><span>Refresh</span></button>
        </div>`;
    document.getElementById('paymentsTable').parentElement.after(pager);
    pager.querySelector('[data-prev]').onclick = () => fetchPayments(paymentPage - 1);
    pager.querySelector('[data-next]').onclick = () => fetchPayments(paymentPage + 1);
    pager.querySelector('[data-refresh]').onclick = () => fetchPayments();
    pager.querySelector('select').onchange = event => { paymentPageSize = Number(event.target.value); fetchPayments(0); };
    document.getElementById('paymentSearchInput')?.addEventListener('input', event => {
        paymentSearch = event.target.value;
        ++paymentRequest;
        clearTimeout(paymentSearchTimer);
        paymentSearchTimer = setTimeout(() => fetchPayments(0), 300);
    });
}

// Render a single payment row for pagination
function renderPaymentRow(payment, index) {
    const receiptType = payment.isManualReceipt ? 'Manual' : 'Auto';
    const receiptTypeClass = payment.isManualReceipt ? 'manual' : 'auto';

    return `
        <tr>
            <td>${payment.receiptNumber || 'N/A'}</td>
            <td><strong>${payment.student ? payment.student.name : 'N/A'}</strong><small class="table-secondary">Father: ${payment.student?.fatherName || 'N/A'}</small></td>
            <td>${payment.student?.courses || 'N/A'}</td>
            <td>₹${payment.amount || 0}</td>
            <td>${payment.paymentMethod || 'N/A'}</td>
            <td>${payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : 'N/A'}</td>
            <td>
                <span class="status-badge ${payment.status ? payment.status.toLowerCase() : 'pending'}">${payment.status || 'Pending'}</span>
            </td>
            <td>
                <span class="receipt-type ${receiptTypeClass}">${receiptType}</span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon" onclick="return fetchPaymentAndGenerateReceipt(${payment.id})" title="Generate Receipt">
                        <i class="fas fa-receipt"></i>
                    </button>
                    <button class="btn-icon btn-edit" onclick="return editPayment(${payment.id})" title="Edit Payment">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-danger" onclick="return deletePayment(${payment.id})" title="Delete Payment">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

// Generate receipt for a payment
async function fetchPaymentAndGenerateReceipt(paymentId) {
    try {
        const response = await fetch(`${PAYMENT_API_URL}/${paymentId}`);
        const payment = await response.json();
        generateReceipt(payment);
    } catch (error) {
        showNotification('Error generating receipt', true);
        console.error(error);
    }
}

// Generate compact professional payment receipt


// Delete payment
async function deletePayment(id) {
    if (!confirm("Delete this payment? The student paid amount and remaining balance will be updated.")) return;
    try {
        const response = await fetch(`${PAYMENT_API_URL}/${id}`, {
            method: 'DELETE'
        });
        if (response.ok) {
            showNotification('Payment deleted successfully!');
            await fetchPayments();
        } else {
            showNotification('Error deleting payment', true);
        }
    } catch (error) {
        showNotification('Error deleting payment', true);
        console.error(error);
    }
}

// Payment search functionality is handled by pagination system above

// Student search for Add Payment modal
const studentSearchInput = document.getElementById('studentSearchInput');
if (studentSearchInput && studentSelect) {
    studentSearchInput.addEventListener('input', function () {
        const searchTerm = this.value.trim().toLowerCase();
        const suggestions = document.getElementById('paymentStudentSuggestions');
        studentSelect.innerHTML = '<option value="">Select Student</option>';
        if (!searchTerm) {
            if (suggestions) { suggestions.hidden = true; suggestions.innerHTML = ''; }
            updateSelectedPaymentStudent();
            return;
        }
        const matches = (window._allStudentsForPayment || []).filter(student => {
            const haystack = [student.name, student.fatherName, student.studentCode, student.id, student.phoneNumber, student.courses].join(' ').toLowerCase();
            return haystack.includes(searchTerm);
        }).slice(0, 8);
        if (suggestions) {
            suggestions.innerHTML = matches.length ? matches.map(student => `
                <button type="button" class="payment-student-result" data-student-id="${student.id}">
                    <span class="result-avatar">${(student.name || '?').trim().charAt(0).toUpperCase()}</span>
                    <span class="result-primary"><strong>${student.name}</strong><small>${paymentStudentId(student)} • Father: ${student.fatherName || 'N/A'}</small></span>
                    <span class="result-secondary"><strong>${student.courses || 'N/A'}</strong><small>Due ₹${Number(student.remainingAmount || 0).toFixed(2)}</small></span>
                </button>`).join('') : '<div class="payment-no-results">No matching student with a pending balance.</div>';
            suggestions.hidden = false;
            suggestions.querySelectorAll('.payment-student-result').forEach(button => button.addEventListener('click', () => {
                const student = matches.find(item => String(item.id) === button.dataset.studentId);
                if (!student) return;
                const option = document.createElement('option');
                option.value = student.id;
                option.textContent = `${paymentStudentId(student)} — ${student.name}`;
                [['data-name', student.name], ['data-phone', student.phoneNumber], ['data-father', student.fatherName], ['data-course', student.courses], ['data-total', student.totalCourseFee], ['data-paid', student.paidAmount], ['data-balance', student.remainingAmount]].forEach(([key, value]) => option.setAttribute(key, value || 0));
                option.selected = true;
                studentSelect.appendChild(option);
                studentSearchInput.value = `${student.name} — ${paymentStudentId(student)}`;
                suggestions.hidden = true;
                updateSelectedPaymentStudent();
            }));
        }
        updateSelectedPaymentStudent();
    });
}


function populateEditPaymentForm(payment) {
    // Set payment ID
    document.getElementById('editPaymentId').value = payment.id;

    // Set student information (readonly)
    document.getElementById('editStudentName').value = payment.student ? payment.student.name : 'N/A';
    document.getElementById('editStudentCourse').value = payment.student ? payment.student.courses : 'N/A';

    // Set payment details (editable)
    document.getElementById('editReceiptNumber').value = payment.receiptNumber || '';
    document.getElementById('editPaymentAmount').value = payment.amount || '';
    document.getElementById('editPaymentMethod').value = payment.paymentMethod || '';
    document.getElementById('editPaymentStatus').value = payment.status || 'Completed';
    document.getElementById('editPaymentDescription').value = payment.description || '';

    // Set payment date
    if (payment.paymentDate) {
        const date = new Date(payment.paymentDate);
        const formattedDate = date.toISOString().split('T')[0];
        document.getElementById('editPaymentDate').value = formattedDate;
    }
}

// Handle edit payment form submission
async function handleEditPaymentSubmit(event) {
    event.preventDefault();

    const formData = new FormData(event.target);
    const paymentId = formData.get('paymentId');

    // Build payment update object with proper validation
    const paymentUpdate = {};

    // Only include fields that have values
    const receiptNumber = formData.get('receiptNumber');
    if (receiptNumber && receiptNumber.trim()) {
        paymentUpdate.receiptNumber = receiptNumber.trim();
    }

    const amount = formData.get('amount');
    if (amount && !isNaN(parseFloat(amount))) {
        paymentUpdate.amount = parseFloat(amount);
    }

    const paymentMethod = formData.get('paymentMethod');
    if (paymentMethod && paymentMethod.trim()) {
        paymentUpdate.paymentMethod = paymentMethod.trim();
    }

    const paymentDate = formData.get('paymentDate');
    if (paymentDate) {
        // Convert date to LocalDateTime format expected by backend
        paymentUpdate.paymentDate = paymentDate + 'T12:00:00';
    }

    const status = formData.get('status');
    if (status && status.trim()) {
        paymentUpdate.status = status.trim();
    }

    const description = formData.get('description');
    if (description && description.trim()) {
        paymentUpdate.description = description.trim();
    }

    console.log('Updating payment with data:', paymentUpdate);

    try {
        const response = await fetch(`${PAYMENT_API_URL}/${paymentId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(paymentUpdate)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Server error:', errorText);
            throw new Error(`Failed to update payment: ${response.status} - ${errorText}`);
        }

        // Close modal
        closeEditPaymentModal();

        // Refresh payments list
        await fetchPayments();

        showNotification('Payment updated successfully', 'success');

    } catch (error) {
        console.error('Error updating payment:', error);
        showNotification('Error updating payment', 'error');
    }
}

// Close edit payment modal (enhanced version is below)

// Initialize edit payment modal event listeners
document.addEventListener('DOMContentLoaded', function () {
    // Edit payment form submission
    const editPaymentForm = document.getElementById('editPaymentForm');
    if (editPaymentForm) {
        editPaymentForm.addEventListener('submit', handleEditPaymentSubmit);
    }

    // Close edit payment modal buttons
    const closeEditPaymentModalBtn = document.getElementById('closeEditPaymentModalBtn');
    const cancelEditPaymentBtn = document.getElementById('cancelEditPaymentBtn');

    if (closeEditPaymentModalBtn) {
        closeEditPaymentModalBtn.addEventListener('click', closeEditPaymentModal);
    }

    if (cancelEditPaymentBtn) {
        cancelEditPaymentBtn.addEventListener('click', closeEditPaymentModal);
    }

    // Close modal when clicking outside
    const editPaymentModal = document.getElementById('editPaymentModal');
    if (editPaymentModal) {
        editPaymentModal.addEventListener('click', function (event) {
            if (event.target === editPaymentModal) {
                closeEditPaymentModal();
            }
        });
    }
});

// Make edit payment function globally available
window.editPayment = editPayment;

// Global modal scroll lock counter to avoid permanently blocking page scrolling
let paymentModalScrollLockCount = 0;

function lockPageScroll() {
    paymentModalScrollLockCount += 1;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
}

function unlockPageScroll() {
    paymentModalScrollLockCount = Math.max(0, paymentModalScrollLockCount - 1);
    if (paymentModalScrollLockCount === 0) {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
    }
}

// Enhanced modal scrolling behavior
function enhanceModalScrolling() {
    const editModal = document.getElementById('editPaymentModal');
    if (!editModal) {
        return;
    }

    editModal.addEventListener('click', function (event) {
        if (event.target === editModal) {
            closeEditPaymentModal();
        }
    });
}

// Enhanced close edit payment modal with scroll restoration
function closeEditPaymentModal() {
    const editModal = document.getElementById('editPaymentModal');
    if (!editModal) {
        return;
    }

    editModal.style.display = 'none';
    unlockPageScroll();

    const form = document.getElementById('editPaymentForm');
    if (form) {
        form.reset();
    }
}

// Enhanced edit payment function with scroll management
async function editPayment(paymentId) {
    if (!document.getElementById('editPaymentModal')) {
        window.location.href = 'payments.html?editPaymentId=' + encodeURIComponent(paymentId);
        return;
    }
    try {
        const response = await fetch(`${PAYMENT_API_URL}/${paymentId}`);
        if (!response.ok) {
            throw new Error('Failed to fetch payment details');
        }

        const payment = await response.json();
        populateEditPaymentForm(payment);

        const editModal = document.getElementById('editPaymentModal');
        if (!editModal) {
            return;
        }

        editModal.style.display = 'flex';
        lockPageScroll();

        setTimeout(() => {
            const firstInput = editModal.querySelector('input:not([readonly]):not([type="hidden"])');
            if (firstInput) {
                firstInput.focus();
            }
        }, 300);

    } catch (error) {
        console.error('Error fetching payment for edit:', error);
        showNotification('Error loading payment details', 'error');
    }
}

// Initialize enhanced modal behavior
document.addEventListener('DOMContentLoaded', function () {
    enhanceModalScrolling();
});


Object.assign(window, {fetchPaymentAndGenerateReceipt, editPayment, deletePayment, toggleReceiptInput});
document.addEventListener('DOMContentLoaded', async () => {
    if (!paymentsTableBody) return;
    fetchPayments();
    const params = new URLSearchParams(window.location.search);
    const studentId = params.get('studentId');
    if (studentId) {
        document.getElementById('addPaymentModal').style.display = 'block';
        await loadStudentsForPayment();
        studentSelect.value = studentId;
        updateSelectedPaymentStudent();
    }
    if (params.get('editPaymentId')) await editPayment(params.get('editPaymentId'));
});
})();
