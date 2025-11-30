class AuthManager {
    static getToken() {
        return sessionStorage.getItem('token');
    }

    static getUsername() {
        return sessionStorage.getItem('username');
    }

    static getRole() {
        return sessionStorage.getItem('role');
    }

    static isAuthenticated() {
        return !!this.getToken();
    }

    static setSession(token, username, role) {
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('username', username);
        sessionStorage.setItem('role', role);
    }

    static clearSession() {
        sessionStorage.clear();
    }

    static logout() {
        this.clearSession();
        window.location.replace('index.html');
    }

    static checkAuth(requiredRole = null) {
        if (!this.isAuthenticated()) {
            this.clearSession();
            window.location.replace('index.html');
            return false;
        }

        if (requiredRole && this.getRole() !== requiredRole) {
            this.clearSession();
            window.location.replace('index.html');
            return false;
        }

        return true;
    }

    static preventBackButton() {
        history.pushState(null, null, location.href);
        window.onpopstate = function() {
            history.go(1);
        };
    }

    static disableCache() {
        window.onpageshow = function(event) {
            if (event.persisted) {
                window.location.reload();
            }
        };
    }
}

class LoginModal {
    constructor() {
        this.modal = null;
    }

    show() {
        const modal = document.getElementById('loginModal');
        if (!modal) return;

        this.modal = modal;
        
        // Clear error message and fields
        const errorMsg = document.getElementById('loginError');
        if (errorMsg) errorMsg.textContent = '';
        document.getElementById('loginUsername').value = '';
        document.getElementById('loginPassword').value = '';
        
        modal.classList.add('active');
        document.addEventListener('keydown', this.handleEscape);
        
        // Autofocus username field
        setTimeout(() => document.getElementById('loginUsername').focus(), 100);
    }

    handleEscape = (e) => {
        if (e.key === 'Escape') this.close();
    }

    close() {
        if (this.modal) {
            this.modal.classList.remove('active');
            document.getElementById('loginUsername').value = '';
            document.getElementById('loginPassword').value = '';
            const errorMsg = document.getElementById('loginError');
            if (errorMsg) errorMsg.textContent = '';
            document.removeEventListener('keydown', this.handleEscape);
        }
    }

    async login() {
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;
        const errorMsg = document.getElementById('loginError');
        
        if (!username || !password) {
            errorMsg.textContent = 'Please enter username and password';
            document.getElementById('loginUsername').focus();
            return;
        }
        
        try {
            const response = await fetch(`${CONFIG.API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            
            const data = await response.json();
            
            if (data.success) {
                AuthManager.setSession(data.token, data.username, data.role);
                
                if (data.role === 'admin') {
                    window.location.replace('admin.html');
                } else {
                    window.location.replace('user.html');
                }
            } else {
                errorMsg.textContent = data.error || 'Invalid credentials';
                document.getElementById('loginUsername').value = '';
                document.getElementById('loginPassword').value = '';
                document.getElementById('loginUsername').focus();
            }
        } catch (error) {
            errorMsg.textContent = 'Login failed. Please try again.';
            console.error('Login error:', error);
        }
    }
}

// Sign Up Modal Management
class SignupModal {
    constructor() {
        this.modal = null;
    }

    show() {
        const modal = document.getElementById('signupModal');
        if (!modal) return;

        this.modal = modal;
        
        // Clear error message and fields
        const errorMsg = document.getElementById('signupError');
        if (errorMsg) errorMsg.textContent = '';
        document.getElementById('signupUsername').value = '';
        document.getElementById('signupPassword').value = '';
        document.getElementById('signupFullName').value = '';
        document.getElementById('signupEmail').value = '';
        document.getElementById('signupPhone').value = '';
        
        modal.classList.add('active');
        document.addEventListener('keydown', this.handleEscape);
        
        // Autofocus username field
        setTimeout(() => document.getElementById('signupUsername').focus(), 100);
    }

    handleEscape = (e) => {
        if (e.key === 'Escape') this.close();
    }

    close() {
        if (this.modal) {
            this.modal.classList.remove('active');
            document.getElementById('signupUsername').value = '';
            document.getElementById('signupPassword').value = '';
            document.getElementById('signupFullName').value = '';
            document.getElementById('signupEmail').value = '';
            document.getElementById('signupPhone').value = '';
            const errorMsg = document.getElementById('signupError');
            if (errorMsg) errorMsg.textContent = '';
            document.removeEventListener('keydown', this.handleEscape);
        }
    }

    async signup() {
        const username = document.getElementById('signupUsername').value.trim();
        const password = document.getElementById('signupPassword').value;
        const fullName = document.getElementById('signupFullName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const phone = document.getElementById('signupPhone').value.trim();
        const errorMsg = document.getElementById('signupError');
        
        // Validation
        if (!username || !password || !fullName || !email || !phone) {
            errorMsg.textContent = 'All fields are required';
            return;
        }
        
        if (!/^\d{10}$/.test(phone)) {
            errorMsg.textContent = 'Phone must be 10 digits';
            return;
        }
        
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errorMsg.textContent = 'Invalid email format';
            return;
        }
        
        try {
            const response = await fetch(`${CONFIG.API_BASE}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, full_name: fullName, email, phone })
            });
            
            const data = await response.json();
            
            if (data.success) {
                AuthManager.setSession(data.token, data.username, data.role);
                window.location.replace('user.html');
            } else {
                errorMsg.textContent = data.error || 'Registration failed';
            }
        } catch (error) {
            errorMsg.textContent = 'Registration failed. Please try again.';
            console.error('Signup error:', error);
        }
    }
}

// Global modal instances
const loginModal = new LoginModal();
const signupModal = new SignupModal();

// Global functions for inline onclick handlers
function showLoginModal() {
    loginModal.show();
}

function closeLoginModal() {
    loginModal.close();
}

function showSignupModal() {
    signupModal.show();
}

function closeSignupModal() {
    signupModal.close();
}

function switchToSignup() {
    closeLoginModal();
    showSignupModal();
}

function switchToLogin() {
    closeSignupModal();
    showLoginModal();
}

function login() {
    loginModal.login();
}

function signup() {
    signupModal.signup();
}

// Setup event listeners when DOM is ready
if (document.getElementById('loginPassword')) {
    document.getElementById('loginPassword').addEventListener('keypress', e => {
        if (e.key === 'Enter') login();
    });
}

if (document.getElementById('signupPhone')) {
    document.getElementById('signupPhone').addEventListener('keypress', e => {
        if (e.key === 'Enter') signup();
    });
}