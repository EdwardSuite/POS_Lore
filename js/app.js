// app.js - Sistema POS Completo con Gestión Avanzada

class POSSystem {
    constructor() {
        this.products = [];
        this.cart = [];
        this.total = 0;
        this.currentUser = null;
        this.salesHistory = [];
        this.operationalExpenses = [];
        this.purchases = [];
        this.init();
    }

    async init() {
        await this.checkAuthentication();
        this.loadInitialData();
        this.setupEventListeners();
        this.setupTabsAndPermissions();
        this.renderProducts();
        this.updateCartDisplay();
        
        console.log('✅ Sistema POS inicializado correctamente');
        console.log('Usuario:', this.currentUser);
    }

    async checkAuthentication() {
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        const userData = localStorage.getItem('currentUser');
        
        if (!isLoggedIn || !userData) {
            window.location.href = 'login.html';
            return;
        }

        this.currentUser = JSON.parse(userData);
        this.updateUserInterface();
    }

    updateUserInterface() {
        const userWelcome = document.getElementById('userWelcome');
        const userRole = document.getElementById('userRole');
        
        if (userWelcome && userRole) {
            userWelcome.textContent = `Bienvenido, ${this.currentUser.name}`;
            userRole.textContent = this.currentUser.role.toUpperCase();
        }
    }

    loadInitialData() {
        // Cargar datos desde localStorage
        const savedProducts = localStorage.getItem('posProducts');
        this.products = savedProducts ? JSON.parse(savedProducts) : this.getDefaultProducts();

        const savedSales = localStorage.getItem('posSalesHistory');
        this.salesHistory = savedSales ? JSON.parse(savedSales) : [];

        const savedExpenses = localStorage.getItem('posOperationalExpenses');
        this.operationalExpenses = savedExpenses ? JSON.parse(savedExpenses) : [];

        const savedPurchases = localStorage.getItem('posPurchases');
        this.purchases = savedPurchases ? JSON.parse(savedPurchases) : [];

        const savedCart = localStorage.getItem('posCart');
        if (savedCart) {
            this.cart = JSON.parse(savedCart);
            this.calculateTotal();
        }
    }

    getDefaultProducts() {
        return [
            {
                id: 1,
                name: "Laptop Gaming",
                cost: 750.00,
                price: 999.99,
                stock: 10,
                category: "Tecnología",
                minStock: 2,
                supplier: "Proveedor A",
                sku: "TECH-LAP-001"
            },
            {
                id: 2,
                name: "Mouse Inalámbrico",
                cost: 15.00,
                price: 29.99,
                stock: 25,
                category: "Accesorios",
                minStock: 5,
                supplier: "Proveedor B",
                sku: "ACC-MOU-001"
            }
        ];
    }

