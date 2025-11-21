// js/inventory.js - Gestión completa de inventario con costos y utilidades
class InventoryManager {
    constructor() {
        this.products = this.loadProducts();
        this.salesHistory = this.loadSalesHistory();
    }

    loadProducts() {
        const defaultProducts = [
            {
                id: 1,
                name: "Laptop Gaming",
                cost: 750.00,      // ✅ Costo para la tienda
                price: 999.99,     // ✅ Precio de venta
                stock: 10,
                category: "Tecnología",
                minStock: 2,
                supplier: "Proveedor A"
            },
            {
                id: 2,
                name: "Mouse Inalámbrico", 
                cost: 15.00,
                price: 29.99,
                stock: 25,
                category: "Accesorios",
                minStock: 5,
                supplier: "Proveedor B"
            }
        ];

        const savedProducts = localStorage.getItem('posProducts');
        return savedProducts ? JSON.parse(savedProducts) : defaultProducts;
    }

    loadSalesHistory() {
        return JSON.parse(localStorage.getItem('posSalesHistory')) || [];
    }

    calculateProfit(product) {
        return product.price - product.cost;
    }

    calculateProfitMargin(product) {
        return ((product.price - product.cost) / product.cost) * 100;
    }

    addProduct(productData) {
        const newProduct = {
            id: Date.now(),
            ...productData,
            stock: parseInt(productData.stock),
            cost: parseFloat(productData.cost),
            price: parseFloat(productData.price)
        };

        this.products.push(newProduct);
        this.saveProducts();
        return newProduct;
    }

    updateProduct(productId, productData) {
        const index = this.products.findIndex(p => p.id === productId);
        if (index !== -1) {
            this.products[index] = {
                ...this.products[index],
                ...productData,
                cost: parseFloat(productData.cost),
                price: parseFloat(productData.price),
                stock: parseInt(productData.stock)
            };
            this.saveProducts();
            return true;
        }
        return false;
    }

    deleteProduct(productId) {
        this.products = this.products.filter(p => p.id !== productId);
        this.saveProducts();
    }

    updateStock(productId, quantity) {
        const product = this.products.find(p => p.id === productId);
        if (product) {
            product.stock += quantity;
            this.saveProducts();
            return true;
        }
        return false;
    }

    getLowStockProducts() {
        return this.products.filter(p => p.stock <= p.minStock);
    }

    getTotalInventoryValue() {
        return this.products.reduce((sum, product) => sum + (product.cost * product.stock), 0);
    }

    getTotalPotentialProfit() {
        return this.products.reduce((sum, product) => sum + (this.calculateProfit(product) * product.stock), 0);
    }

    recordSale(saleData) {
        const sale = {
            id: Date.now(),
            date: new Date().toISOString(),
            ...saleData,
            profit: saleData.items.reduce((sum, item) => {
                const product = this.products.find(p => p.id === item.id);
                return sum + ((item.price - product.cost) * item.quantity);
            }, 0)
        };

        this.salesHistory.unshift(sale);
        localStorage.setItem('posSalesHistory', JSON.stringify(this.salesHistory));

        // Actualizar stock
        saleData.items.forEach(item => {
            this.updateStock(item.id, -item.quantity);
        });

        return sale;
    }

    getDailySales() {
        const today = new Date().toDateString();
        return this.salesHistory.filter(sale => 
            new Date(sale.date).toDateString() === today
        );
    }

    getTotalProfit() {
        return this.salesHistory.reduce((sum, sale) => sum + sale.profit, 0);
    }

    saveProducts() {
        localStorage.setItem('posProducts', JSON.stringify(this.products));
    }

    // Renderizado de inventario
    renderInventory() {
        const grid = document.getElementById('inventoryGrid');
        if (!grid) return;

        grid.innerHTML = this.products.map(product => `
            <div class="inventory-item">
                <div class="product-info">
                    <h4>${product.name}</h4>
                    <p>Categoría: ${product.category}</p>
                    <p>Proveedor: ${product.supplier}</p>
                </div>
                <div class="product-financial">
                    <div class="cost-price">
                        <span>Costo: $${product.cost.toFixed(2)}</span>
                        <span>Precio: $${product.price.toFixed(2)}</span>
                    </div>
                    <div class="profit-info">
                        <span>Utilidad: $${this.calculateProfit(product).toFixed(2)}</span>
                        <span>Margen: ${this.calculateProfitMargin(product).toFixed(1)}%</span>
                    </div>
                </div>
                <div class="stock-info ${product.stock <= product.minStock ? 'low-stock' : ''}">
                    <span>Stock: ${product.stock}</span>
                    <span>Mínimo: ${product.minStock}</span>
                </div>
                <div class="inventory-actions">
                    <button class="btn-small" onclick="inventoryManager.showEditForm(${product.id})">Editar</button>
                    <button class="btn-small btn-danger" onclick="inventoryManager.deleteProduct(${product.id})">Eliminar</button>
                </div>
            </div>
        `).join('');
    }

    showAddForm() {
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
                            <input type="number" name="cost" placeholder="Costo" step="0.01" required>
                            <input type="number" name="price" placeholder="Precio de venta" step="0.01" required>
                        </div>
                        <div class="form-row">
                            <input type="number" name="stock" placeholder="Stock inicial" required>
                            <input type="number" name="minStock" placeholder="Stock mínimo" required>
                        </div>
                        <input type="text" name="supplier" placeholder="Proveedor" required>
                        <div class="form-actions">
                            <button type="button" onclick="inventoryManager.closeModal()">Cancelar</button>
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
            cost: parseFloat(formData.get('cost')),
            price: parseFloat(formData.get('price')),
            stock: parseInt(formData.get('stock')),
            minStock: parseInt(formData.get('minStock')),
            supplier: formData.get('supplier')
        };

        this.addProduct(productData);
        this.renderInventory();
        this.closeModal();
        alert('✅ Producto agregado exitosamente');
    }

    closeModal() {
        const modal = document.querySelector('.modal-overlay');
        if (modal) modal.remove();
    }
}

// Inicializar gestor de inventario
const inventoryManager = new InventoryManager();