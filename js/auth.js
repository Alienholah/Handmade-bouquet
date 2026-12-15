/* ============================================================
   Handmade Bouquet — Authentication JavaScript
   Frontend-only. Ready for future Node/Express/Mongo integration.
   ============================================================ */

/* ------------------------------------------------------------------
   Tab Switching (for auth-preview.html)
   ------------------------------------------------------------------ */
function initAuthTabs() {
    const tabs = document.querySelectorAll('.auth-tab');
    const loginPanel = document.getElementById('loginPanel');
    const signupPanel = document.getElementById('signupPanel');
    if (!tabs.length || !loginPanel || !signupPanel) return;

    function switchTab(tabName) {
        tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
        loginPanel.style.display = tabName === 'login' ? 'block' : 'none';
        signupPanel.style.display = tabName === 'signup' ? 'block' : 'none';
    }

    tabs.forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    document.querySelectorAll('.switch-to-signup').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab('signup');
        });
    });

    document.querySelectorAll('.switch-to-login').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab('login');
        });
    });
}

/* ------------------------------------------------------------------
   Helpers
   ------------------------------------------------------------------ */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => root.querySelectorAll(selector);

function showError(field, message) {
    const group = field.closest('.form-group');
    if (!group) return;
    let msgEl = group.querySelector('.field-error');
    if (!msgEl) {
        msgEl = document.createElement('p');
        msgEl.className = 'field-error';
        msgEl.setAttribute('role', 'alert');
        group.appendChild(msgEl);
    }
    msgEl.textContent = message;
    field.classList.add('invalid');
    field.setAttribute('aria-invalid', 'true');
}

function clearError(field) {
    const group = field.closest('.form-group');
    if (!group) return;
    const msgEl = group.querySelector('.field-error');
    if (msgEl) msgEl.textContent = '';
    field.classList.remove('invalid');
    field.removeAttribute('aria-invalid');
}

function clearAllErrors(form) {
    form.querySelectorAll('.field-error').forEach(el => el.textContent = '');
    form.querySelectorAll('.invalid').forEach(el => {
        el.classList.remove('invalid');
        el.removeAttribute('aria-invalid');
    });
}

function showAlert(container, message, type = 'error') {
    if (!container) return;
    container.textContent = message;
    container.className = 'auth-alert ' + type;
    container.style.display = 'block';
    if (type === 'success') {
        setTimeout(() => {
            container.style.display = 'none';
        }, 4000);
    }
}

function hideAlert(container) {
    if (!container) return;
    container.style.display = 'none';
    container.textContent = '';
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone) {
    const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
    return /^\d{7,15}$/.test(cleaned);
}

function validatePasswordStrength(password) {
    if (password.length < 8) {
        return 'Password must be at least 8 characters long.';
    }
    if (!/[a-zA-Z]/.test(password)) {
        return 'Password must contain at least one letter.';
    }
    if (!/\d/.test(password)) {
        return 'Password must contain at least one number.';
    }
    return '';
}

/* ------------------------------------------------------------------
   Password Visibility Toggle
   ------------------------------------------------------------------ */
function addPasswordToggles() {
    $$('input[type="password"]').forEach(input => {
        const group = input.closest('.form-group');
        if (!group || group.querySelector('.password-toggle')) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'password-field-wrapper';
        wrapper.style.position = 'relative';

        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'password-toggle';
        toggle.setAttribute('aria-label', 'Show password');
        toggle.textContent = '👁';
        wrapper.appendChild(toggle);

        toggle.addEventListener('click', () => {
            if (input.type === 'password') {
                input.type = 'text';
                toggle.textContent = '🙈';
                toggle.setAttribute('aria-label', 'Hide password');
            } else {
                input.type = 'password';
                toggle.textContent = '👁';
                toggle.setAttribute('aria-label', 'Show password');
            }
        });
    });
}

/* ------------------------------------------------------------------
   Forgot Password Section
   ------------------------------------------------------------------ */
function initForgotPassword() {
    const forgotLink = $('.forgot-link');
    if (!forgotLink) return;

    // Create forgot password section dynamically
    const formWrapper = $('.auth-form-wrapper');
    if (!formWrapper) return;

    const forgotSection = document.createElement('div');
    forgotSection.id = 'forgotPasswordSection';
    forgotSection.className = 'forgot-section';
    forgotSection.style.display = 'none';
    forgotSection.innerHTML = `
        <div class="forgot-header">
            <h2 class="auth-heading">Reset Password</h2>
            <p class="auth-subtitle">Enter your email to receive a reset link.</p>
        </div>
        <form id="forgotForm" class="auth-form" novalidate>
            <div class="form-group">
                <label for="forgot-email">Email</label>
                <input type="email" id="forgot-email" name="email" placeholder="you@email.com" required autocomplete="email">
            </div>
            <button type="submit" class="btn btn-primary btn-full">Send Reset Link</button>
            <button type="button" id="backToLogin" class="btn btn-ghost btn-full">Back to Login</button>
        </form>
        <div id="forgotAlert" class="auth-alert" style="display:none;"></div>
    `;

    const originalForm = $('#loginForm');
    if (originalForm) {
        originalForm.parentNode.insertBefore(forgotSection, originalForm.nextSibling);
    }

    forgotLink.addEventListener('click', (e) => {
        e.preventDefault();
        if (originalForm) originalForm.style.display = 'none';
        forgotSection.style.display = 'block';
        const forgotEmail = $('#forgot-email');
        if (forgotEmail) forgotEmail.focus();
    });

    const backBtn = $('#backToLogin');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            forgotSection.style.display = 'none';
            if (originalForm) originalForm.style.display = 'flex';
        });
    }

    const forgotForm = $('#forgotForm');
    if (forgotForm) {
        forgotForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAllErrors(forgotForm);
            const emailField = $('#forgot-email');
            const email = emailField.value.trim();
            const alertBox = $('#forgotAlert');

            if (!email) {
                showError(emailField, 'Email is required.');
                return;
            }
            if (!isValidEmail(email)) {
                showError(emailField, 'Please enter a valid email address.');
                return;
            }

            fetch('/api/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            }).then(async (res) => {
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    showAlert(alertBox, data.message || 'Could not process your request. Please try again.', 'error');
                    return;
                }
                showAlert(alertBox, data.message || 'If an account exists for this email, we will help you reset your password.', 'success');
            }).catch(() => {
                showAlert(alertBox, 'Cannot connect to the server. Please make sure the backend is running, then try again.', 'error');
            });
        });
    }
}