    setupEventListeners() {
        // Botones del POS
        document.getElementById('checkoutBtn').addEventListener('click', () => {
            this.processSale();
        });

        document.getElementById('clearCart').addEventListener('click', () => {
            this.clearCart();
        });

        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.logout();
        });

        // Botones de gestión (solo para administradores)
        if (this.hasPermission('inventario')) {
            const addProductBtn = document.getElementById('addProductBtn');
            if (addProductBtn) {
                addProductBtn.addEventListener('click', () => {
                    this.showAddProductForm();
                });
            }

            const addExpenseBtn = document.getElementById('addExpenseBtn');
            if (addExpenseBtn) {
                addExpenseBtn.addEventListener('click', () => {
                    this.showAddExpenseForm();
                });
            }

            const addPurchaseBtn = document.getElementById('addPurchaseBtn');
            if (addPurchaseBtn) {
                addPurchaseBtn.addEventListener('click', () => {
                    this.showAddPurchaseForm();
                });
            }

            const exportExcelBtn = document.getElementById('exportExcelBtn');
            if (exportExcelBtn) {
                exportExcelBtn.addEventListener('click', () => {
                    this.exportToExcel();
                });
            }
        }

        // Navegación por pestañas
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = e.target.dataset.tab;
                this.switchTab(tab);
            });
        });

        // Filtros de fechas para reportes
        const dateFilter = document.getElementById('dateFilter');
        if (dateFilter) {
            dateFilter.addEventListener('change', () => {
                this.loadReports();
            });
        }
    }

    setupTabsAndPermissions() {
        // El administrador tiene acceso a todo, incluyendo ventas
        // No es necesario ocultar pestañas para el admin
        const inventoryTab = document.getElementById('inventoryTab');
        const reportsTab = document.getElementById('reportsTab');
        const operationsTab = document.getElementById('operationsTab');

        if (inventoryTab && !this.hasPermission('inventario')) {
            inventoryTab.style.display = 'none';
        }

        if (reportsTab && !this.hasPermission('reportes')) {
            reportsTab.style.display = 'none';
        }

        if (operationsTab && !this.hasPermission('operaciones')) {
            operationsTab.style.display = 'none';
        }
    }

    hasPermission(permission) {
        return this.currentUser?.permissions?.includes(permission) || false;
    }

    isAdmin() {
        return this.currentUser?.role === 'administrador';
    }

    switchTab(tabName) {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.toggle('active', pane.id === `${tabName}TabContent`);
        });

        if (tabName === 'inventory') {
            this.renderInventory();
        } else if (tabName === 'reports') {
            this.loadReports();
        } else if (tabName === 'operations') {
            this.loadOperations();
        }
    }

    // ========== MÓDULO DE VENTAS (POS) ==========
    renderProducts() {
        const productsGrid = document.getElementById('productsGrid');
        if (!productsGrid) return;

        productsGrid.innerHTML = this.products.map(product => `
            <div class="product-card" onclick="posSystem.addToCart(${product.id})">
                <h3>${product.name}</h3>
                <p class="price">$${product.price.toFixed(2)}</p>
                <p class="category">${product.category}</p>
                <small>Stock: ${product.stock} | SKU: ${product.sku}</small>
                ${product.stock <= product.minStock ? '<div class="low-stock-badge">⚠️ Bajo Stock</div>' : ''}
            </div>
        `).join('');
    }

    addToCart(productId) {
        const product = this.products.find(p => p.id === productId);
        
        if (!product) {
            this.showError('Producto no encontrado');
            return;
        }

        if (product.stock <= 0) {
            this.showError('❌ Producto agotado');
            return;
        }

        const cartItem = this.cart.find(item => item.id === productId);
        
        if (cartItem) {
            cartItem.quantity++;
        } else {
            this.cart.push({
                ...product,
                quantity: 1
            });
        }
        
        product.stock--;
        this.updateCartDisplay();
        this.saveToLocalStorage();
        this.showSuccess(`✅ ${product.name} agregado al carrito`);
    }

    removeFromCart(productId) {
        const itemIndex = this.cart.findIndex(item => item.id === productId);
        if (itemIndex === -1) return;

        const item = this.cart[itemIndex];
        const product = this.products.find(p => p.id === productId);
        
        if (product) {
            product.stock += item.quantity;
        }
        
        this.cart.splice(itemIndex, 1);
        this.updateCartDisplay();
        this.saveToLocalStorage();
        this.renderProducts();
    }

    updateCartDisplay() {
        const cartItems = document.getElementById('cartItems');
        const totalAmount = document.getElementById('totalAmount');
        
        if (!cartItems || !totalAmount) return;

        this.calculateTotal();
        
        if (this.cart.length === 0) {
            cartItems.innerHTML = '<p style="text-align: center; color: #666; padding: 2rem;">El carrito está vacío</p>';
        } else {
            cartItems.innerHTML = this.cart.map(item => `
                <div class="cart-item">
                    <div>
                        <strong>${item.name}</strong>
                        <br>
                        <small>$${item.price.toFixed(2)} c/u | Utilidad: $${(item.price - item.cost).toFixed(2)}</small>
                    </div>
                    <div style="text-align: right;">
                        <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                            <button onclick="posSystem.decreaseQuantity(${item.id})" class="btn-small" style="padding: 0.3rem 0.6rem;">-</button>
                            <span style="min-width: 30px; text-align: center;">${item.quantity}</span>
                            <button onclick="posSystem.increaseQuantity(${item.id})" class="btn-small" style="padding: 0.3rem 0.6rem;">+</button>
                        </div>
                        <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
                        <br>
                        <button onclick="posSystem.removeFromCart(${item.id})" class="btn-small btn-danger" style="margin-top: 0.3rem; padding: 0.2rem 0.5rem; font-size: 0.7rem;">
                            Eliminar
                        </button>
                    </div>
                </div>
            `).join('');
        }
        
        totalAmount.textContent = this.total.toFixed(2);
    }

    increaseQuantity(productId) {
        const cartItem = this.cart.find(item => item.id === productId);
        const product = this.products.find(p => p.id === productId);
        
        if (cartItem && product && product.stock > 0) {
            cartItem.quantity++;
            product.stock--;
            this.updateCartDisplay();
            this.saveToLocalStorage();
            this.renderProducts();
        } else {
            this.showError('No hay suficiente stock disponible');
        }
    }

    decreaseQuantity(productId) {
        const cartItemIndex = this.cart.findIndex(item => item.id === productId);
        const product = this.products.find(p => p.id === productId);
        
        if (cartItemIndex !== -1 && product) {
            const cartItem = this.cart[cartItemIndex];
            
            if (cartItem.quantity > 1) {
                cartItem.quantity--;
                product.stock++;
            } else {
                this.cart.splice(cartItemIndex, 1);
                product.stock++;
            }
            
            this.updateCartDisplay();
            this.saveToLocalStorage();
            this.renderProducts();
        }
    }

    calculateTotal() {
        this.total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }

    calculateProfit() {
        return this.cart.reduce((sum, item) => sum + ((item.price - item.cost) * item.quantity), 0);
    }

    generateSaleId() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const timestamp = now.getTime().toString().slice(-6);
        
        return `VTA-${year}${month}${day}-${timestamp}`;
    }

    async processSale() {
        if (this.cart.length === 0) {
            this.showError('⚠️ El carrito está vacío');
            return;
        }

        const profit = this.calculateProfit();
        const confirmSale = confirm(
            `¿Procesar venta por $${this.total.toFixed(2)}?\n\n` +
            `Total de productos: ${this.cart.reduce((sum, item) => sum + item.quantity, 0)}\n` +
            `Utilidad estimada: $${profit.toFixed(2)}\n\n` +
            `¿Continuar?`
        );
        
        if (!confirmSale) return;

        try {
            this.setLoadingState(true);

            // Generar ID único de venta
            const saleId = this.generateSaleId();
            
            const saleData = {
                id: saleId,
                date: new Date().toISOString(),
                items: this.cart.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    cost: item.cost,
                    quantity: item.quantity
                })),
                total: this.total,
                profit: profit,
                seller: this.currentUser.name,
                sellerId: this.currentUser.id,
                month: new Date().toISOString().substring(0, 7) // YYYY-MM
            };

            this.salesHistory.unshift(saleData);
            this.saveToLocalStorage();

            // Generar PDF de la factura
            await this.generateInvoicePDF(saleData);

            // Integración con IA (opcional)
            if (typeof DeepSeekAPI !== 'undefined') {
                try {
                    const analysis = await DeepSeekAPI.analyzeSale(this.cart, this.total);
                    if (analysis.recommendations) {
                        this.showAIRecommendations(analysis.recommendations);
                    }
                } catch (error) {
                    console.warn('No se pudo conectar con DeepSeek AI:', error);
                }
            }

            this.clearCart();
            this.showSuccess('✅ Venta procesada exitosamente!');

            if (document.getElementById('reportsTabContent').classList.contains('active')) {
                this.loadReports();
            }

        } catch (error) {
            console.error('Error procesando venta:', error);
            this.showError('❌ Error al procesar la venta');
        } finally {
            this.setLoadingState(false);
        }
    }

    async generateInvoicePDF(saleData) {
        // Usar jsPDF para generar el PDF
        if (typeof jsPDF === 'undefined') {
            console.warn('jsPDF no está disponible');
            return;
        }

        try {
            const doc = new jsPDF();
            
            // Encabezado
            doc.setFontSize(20);
            doc.setTextColor(40, 40, 40);
            doc.text('FACTURA DE VENTA', 105, 20, { align: 'center' });
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text(`Número: ${saleData.id}`, 20, 35);
            doc.text(`Fecha: ${new Date(saleData.date).toLocaleDateString()}`, 20, 42);
            doc.text(`Vendedor: ${saleData.seller}`, 20, 49);
            
            // Línea separadora
            doc.setDrawColor(200, 200, 200);
            doc.line(20, 55, 190, 55);
            
            // Detalles de productos
            let yPosition = 65;
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('DESCRIPCIÓN', 20, yPosition);
            doc.text('CANT.', 120, yPosition);
            doc.text('PRECIO', 140, yPosition);
            doc.text('TOTAL', 170, yPosition);
            
            yPosition += 10;
            doc.setFontSize(10);
            doc.setTextColor(80, 80, 80);
            
            saleData.items.forEach(item => {
                doc.text(item.name, 20, yPosition);
                doc.text(item.quantity.toString(), 120, yPosition);
                doc.text(`$${item.price.toFixed(2)}`, 140, yPosition);
                doc.text(`$${(item.price * item.quantity).toFixed(2)}`, 170, yPosition);
                yPosition += 8;
            });
            
            // Totales
            yPosition += 10;
            doc.setDrawColor(200, 200, 200);
            doc.line(20, yPosition, 190, yPosition);
            yPosition += 15;
            
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('SUBTOTAL:', 140, yPosition);
            doc.text(`$${saleData.total.toFixed(2)}`, 170, yPosition);
            
            yPosition += 8;
            doc.text('UTILIDAD:', 140, yPosition);
            doc.text(`$${saleData.profit.toFixed(2)}`, 170, yPosition);
            
            // Pie de página
            yPosition = 270;
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text('Gracias por su compra - Sistema POS Inteligente', 105, yPosition, { align: 'center' });
            
            // Guardar PDF
            doc.save(`factura-${saleData.id}.pdf`);
            
        } catch (error) {
            console.error('Error generando PDF:', error);
            this.showError('❌ Error al generar factura PDF');
        }
    }

    clearCart() {
        this.cart.forEach(item => {
            const product = this.products.find(p => p.id === item.id);
            if (product) {
                product.stock += item.quantity;
            }
        });
        
        this.cart = [];
        this.updateCartDisplay();
        this.renderProducts();
        this.saveToLocalStorage();
    }

    // ========== GESTIÓN DE INVENTARIO ==========
    renderInventory() {
        const inventoryGrid = document.getElementById('inventoryGrid');
        if (!inventoryGrid) return;

        inventoryGrid.innerHTML = this.products.map(product => `
            <div class="inventory-item">
                <div class="product-info">
                    <h4>${product.name}</h4>
                    <p>Categoría: ${product.category} | SKU: ${product.sku}</p>
                    <p>Proveedor: ${product.supplier}</p>
                </div>
                <div class="product-financial">
                    <div class="cost-price">
                        <span>Costo: $${product.cost.toFixed(2)}</span>
                        <span>Precio: $${product.price.toFixed(2)}</span>
                    </div>
                    <div class="profit-info">
                        <span>Utilidad: $${(product.price - product.cost).toFixed(2)}</span>
                        <span>Margen: ${(((product.price - product.cost) / product.cost) * 100).toFixed(1)}%</span>
                    </div>
                </div>
                <div class="stock-info ${product.stock <= product.minStock ? 'low-stock' : ''}">
                    <span>Stock: ${product.stock}</span>
                    <span>Mínimo: ${product.minStock}</span>
                </div>
                <div class="inventory-actions">
                    <button class="btn-small" onclick="posSystem.showEditProductForm(${product.id})">✏️ Editar</button>
                    <button class="btn-small btn-danger" onclick="posSystem.deleteProduct(${product.id})">🗑️ Eliminar</button>
                </div>
            </div>
        `).join('');
    }

    showAddProductForm() {
        const formHTML = `
            <div class="modal-overlay">
                <div class="modal">
                    <h3>➕ Agregar Producto</h3>
                    <form id="addProductForm">
                        <div class="form-row">
                            <input type="text" name="name" placeholder="Nombre del producto" required>
                            <input type="text" name="category" placeholder="Categoría" required>
                        </div>
                        <div class="form-row">
                            <input type="text" name="sku" placeholder="SKU" required>
                            <input type="text" name="supplier" placeholder="Proveedor" required>
                        </div>
                        <div class="form-row">
                            <input type="number" name="cost" placeholder="Costo" step="0.01" min="0" required>
                            <input type="number" name="price" placeholder="Precio de venta" step="0.01" min="0" required>
                        </div>
                        <div class="form-row">
                            <input type="number" name="stock" placeholder="Stock inicial" min="0" required>
                            <input type="number" name="minStock" placeholder="Stock mínimo" min="0" required>
                        </div>
                        <div class="form-actions">
                            <button type="button" onclick="posSystem.closeModal()">Cancelar</button>
                            <button type="submit">Guardar Producto</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', formHTML);
        
        document.getElementById('addProductForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddProduct(new FormData(e.target));
        });
    }

    handleAddProduct(formData) {
        const productData = {
            name: formData.get('name'),
            category: formData.get('category'),
            sku: formData.get('sku'),
            supplier: formData.get('supplier'),
            cost: parseFloat(formData.get('cost')),
            price: parseFloat(formData.get('price')),
            stock: parseInt(formData.get('stock')),
            minStock: parseInt(formData.get('minStock'))
        };

        if (productData.cost >= productData.price) {
            this.showError('El precio debe ser mayor al costo');
            return;
        }

        const newProduct = {
            id: Date.now(),
            ...productData
        };

        this.products.push(newProduct);
        this.saveToLocalStorage();
        this.renderInventory();
        this.renderProducts();
        this.closeModal();
        this.showSuccess('✅ Producto agregado exitosamente');
    }

    // ========== GESTIÓN DE OPERACIONES ==========
    showAddExpenseForm() {
        const formHTML = `
            <div class="modal-overlay">
                <div class="modal">
                    <h3>💰 Registrar Gasto Operacional</h3>
                    <form id="addExpenseForm">
                        <div class="form-row">
                            <input type="text" name="description" placeholder="Descripción del gasto" required>
                            <select name="category" required>
                                <option value="">Seleccionar categoría</option>
                                <option value="alquiler">Alquiler</option>
                                <option value="servicios">Servicios</option>
                                <option value="nomina">Nómina</option>
                                <option value="marketing">Marketing</option>
                                <option value="mantenimiento">Mantenimiento</option>
                                <option value="otros">Otros</option>
                            </select>
                        </div>
                        <div class="form-row">
                            <input type="number" name="amount" placeholder="Monto" step="0.01" min="0" required>
                            <input type="date" name="date" value="${new Date().toISOString().split('T')[0]}" required>
                        </div>
                        <div class="form-row">
                            <input type="text" name="supplier" placeholder="Proveedor">
                            <input type="text" name="reference" placeholder="Número de referencia">
                        </div>
                        <textarea name="notes" placeholder="Notas adicionales" rows="3" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 6px; margin-bottom: 1rem;"></textarea>
                        <div class="form-actions">
                            <button type="button" onclick="posSystem.closeModal()">Cancelar</button>
                            <button type="submit">Registrar Gasto</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', formHTML);
        
        document.getElementById('addExpenseForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddExpense(new FormData(e.target));
        });
    }

    handleAddExpense(formData) {
        const expenseData = {
            id: `GTO-${Date.now()}`,
            description: formData.get('description'),
            category: formData.get('category'),
            amount: parseFloat(formData.get('amount')),
            date: formData.get('date'),
            supplier: formData.get('supplier'),
            reference: formData.get('reference'),
            notes: formData.get('notes'),
            month: formData.get('date').substring(0, 7), // YYYY-MM
            registeredBy: this.currentUser.name,
            registeredAt: new Date().toISOString()
        };

        this.operationalExpenses.unshift(expenseData);
        this.saveToLocalStorage();
        this.loadOperations();
        this.closeModal();
        this.showSuccess('✅ Gasto operacional registrado exitosamente');
    }

    showAddPurchaseForm() {
        const formHTML = `
            <div class="modal-overlay">
                <div class="modal">
                    <h3>🛒 Registrar Compra de Inventario</h3>
                    <form id="addPurchaseForm">
                        <div class="form-row">
                            <select name="productId" id="purchaseProductSelect" required>
                                <option value="">Seleccionar producto</option>
                                ${this.products.map(p => `<option value="${p.id}">${p.name} (${p.sku})</option>`).join('')}
                            </select>
                            <input type="number" name="quantity" placeholder="Cantidad" min="1" required>
                        </div>
                        <div class="form-row">
                            <input type="number" name="unitCost" placeholder="Costo unitario" step="0.01" min="0" required>
                            <input type="number" name="totalCost" placeholder="Costo total" step="0.01" min="0" readonly>
                        </div>
                        <div class="form-row">
                            <input type="text" name="supplier" placeholder="Proveedor" required>
                            <input type="date" name="date" value="${new Date().toISOString().split('T')[0]}" required>
                        </div>
                        <div class="form-row">
                            <input type="text" name="invoiceNumber" placeholder="Número de factura">
                            <input type="text" name="reference" placeholder="Referencia">
                        </div>
                        <textarea name="notes" placeholder="Notas adicionales" rows="3" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 6px; margin-bottom: 1rem;"></textarea>
                        <div class="form-actions">
                            <button type="button" onclick="posSystem.closeModal()">Cancelar</button>
                            <button type="submit">Registrar Compra</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', formHTML);

        // Calcular costo total automáticamente
        const quantityInput = document.querySelector('input[name="quantity"]');
        const unitCostInput = document.querySelector('input[name="unitCost"]');
        const totalCostInput = document.querySelector('input[name="totalCost"]');

        const calculateTotal = () => {
            const quantity = parseInt(quantityInput.value) || 0;
            const unitCost = parseFloat(unitCostInput.value) || 0;
            totalCostInput.value = (quantity * unitCost).toFixed(2);
        };

        quantityInput.addEventListener('input', calculateTotal);
        unitCostInput.addEventListener('input', calculateTotal);
        
        document.getElementById('addPurchaseForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddPurchase(new FormData(e.target));
        });
    }

    handleAddPurchase(formData) {
        const productId = parseInt(formData.get('productId'));
        const product = this.products.find(p => p.id === productId);
        
        if (!product) {
            this.showError('Producto no encontrado');
            return;
        }

        const purchaseData = {
            id: `CMP-${Date.now()}`,
            productId: productId,
            productName: product.name,
            productSku: product.sku,
            quantity: parseInt(formData.get('quantity')),
            unitCost: parseFloat(formData.get('unitCost')),
            totalCost: parseFloat(formData.get('totalCost')),
            supplier: formData.get('supplier'),
            date: formData.get('date'),
            invoiceNumber: formData.get('invoiceNumber'),
            reference: formData.get('reference'),
            notes: formData.get('notes'),
            month: formData.get('date').substring(0, 7), // YYYY-MM
            registeredBy: this.currentUser.name,
            registeredAt: new Date().toISOString()
        };

        // Actualizar stock del producto
        product.stock += purchaseData.quantity;
        // Actualizar costo si es diferente
        if (purchaseData.unitCost !== product.cost) {
            product.cost = purchaseData.unitCost;
        }

        this.purchases.unshift(purchaseData);
        this.saveToLocalStorage();
        this.loadOperations();
        this.renderInventory();
        this.renderProducts();
        this.closeModal();
        this.showSuccess('✅ Compra registrada exitosamente');
    }

    loadOperations() {
        this.renderOperationsTable();
    }

    renderOperationsTable() {
        const operationsTable = document.querySelector('#operationsTable tbody');
        if (!operationsTable) return;

        const allOperations = [
            ...this.salesHistory.map(op => ({ ...op, type: 'VENTA' })),
            ...this.purchases.map(op => ({ ...op, type: 'COMPRA' })),
            ...this.operationalExpenses.map(op => ({ ...op, type: 'GASTO' }))
        ].sort((a, b) => new Date(b.date) - new Date(a.date));

        if (allOperations.length === 0) {
            operationsTable.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2rem; color: #666;">No hay operaciones registradas</td></tr>';
            return;
        }

        operationsTable.innerHTML = allOperations.slice(0, 20).map(op => `
            <tr>
                <td><strong>${op.id}</strong></td>
                <td>${new Date(op.date).toLocaleDateString()}</td>
                <td>
                    <span class="operation-type ${op.type.toLowerCase()}">${op.type}</span>
                </td>
                <td>${op.type === 'VENTA' ? op.items.map(i => i.name).join(', ') : op.description || op.productName}</td>
                <td>${op.type === 'VENTA' ? op.seller : op.registeredBy}</td>
                <td>
                    ${op.type === 'VENTA' ? `$${op.total.toFixed(2)}` : 
                      op.type === 'COMPRA' ? `-$${op.totalCost.toFixed(2)}` : 
                      `-$${op.amount.toFixed(2)}`}
                </td>
                <td>
                    ${op.type === 'VENTA' ? `<span style="color: #27ae60;">+$${op.profit.toFixed(2)}</span>` : 
                      '<span style="color: #e74c3c;">-</span>'}
                </td>
                <td>${op.month}</td>
            </tr>
        `).join('');
    }

    // ========== EXPORTACIÓN A EXCEL ==========
    exportToExcel() {
        const dateFilter = document.getElementById('dateFilter').value;
        let filteredData = this.getAllOperations();

        if (dateFilter) {
            filteredData = filteredData.filter(op => op.month === dateFilter);
        }

        if (filteredData.length === 0) {
            this.showError('No hay datos para exportar en el período seleccionado');
            return;
        }

        // Crear workbook
        const wb = XLSX.utils.book_new();
        
        // Hoja de ventas
        const salesData = filteredData.filter(op => op.type === 'VENTA').map(sale => ({
            'ID Venta': sale.id,
            'Fecha': new Date(sale.date).toLocaleDateString(),
            'Mes': sale.month,
            'Vendedor': sale.seller,
            'Productos': sale.items.map(i => `${i.name} (x${i.quantity})`).join('; '),
            'Total Venta': sale.total,
            'Utilidad': sale.profit,
            'Cantidad Productos': sale.items.reduce((sum, item) => sum + item.quantity, 0)
        }));

        if (salesData.length > 0) {
            const salesWs = XLSX.utils.json_to_sheet(salesData);
            XLSX.utils.book_append_sheet(wb, salesWs, 'Ventas');
        }

        // Hoja de compras
        const purchasesData = filteredData.filter(op => op.type === 'COMPRA').map(purchase => ({
            'ID Compra': purchase.id,
            'Fecha': new Date(purchase.date).toLocaleDateString(),
            'Mes': purchase.month,
            'Producto': purchase.productName,
            'SKU': purchase.productSku,
            'Cantidad': purchase.quantity,
            'Costo Unitario': purchase.unitCost,
            'Costo Total': purchase.totalCost,
            'Proveedor': purchase.supplier,
            'Factura': purchase.invoiceNumber,
            'Registrado por': purchase.registeredBy
        }));

        if (purchasesData.length > 0) {
            const purchasesWs = XLSX.utils.json_to_sheet(purchasesData);
            XLSX.utils.book_append_sheet(wb, purchasesWs, 'Compras');
        }

        // Hoja de gastos
        const expensesData = filteredData.filter(op => op.type === 'GASTO').map(expense => ({
            'ID Gasto': expense.id,
            'Fecha': new Date(expense.date).toLocaleDateString(),
            'Mes': expense.month,
            'Descripción': expense.description,
            'Categoría': expense.category,
            'Monto': expense.amount,
            'Proveedor': expense.supplier,
            'Referencia': expense.reference,
            'Notas': expense.notes,
            'Registrado por': expense.registeredBy
        }));

        if (expensesData.length > 0) {
            const expensesWs = XLSX.utils.json_to_sheet(expensesData);
            XLSX.utils.book_append_sheet(wb, expensesWs, 'Gastos Operacionales');
        }

        // Hoja de resumen
        const summaryData = [{
            'Período': dateFilter || 'Todo el histórico',
            'Total Ventas': salesData.reduce((sum, sale) => sum + sale['Total Venta'], 0),
            'Total Utilidad': salesData.reduce((sum, sale) => sum + sale.Utilidad, 0),
            'Total Compras': purchasesData.reduce((sum, purchase) => sum + purchase['Costo Total'], 0),
            'Total Gastos': expensesData.reduce((sum, expense) => sum + expense.Monto, 0),
            'Resultado Neto': (salesData.reduce((sum, sale) => sum + sale.Utilidad, 0) - 
                             purchasesData.reduce((sum, purchase) => sum + purchase['Costo Total'], 0) - 
                             expensesData.reduce((sum, expense) => sum + expense.Monto, 0))
        }];

        const summaryWs = XLSX.utils.json_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, summaryWs, 'Resumen');

        // Generar archivo
        const fileName = `reporte-contable-${dateFilter || 'completo'}-${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, fileName);
        
        this.showSuccess('✅ Reporte exportado exitosamente');
    }

    getAllOperations() {
        return [
            ...this.salesHistory.map(op => ({ ...op, type: 'VENTA' })),
            ...this.purchases.map(op => ({ ...op, type: 'COMPRA' })),
            ...this.operationalExpenses.map(op => ({ ...op, type: 'GASTO' }))
        ];
    }

    // ========== REPORTES ==========
    loadReports() {
        this.updateReportCards();
        this.updateSalesTable();
    }

    updateReportCards() {
        const dateFilter = document.getElementById('dateFilter').value;
        const filteredSales = dateFilter ? 
            this.salesHistory.filter(sale => sale.month === dateFilter) : 
            this.salesHistory;

        const filteredExpenses = dateFilter ?
            this.operationalExpenses.filter(expense => expense.month === dateFilter) :
            this.operationalExpenses;

        const filteredPurchases = dateFilter ?
            this.purchases.filter(purchase => purchase.month === dateFilter) :
            this.purchases;

        const totalProfit = filteredSales.reduce((sum, sale) => sum + sale.profit, 0);
        const totalSales = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalExpenses = filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
        const totalPurchases = filteredPurchases.reduce((sum, purchase) => sum + purchase.totalCost, 0);
        const netProfit = totalProfit - totalExpenses - totalPurchases;

        document.getElementById('totalProfit').textContent = `$${totalProfit.toFixed(2)}`;
        document.getElementById('dailySales').textContent = `$${totalSales.toFixed(2)}`;
        document.getElementById('totalExpenses').textContent = `$${totalExpenses.toFixed(2)}`;
        document.getElementById('netProfit').textContent = `$${netProfit.toFixed(2)}`;
    }

    // ========== UTILIDADES ==========
    saveToLocalStorage() {
        localStorage.setItem('posProducts', JSON.stringify(this.products));
        localStorage.setItem('posSalesHistory', JSON.stringify(this.salesHistory));
        localStorage.setItem('posOperationalExpenses', JSON.stringify(this.operationalExpenses));
        localStorage.setItem('posPurchases', JSON.stringify(this.purchases));
        localStorage.setItem('posCart', JSON.stringify(this.cart));
    }

    closeModal() {
        const modal = document.querySelector('.modal-overlay');
        if (modal) modal.remove();
    }

    logout() {
        localStorage.removeItem('currentUser');
        localStorage.removeItem('isLoggedIn');
        window.location.href = 'login.html';
    }

    setLoadingState(loading) {
        const buttons = document.querySelectorAll('button');
        buttons.forEach(btn => {
            btn.disabled = loading;
            if (loading) {
                btn.classList.add('loading');
            } else {
                btn.classList.remove('loading');
            }
        });
    }

    showSuccess(message) {
        this.showMessage(message, 'success');
    }

    showError(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type) {
        const existingMessages = document.querySelectorAll('.message-popup');
        existingMessages.forEach(msg => msg.remove());

        const messageDiv = document.createElement('div');
        messageDiv.className = `message-popup ${type}-message`;
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 10000;
            animation: slideInRight 0.3s ease;
            max-width: 300px;
        `;

        if (type === 'success') {
            messageDiv.style.background = 'linear-gradient(135deg, #00b894, #00a085)';
        } else {
            messageDiv.style.background = 'linear-gradient(135deg, #e74c3c, #c0392b)';
        }

        document.body.appendChild(messageDiv);

        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => messageDiv.remove(), 300);
            }
        }, 5000);
    }
}

// Inicializar el sistema
document.addEventListener('DOMContentLoaded', function() {
    window.posSystem = new POSSystem();
});

// Agregar estilos CSS adicionales
const style = document.createElement('style');
style.textContent = `
    .operation-type {
        padding: 0.3rem 0.8rem;
        border-radius: 12px;
        font-size: 0.8rem;
        font-weight: 600;
        text-transform: uppercase;
    }
    
    .operation-type.venta {
        background: #d4edda;
        color: #155724;
    }
    
    .operation-type.compra {
        background: #cce7ff;
        color: #004085;
    }
    
    .operation-type.gasto {
        background: #f8d7da;
        color: #721c24;
    }
    
    .export-section {
        background: white;
        padding: 1.5rem;
        border-radius: 10px;
        margin-bottom: 2rem;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    
    .export-controls {
        display: flex;
        gap: 1rem;
        align-items: center;
        flex-wrap: wrap;
    }
    
    .date-filter {
        padding: 0.8rem;
        border: 1px solid #ddd;
        border-radius: 6px;
        font-size: 0.9rem;
    }
`;
document.head.appendChild(style);