// js/auth.js - Sistema de autenticación y perfiles
class AuthSystem {
    constructor() {
        this.currentUser = null;
        this.users = this.loadUsers();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkExistingSession();
    }

    loadUsers() {
        // Base de datos de usuarios (en producción esto vendría de un servidor)
        const defaultUsers = [
            {
                id: 1,
                username: 'admin',
                password: 'admin123',
                name: 'Administrador Principal',
                role: 'administrador',
                permissions: ['ventas', 'inventario', 'reportes', 'usuarios']
            },
            {
                id: 2,
                username: 'vendedor',
                password: 'vendedor123',
                name: 'Vendedor General',
                role: 'vendedor',
                permissions: ['ventas']
            },
            {
                id: 3,
                username: 'maria',
                password: 'maria123',
                name: 'María González',
                role: 'vendedor',
                permissions: ['ventas']
            }
        ];

        // Cargar desde localStorage o usar defaults
        const savedUsers = localStorage.getItem('posUsers');
        return savedUsers ? JSON.parse(savedUsers) : defaultUsers;
    }

    setupEventListeners() {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleLogin();
            });

            // Selector de tipo de usuario
            document.querySelectorAll('.user-type-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.user-type-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                });
            });
        }
    }

    handleLogin() {
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const userType = document.querySelector('.user-type-btn.active').dataset.type;

        const user = this.authenticate(username, password, userType);
        
        if (user) {
            this.login(user);
        } else {
            alert('❌ Credenciales incorrectas o tipo de usuario no coincide');
        }
    }

    authenticate(username, password, role) {
        return this.users.find(user => 
            user.username === username && 
            user.password === password && 
            user.role === role
        );
    }

    login(user) {
        this.currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        localStorage.setItem('isLoggedIn', 'true');
        
        // Redirigir al sistema POS principal
        window.location.href = 'index.html';
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('currentUser');
        localStorage.removeItem('isLoggedIn');
        window.location.href = 'login.html';
    }

    checkExistingSession() {
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        const userData = localStorage.getItem('currentUser');
        
        if (isLoggedIn && userData && window.location.pathname.endsWith('login.html')) {
            window.location.href = 'index.html';
        }
        
        if (!isLoggedIn && !window.location.pathname.endsWith('login.html')) {
            window.location.href = 'login.html';
        }

        if (userData) {
            this.currentUser = JSON.parse(userData);
        }
    }

    hasPermission(permission) {
        return this.currentUser?.permissions?.includes(permission);
    }

    isAdmin() {
        return this.currentUser?.role === 'administrador';
    }

    isVendedor() {
        return this.currentUser?.role === 'vendedor';
    }
}

// Inicializar sistema de autenticación
const authSystem = new AuthSystem();