/* ------------------------------------------------------------------
   Login Form
   ------------------------------------------------------------------ */
function initLoginForm() {
    const form = $('#loginForm');
    if (!form) return;

    const alertBox = document.createElement('div');
    alertBox.id = 'loginAlert';
    alertBox.className = 'auth-alert';
    alertBox.style.display = 'none';
    form.parentNode.insertBefore(alertBox, form);

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        clearAllErrors(form);
        hideAlert(alertBox);

        const emailField = $('#login-email');
        const passwordField = $('#login-password');
        const email = emailField.value.trim();
        const password = passwordField.value;

        let hasError = false;

        if (!email) {
            showError(emailField, 'Email is required.');
            hasError = true;
        } else if (!isValidEmail(email)) {
            showError(emailField, 'Please enter a valid email address.');
            hasError = true;
        }

        if (!password) {
            showError(passwordField, 'Password is required.');
            hasError = true;
        }

        if (hasError) return;

        fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        }).then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showAlert(alertBox, data.message || 'Login failed. Please try again.', 'error');
                return;
            }
            showAlert(alertBox, 'Welcome back, ' + (data.user.name || '') + '! Redirecting...', 'success');
            setTimeout(() => {
                window.location.href = data.user.role === 'admin' ? 'admin.html' : 'index.html';
            }, 800);
        }).catch(() => {
            showAlert(alertBox, 'Cannot connect to the server. Please make sure the backend is running (http://localhost:5000), then try again.', 'error');
        });
    });

    // Clear errors on input
    form.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', () => clearError(input));
    });
}

/* ------------------------------------------------------------------
   Sign Up Form
   ------------------------------------------------------------------ */
function initSignupForm() {
    const form = $('#signupForm');
    if (!form) return;

    const alertBox = document.createElement('div');
    alertBox.id = 'signupAlert';
    alertBox.className = 'auth-alert';
    alertBox.style.display = 'none';
    form.parentNode.insertBefore(alertBox, form);

    const termsField = $('#terms');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        clearAllErrors(form);
        hideAlert(alertBox);

        const nameField = $('#signup-name');
        const emailField = $('#signup-email');
        const phoneField = $('#signup-phone');
        const passwordField = $('#signup-password');
        const confirmField = $('#signup-confirm-password');

        const name = nameField.value.trim();
        const email = emailField.value.trim();
        const phone = phoneField.value.trim();
        const password = passwordField.value;
        const confirmPassword = confirmField.value;

        let hasError = false;

        // Full Name
        if (!name) {
            showError(nameField, 'Full name is required.');
            hasError = true;
        } else if (name.length < 2) {
            showError(nameField, 'Name must be at least 2 characters.');
            hasError = true;
        }

        // Email
        if (!email) {
            showError(emailField, 'Email is required.');
            hasError = true;
        } else if (!isValidEmail(email)) {
            showError(emailField, 'Please enter a valid email address.');
            hasError = true;
        }

        // Phone
        if (!phone) {
            showError(phoneField, 'Phone number is required.');
            hasError = true;
        } else if (!isValidPhone(phone)) {
            showError(phoneField, 'Please enter a valid phone number (7-15 digits).');
            hasError = true;
        }

        // Password
        if (!password) {
            showError(passwordField, 'Password is required.');
            hasError = true;
        } else {
            const strengthError = validatePasswordStrength(password);
            if (strengthError) {
                showError(passwordField, strengthError);
                hasError = true;
            }
        }

        // Confirm Password
        if (!confirmPassword) {
            showError(confirmField, 'Please confirm your password.');
            hasError = true;
        } else if (password && confirmPassword !== password) {
            showError(confirmField, 'Passwords do not match.');
            hasError = true;
        }

        // Terms
        if (!termsField.checked) {
            showError(termsField, 'You must agree to the Terms and Conditions.');
            hasError = true;
        }

        if (hasError) return;

        fetch('/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, phone, password })
        }).then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showAlert(alertBox, data.message || 'Sign up failed. Please try again.', 'error');
                return;
            }
            showAlert(alertBox, 'Account created. Welcome, ' + (data.user.name || '') + '! Redirecting...', 'success');
            setTimeout(() => { window.location.href = 'index.html'; }, 800);
        }).catch(() => {
            showAlert(alertBox, 'Cannot connect to the server. Please make sure the backend is running (http://localhost:5000), then try again.', 'error');
        });
    });

    // Clear errors on input
    form.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', () => clearError(input));
    });
    if (termsField) {
        termsField.addEventListener('change', () => clearError(termsField));
    }
}

/* ------------------------------------------------------------------
   Initialize
   ------------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', () => {
    initAuthTabs();
    addPasswordToggles();
    initForgotPassword();
    initLoginForm();
    initSignupForm();
});