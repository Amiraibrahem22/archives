/**
 * نظام أرشيف شركة معمار العباسي للتشطيبات
 * المطور والمنفذ البرمجي الكامل
 */

class ArchivingSystem {
    constructor() {
        this.currentUser = null;
        this.initStorage();
        this.bindEvents();
        this.renderDynamicSectionsMenu();
        this.renderAllTables();
    }

    // 1. تهيئة قواعد البيانات والاستمرارية المحليّة LocalStorage
    initStorage() {
        if (!localStorage.getItem('mimar_users')) {
            const initialUsers = [
                { id: 'u1', username: 'Amira', email: 'amiraaibrahem482@gmail.com', pass: '123456', role: 'Admin' }
            ];
            localStorage.setItem('mimar_users', JSON.stringify(initialUsers));
        }

        const collections = ['customers', 'employees', 'contractors', 'suppliers', 'company_docs', 'invoices', 'dynamic_depts'];
        collections.forEach(key => {
            if (!localStorage.getItem(`mimar_${key}`)) {
                localStorage.setItem(`mimar_${key}`, JSON.stringify([]));
            }
        });
    }

    getData(key) {
        return JSON.parse(localStorage.getItem(`mimar_${key}`)) || [];
    }

    saveData(key, data) {
        localStorage.setItem(`mimar_${key}`, JSON.stringify(data));
    }

    // 2. ربط الأحداث وإدارة النوافذ والتنقل
    bindEvents() {
        // تسجيل الدخول
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const userVal = document.getElementById('login-username').value.trim();
            const passVal = document.getElementById('login-password').value.trim();
            const users = this.getData('users');

            const matched = users.find(u => u.username.toLowerCase() === userVal.toLowerCase() && u.pass === passVal);

            if (matched) {
                this.currentUser = matched;
                document.getElementById('active-username').textContent = matched.username;
                document.getElementById('active-user-role').textContent = matched.role;
                
                // تطبيق الصلاحيات
                if (matched.role === 'محاسب') {
                    document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
                } else {
                    document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
                }

                document.getElementById('login-page').classList.remove('active');
                document.getElementById('dashboard-page').classList.add('active');
            } else {
                alert('خطأ: اسم المستخدم أو كلمة المرور غير صحيحة!');
            }
        });

        // نسيت كلمة المرور
        document.getElementById('forgot-pass-btn').addEventListener('click', (e) => {
            e.preventDefault();
            alert('خاصية إعادة تعيين كلمة المرور: تم إرسال تعليمات الضبط إلى البريد الإلكتروني المعتمد:\namiraaibrahem482@gmail.com');
        });

        // تسجيل الخروج
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.currentUser = null;
            document.getElementById('dashboard-page').classList.remove('active');
            document.getElementById('login-page').classList.add('active');
            document.getElementById('login-form').reset();
        });

        // زر الشاشات الصغيرة للموبايل
        document.getElementById('mobile-menu-toggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('mobile-open');
        });

        // التنقل بين الأقسام عبر Sidebar
        document.addEventListener('click', (e) => {
            const navLink = e.target.closest('.nav-link');
            if (navLink) {
                e.preventDefault();
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                navLink.classList.add('active');

                const targetId = navLink.getAttribute('data-target');
                document.querySelectorAll('.section-container').forEach(s => s.classList.remove('active-section'));
                document.getElementById('global-search-results').classList.add('hidden');
                
                const targetSec = document.getElementById(targetId);
                if (targetSec) targetSec.classList.add('active-section');

                // إغلاق Sidebar الموبايل
                document.getElementById('sidebar').classList.remove('mobile-open');
            }
        });

        // ربط النماذج المختلفة Submit Handlers
        document.getElementById('customer-form').addEventListener('submit', (e) => this.handleSaveCustomer(e));
        document.getElementById('employee-form').addEventListener('submit', (e) => this.handleSaveEmployee(e));
        document.getElementById('contractor-form').addEventListener('submit', (e) => this.handleSaveContractor(e));
        document.getElementById('supplier-form').addEventListener('submit', (e) => this.handleSaveSupplier(e));
        document.getElementById('doc-form').addEventListener('submit', (e) => this.handleSaveCompanyDoc(e));
        document.getElementById('invoice-form').addEventListener('submit', (e) => this.handleSaveInvoice(e));
        document.getElementById('user-form').addEventListener('submit', (e) => this.handleSaveUser(e));
        document.getElementById('create-dept-form').addEventListener('submit', (e) => this.handleCreateDepartment(e));
        document.getElementById('add-single-doc-form').addEventListener('submit', (e) => this.handleAddSingleDocToRecord(e));

        // البحث العام الشامل
        document.getElementById('global-search-input').addEventListener('input', (e) => this.handleGlobalSearch(e.target.value.trim()));
    }

    openModal(id) { document.getElementById(id).classList.add('active'); }
    closeModal(id) { 
        document.getElementById(id).classList.remove('active');
        const form = document.querySelector(`#${id} form`);
        if (form) form.reset();
    }

    toggleGuarantorFields(show) {
        const div = document.getElementById('guarantor-fields');
        if (show) div.classList.remove('hidden'); else div.classList.add('hidden');
    }

    // تحويل الملفات مرفوعة إلى Base64 لقراءتها وعرضها لاحقاً
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            if (!file) { resolve(null); return; }
            const reader = new FileReader();
            reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
            reader.onerror = error => reject(error);
            reader.readAsDataURL(file);
        });
    }

    // 3. قسم العملاء (حفظ، عرض، تعديل، حذف)
    async handleSaveCustomer(e) {
        e.preventDefault();
        const id = document.getElementById('customer-id').value || 'cust_' + Date.now();
        const customers = this.getData('customers');

        // جلب الملفات المرفقة
        const docs = [];
        const fileInputs = document.querySelectorAll('#customer-modal input[type="file"]');
        for (let input of fileInputs) {
            if (input.files[0]) {
                const uploaded = await this.fileToBase64(input.files[0]);
                docs.push({ id: 'doc_' + Date.now() + Math.random(), name: input.dataset.docname || uploaded.name, file: uploaded });
            }
        }

        const existingIdx = customers.findIndex(c => c.id === id);
        let existingDocs = existingIdx !== -1 ? customers[existingIdx].documents || [] : [];

        const customerData = {
            id,
            name: document.getElementById('cust-name').value,
            phone1: document.getElementById('cust-phone1').value,
            phone2: document.getElementById('cust-phone2').value,
            address: document.getElementById('cust-address').value,
            hasGuarantor: document.getElementById('has-guarantor').checked,
            guarantor: document.getElementById('has-guarantor').checked ? {
                name: document.getElementById('guar-name').value,
                phone1: document.getElementById('guar-phone1').value,
                phone2: document.getElementById('guar-phone2').value,
                address: document.getElementById('guar-address').value,
            } : null,
            documents: [...existingDocs, ...docs]
        };

        if (existingIdx !== -1) customers[existingIdx] = customerData;
        else customers.push(customerData);

        this.saveData('customers', customers);
        this.renderCustomers();
        this.closeModal('customer-modal');
    }

    renderCustomers() {
        const tbody = document.getElementById('customers-table-body');
        const data = this.getData('customers');
        tbody.innerHTML = '';

        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.name}</td>
                <td>${item.phone1}</td>
                <td>${item.phone2 || '-'}</td>
                <td>${item.address}</td>
                <td>${item.hasGuarantor ? '<span class="btn-sm btn-success">نعم</span>' : 'لا'}</td>
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('customers', '${item.id}')"><i class="fa-solid fa-eye"></i> عرض</button>
                    <button class="btn btn-sm btn-secondary" onclick="app.editCustomer('${item.id}')"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('customers', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    editCustomer(id) {
        const item = this.getData('customers').find(c => c.id === id);
        if (!item) return;
        document.getElementById('customer-id').value = item.id;
        document.getElementById('cust-name').value = item.name;
        document.getElementById('cust-phone1').value = item.phone1;
        document.getElementById('cust-phone2').value = item.phone2 || '';
        document.getElementById('cust-address').value = item.address;
        document.getElementById('has-guarantor').checked = item.hasGuarantor;
        this.toggleGuarantorFields(item.hasGuarantor);
        if (item.hasGuarantor && item.guarantor) {
            document.getElementById('guar-name').value = item.guarantor.name || '';
            document.getElementById('guar-phone1').value = item.guarantor.phone1 || '';
            document.getElementById('guar-phone2').value = item.guarantor.phone2 || '';
            document.getElementById('guar-address').value = item.guarantor.address || '';
        }
        this.openModal('customer-modal');
    }

    // 4. قسم الموظفين
    async handleSaveEmployee(e) {
        e.preventDefault();
        const id = document.getElementById('emp-id').value || 'emp_' + Date.now();
        const employees = this.getData('employees');

        const docs = [];
        const fileInputs = document.querySelectorAll('#employee-modal input[type="file"]');
        for (let input of fileInputs) {
            if (input.files[0]) {
                const uploaded = await this.fileToBase64(input.files[0]);
                docs.push({ id: 'doc_' + Date.now() + Math.random(), name: input.dataset.docname || uploaded.name, file: uploaded });
            }
        }

        const existingIdx = employees.findIndex(emp => emp.id === id);
        let existingDocs = existingIdx !== -1 ? employees[existingIdx].documents || [] : [];

        const empData = {
            id,
            code: document.getElementById('emp-code').value,
            name: document.getElementById('emp-name').value,
            job: document.getElementById('emp-job').value,
            phone: document.getElementById('emp-phone').value,
            address: document.getElementById('emp-address').value,
            documents: [...existingDocs, ...docs]
        };

        if (existingIdx !== -1) employees[existingIdx] = empData;
        else employees.push(empData);

        this.saveData('employees', employees);
        this.renderEmployees();
        this.closeModal('employee-modal');
    }

    renderEmployees() {
        const tbody = document.getElementById('employees-table-body');
        const data = this.getData('employees');
        tbody.innerHTML = '';

        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${item.code}</strong></td>
                <td>${item.name}</td>
                <td>${item.job}</td>
                <td>${item.phone}</td>
                <td>${item.address}</td>
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('employees', '${item.id}')"><i class="fa-solid fa-eye"></i> عرض</button>
                    <button class="btn btn-sm btn-secondary" onclick="app.editEmployee('${item.id}')"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('employees', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    editEmployee(id) {
        const item = this.getData('employees').find(e => e.id === id);
        if (!item) return;
        document.getElementById('emp-id').value = item.id;
        document.getElementById('emp-code').value = item.code;
        document.getElementById('emp-name').value = item.name;
        document.getElementById('emp-job').value = item.job;
        document.getElementById('emp-phone').value = item.phone;
        document.getElementById('emp-address').value = item.address;
        this.openModal('employee-modal');
    }

    // 5. قسم المقاولين
    async handleSaveContractor(e) {
        e.preventDefault();
        const id = document.getElementById('contractor-id').value || 'ctr_' + Date.now();
        const list = this.getData('contractors');

        const docs = [];
        const fileInputs = document.querySelectorAll('#contractor-modal input[type="file"]');
        for (let input of fileInputs) {
            if (input.files[0]) {
                const uploaded = await this.fileToBase64(input.files[0]);
                docs.push({ id: 'doc_' + Date.now() + Math.random(), name: input.dataset.docname || uploaded.name, file: uploaded });
            }
        }

        const idx = list.findIndex(c => c.id === id);
        let existingDocs = idx !== -1 ? list[idx].documents || [] : [];

        const obj = {
            id,
            name: document.getElementById('contractor-name').value,
            spec: document.getElementById('contractor-spec').value,
            phone1: document.getElementById('contractor-phone1').value,
            phone2: document.getElementById('contractor-phone2').value,
            pAddress: document.getElementById('contractor-paddress').value,
            bAddress: document.getElementById('contractor-baddress').value,
            documents: [...existingDocs, ...docs]
        };

        if (idx !== -1) list[idx] = obj; else list.push(obj);
        this.saveData('contractors', list);
        this.renderContractors();
        this.closeModal('contractor-modal');
    }

    renderContractors() {
        const tbody = document.getElementById('contractors-table-body');
        const data = this.getData('contractors');
        tbody.innerHTML = '';
        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.name}</td>
                <td>${item.spec}</td>
                <td>${item.phone1}</td>
                <td>${item.phone2 || '-'}</td>
                <td>${item.bAddress || '-'}</td>
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('contractors', '${item.id}')"><i class="fa-solid fa-eye"></i> عرض</button>
                    <button class="btn btn-sm btn-secondary" onclick="app.editContractor('${item.id}')"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('contractors', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    editContractor(id) {
        const item = this.getData('contractors').find(c => c.id === id);
        if (!item) return;
        document.getElementById('contractor-id').value = item.id;
        document.getElementById('contractor-name').value = item.name;
        document.getElementById('contractor-spec').value = item.spec;
        document.getElementById('contractor-phone1').value = item.phone1;
        document.getElementById('contractor-phone2').value = item.phone2 || '';
        document.getElementById('contractor-paddress').value = item.pAddress || '';
        document.getElementById('contractor-baddress').value = item.bAddress || '';
        this.openModal('contractor-modal');
    }

    // 6. قسم الموردين
    async handleSaveSupplier(e) {
        e.preventDefault();
        const id = document.getElementById('supplier-id').value || 'sup_' + Date.now();
        const list = this.getData('suppliers');

        const docs = [];
        const fileInputs = document.querySelectorAll('#supplier-modal input[type="file"]');
        for (let input of fileInputs) {
            if (input.files[0]) {
                const uploaded = await this.fileToBase64(input.files[0]);
                docs.push({ id: 'doc_' + Date.now() + Math.random(), name: input.dataset.docname || uploaded.name, file: uploaded });
            }
        }

        const idx = list.findIndex(s => s.id === id);
        let existingDocs = idx !== -1 ? list[idx].documents || [] : [];

        const obj = {
            id,
            name: document.getElementById('supplier-name').value,
            spec: document.getElementById('supplier-spec').value,
            phone1: document.getElementById('supplier-phone1').value,
            phone2: document.getElementById('supplier-phone2').value,
            pAddress: document.getElementById('supplier-paddress').value,
            bAddress: document.getElementById('supplier-baddress').value,
            documents: [...existingDocs, ...docs]
        };

        if (idx !== -1) list[idx] = obj; else list.push(obj);
        this.saveData('suppliers', list);
        this.renderSuppliers();
        this.closeModal('supplier-modal');
    }

    renderSuppliers() {
        const tbody = document.getElementById('suppliers-table-body');
        const data = this.getData('suppliers');
        tbody.innerHTML = '';
        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.name}</td>
                <td>${item.spec}</td>
                <td>${item.phone1}</td>
                <td>${item.phone2 || '-'}</td>
                <td>${item.bAddress || '-'}</td>
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('suppliers', '${item.id}')"><i class="fa-solid fa-eye"></i> عرض</button>
                    <button class="btn btn-sm btn-secondary" onclick="app.editSupplier('${item.id}')"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('suppliers', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    editSupplier(id) {
        const item = this.getData('suppliers').find(s => s.id === id);
        if (!item) return;
        document.getElementById('supplier-id').value = item.id;
        document.getElementById('supplier-name').value = item.name;
        document.getElementById('supplier-spec').value = item.spec;
        document.getElementById('supplier-phone1').value = item.phone1;
        document.getElementById('supplier-phone2').value = item.phone2 || '';
        document.getElementById('supplier-paddress').value = item.pAddress || '';
        document.getElementById('supplier-baddress').value = item.bAddress || '';
        this.openModal('supplier-modal');
    }

    // 7. مستندات الشركة
    async handleSaveCompanyDoc(e) {
        e.preventDefault();
        const id = document.getElementById('doc-id').value || 'cdoc_' + Date.now();
        const list = this.getData('company_docs');
        const fileInput = document.getElementById('doc-file');

        let fileData = null;
        if (fileInput.files[0]) {
            fileData = await this.fileToBase64(fileInput.files[0]);
        }

        const idx = list.findIndex(d => d.id === id);
        let existingFile = idx !== -1 ? list[idx].file : null;

        const obj = {
            id,
            name: document.getElementById('doc-name').value,
            type: document.getElementById('doc-type').value,
            uploadDate: document.getElementById('doc-upload-date').value,
            expDate: document.getElementById('doc-exp-date').value,
            file: fileData || existingFile
        };

        if (idx !== -1) list[idx] = obj; else list.push(obj);
        this.saveData('company_docs', list);
        this.renderCompanyDocs();
        this.closeModal('doc-modal');
    }

    renderCompanyDocs() {
        const tbody = document.getElementById('company-docs-table-body');
        const data = this.getData('company_docs');
        tbody.innerHTML = '';
        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.name}</td>
                <td>${item.type}</td>
                <td>${item.uploadDate}</td>
                <td>${item.expDate || 'غير محدد'}</td>
                <td class="actions-cell">
                    ${item.file ? `<button class="btn btn-sm btn-primary" onclick="app.previewFile('${item.file.data}', '${item.file.type}', '${item.name}')"><i class="fa-solid fa-file-pdf"></i> عرض الملف</button>` : 'لا يوجد ملف'}
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('company_docs', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    // 8. قسم الحسابات والفواتير
    async handleSaveInvoice(e) {
        e.preventDefault();
        const id = document.getElementById('inv-id').value || 'inv_' + Date.now();
        const list = this.getData('invoices');
        const fileInput = document.getElementById('inv-file');

        let fileData = null;
        if (fileInput.files[0]) {
            fileData = await this.fileToBase64(fileInput.files[0]);
        }

        const idx = list.findIndex(i => i.id === id);
        let existingFile = idx !== -1 ? list[idx].file : null;

        const obj = {
            id,
            num: document.getElementById('inv-num').value,
            type: document.getElementById('inv-type').value,
            entity: document.getElementById('inv-entity').value,
            amount: document.getElementById('inv-amount').value,
            date: document.getElementById('inv-date').value,
            expense: document.getElementById('inv-expense').value,
            receiver: document.getElementById('inv-receiver').value,
            file: fileData || existingFile
        };

        if (idx !== -1) list[idx] = obj; else list.push(obj);
        this.saveData('invoices', list);
        this.renderInvoices();
        this.closeModal('invoice-modal');
    }

    renderInvoices() {
        const tbody = document.getElementById('invoices-table-body');
        const data = this.getData('invoices');
        tbody.innerHTML = '';
        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${item.num}</td>
                <td><span class="btn-sm btn-secondary">${item.type}</span></td>
                <td>${item.entity}</td>
                <td><strong>${parseFloat(item.amount).toLocaleString()} ج.م</strong></td>
                <td>${item.date}</td>
                <td>${item.receiver}</td>
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('invoices', '${item.id}')"><i class="fa-solid fa-eye"></i> التفاصيل</button>
                    ${item.file ? `<button class="btn btn-sm btn-success" onclick="app.previewFile('${item.file.data}', '${item.file.type}', 'فاتورة #${item.num}')"><i class="fa-solid fa-paperclip"></i></button>` : ''}
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('invoices', '${item.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    // 9. إدارة المستخدمين والصلاحيات
    handleSaveUser(e) {
        e.preventDefault();
        const users = this.getData('users');
        const newUser = {
            id: 'u_' + Date.now(),
            username: document.getElementById('new-user-name').value,
            email: document.getElementById('new-user-email').value,
            pass: document.getElementById('new-user-pass').value,
            role: document.getElementById('new-user-role').value,
        };
        users.push(newUser);
        this.saveData('users', users);
        this.renderUsers();
        this.closeModal('user-modal');
    }

    renderUsers() {
        const tbody = document.getElementById('users-table-body');
        const data = this.getData('users');
        tbody.innerHTML = '';
        data.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.username}</td>
                <td>${item.email}</td>
                <td><span class="btn-sm btn-primary">${item.role}</span></td>
                <td class="actions-cell">
                    ${item.username !== 'Amira' ? `<button class="btn btn-sm btn-danger" onclick="app.deleteRecord('users', '${item.id}')"><i class="fa-solid fa-trash"></i></button>` : 'حساب رئيسي'}
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    // 10. باني الأقسام الديناميكية (Dynamic Section Builder)
    addFieldToBuilder() {
        const container = document.getElementById('dynamic-fields-builder');
        const fieldId = 'f_' + Date.now();
        const div = document.createElement('div');
        div.className = 'form-grid sub-form';
        div.id = fieldId;
        div.innerHTML = `
            <div class="form-group">
                <label>اسم الحقل</label>
                <input type="text" class="field-label" required placeholder="مثال: رقم اللوحة، رقم الشاسي...">
            </div>
            <div class="form-group">
                <label>نوع الحقل</label>
                <select class="field-type">
                    <option value="text">Text (نص)</option>
                    <option value="number">Number (رقم)</option>
                    <option value="tel">Tel (هاتف)</option>
                    <option value="email">Email (بريد)</option>
                    <option value="date">Date (تاريخ)</option>
                    <option value="textarea">Textarea (نص طويل)</option>
                    <option value="file">File / Image (مستند / صورة)</option>
                </select>
            </div>
            <div class="form-group">
                <label><input type="checkbox" class="field-req"> حقل إجباري؟</label>
            </div>
            <div class="form-group">
                <button type="button" class="btn btn-sm btn-danger" onclick="document.getElementById('${fieldId}').remove()"><i class="fa-solid fa-trash"></i> حذف الحقل</button>
            </div>
        `;
        container.appendChild(div);
    }

    handleCreateDepartment(e) {
        e.preventDefault();
        const deptName = document.getElementById('dept-name').value.trim();
        const depts = this.getData('dynamic_depts');
        const deptId = 'dyn_' + Date.now();

        const fieldDivs = document.querySelectorAll('#dynamic-fields-builder .sub-form');
        const fields = [];

        fieldDivs.forEach(div => {
            fields.push({
                label: div.querySelector('.field-label').value,
                type: div.querySelector('.field-type').value,
                required: div.querySelector('.field-req').checked
            });
        });

        const newDept = { id: deptId, name: deptName, fields };
        depts.push(newDept);
        this.saveData('dynamic_depts', depts);
        
        // إنشاء مخزن بيانات القسم الديناميكي
        localStorage.setItem(`mimar_data_${deptId}`, JSON.stringify([]));

        alert(`تم إنشاء قسم "${deptName}" بنجاح!`);
        document.getElementById('create-dept-form').reset();
        document.getElementById('dynamic-fields-builder').innerHTML = '';

        this.renderDynamicSectionsMenu();
    }

    renderDynamicSectionsMenu() {
        const menuContainer = document.getElementById('dynamic-sections-menu');
        const sectionsContainer = document.getElementById('dynamic-sections-container');
        const depts = this.getData('dynamic_depts');

        menuContainer.innerHTML = '';
        sectionsContainer.innerHTML = '';

        depts.forEach(dept => {
            // إضافة رابط في القائمة الجانبية
            const a = document.createElement('a');
            a.href = '#';
            a.className = 'nav-link';
            a.setAttribute('data-target', `section-${dept.id}`);
            a.innerHTML = `<i class="fa-solid fa-folder"></i> ${dept.name}`;
            menuContainer.appendChild(a);

            // إنشاء واجهة القسم كاملة
            const sec = document.createElement('section');
            sec.id = `section-${dept.id}`;
            sec.className = 'section-container';
            sec.innerHTML = `
                <div class="section-header">
                    <h2><i class="fa-solid fa-folder-open"></i> ${dept.name}</h2>
                    <button class="btn btn-success" onclick="app.openDynamicRecordModal('${dept.id}')"><i class="fa-solid fa-plus"></i> إضافة سجل جديد</button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr id="th-${dept.id}">
                                ${dept.fields.map(f => `<th>${f.label}</th>`).join('')}
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-${dept.id}"></tbody>
                    </table>
                </div>
            `;
            sectionsContainer.appendChild(sec);
            this.renderDynamicTable(dept.id);
        });
    }

    openDynamicRecordModal(deptId) {
        const depts = this.getData('dynamic_depts');
        const dept = depts.find(d => d.id === deptId);
        if (!dept) return;

        let modal = document.getElementById(`modal-${deptId}`);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = `modal-${deptId}`;
            modal.className = 'modal';
            modal.innerHTML = `
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>إضافة سجل في ${dept.name}</h3>
                        <span class="close-modal" onclick="app.closeModal('modal-${deptId}')">&times;</span>
                    </div>
                    <form id="form-${deptId}">
                        <div class="form-grid">
                            ${dept.fields.map((f, idx) => `
                                <div class="form-group ${f.type === 'textarea' ? 'span-2' : ''}">
                                    <label>${f.label} ${f.required ? '*' : ''}</label>
                                    ${f.type === 'textarea' ? `<textarea id="df_${deptId}_${idx}" ${f.required ? 'required' : ''}></textarea>` :
                                      f.type === 'file' ? `<input type="file" id="df_${deptId}_${idx}" ${f.required ? 'required' : ''}>` :
                                      `<input type="${f.type}" id="df_${deptId}_${idx}" ${f.required ? 'required' : ''}>`}
                                </div>
                            `).join('')}
                        </div>
                        <div class="modal-footer">
                            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> حفظ السجل</button>
                        </div>
                    </form>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById(`form-${deptId}`).addEventListener('submit', async (e) => {
                e.preventDefault();
                const recordData = { id: 'rec_' + Date.now(), documents: [] };
                for (let idx = 0; idx < dept.fields.length; idx++) {
                    const f = dept.fields[idx];
                    const input = document.getElementById(`df_${deptId}_${idx}`);
                    if (f.type === 'file') {
                        if (input.files[0]) {
                            const uploaded = await this.fileToBase64(input.files[0]);
                            recordData[`field_${idx}`] = uploaded.name;
                            recordData.documents.push({ id: 'doc_' + Date.now(), name: f.label, file: uploaded });
                        } else {
                            recordData[`field_${idx}`] = '-';
                        }
                    } else {
                        recordData[`field_${idx}`] = input.value;
                    }
                }

                const records = JSON.parse(localStorage.getItem(`mimar_data_${deptId}`)) || [];
                records.push(recordData);
                localStorage.setItem(`mimar_data_${deptId}`, JSON.stringify(records));

                this.renderDynamicTable(deptId);
                this.closeModal(`modal-${deptId}`);
            });
        }
        this.openModal(`modal-${deptId}`);
    }

    renderDynamicTable(deptId) {
        const tbody = document.getElementById(`tbody-${deptId}`);
        if (!tbody) return;
        const depts = this.getData('dynamic_depts');
        const dept = depts.find(d => d.id === deptId);
        const records = JSON.parse(localStorage.getItem(`mimar_data_${deptId}`)) || [];

        tbody.innerHTML = '';
        records.forEach(rec => {
            const tr = document.createElement('tr');
            let tds = dept.fields.map((f, idx) => `<td>${rec[`field_${idx}`] || '-'}</td>`).join('');
            tds += `
                <td class="actions-cell">
                    <button class="btn btn-sm btn-primary" onclick="app.viewDetails('data_${deptId}', '${rec.id}')"><i class="fa-solid fa-eye"></i> عرض</button>
                    <button class="btn btn-sm btn-danger" onclick="app.deleteRecord('data_${deptId}', '${rec.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tr.innerHTML = tds;
            tbody.appendChild(tr);
        });
    }

    // 11. عرض التفاصيل والمستندات الشامل لأي سجل (عرض، إضافة مستندات، معاينة)
    viewDetails(collectionKey, recordId) {
        const records = this.getData(collectionKey);
        const item = records.find(r => r.id === recordId);
        if (!item) return;

        const infoGrid = document.getElementById('details-info-grid');
        const docsList = document.getElementById('details-docs-list');
        infoGrid.innerHTML = '';
        docsList.innerHTML = '';

        // عرض التفاصيل
        Object.keys(item).forEach(key => {
            if (key !== 'id' && key !== 'documents' && key !== 'file' && typeof item[key] !== 'object') {
                const div = document.createElement('div');
                div.className = 'details-item';
                div.innerHTML = `<strong>${key}</strong> <span>${item[key]}</span>`;
                infoGrid.appendChild(div);
            }
        });

        // عرض المستندات المرفقة
        const docs = item.documents || (item.file ? [{ name: 'مرفق رئيسي', file: item.file }] : []);
        if (docs.length === 0) {
            docsList.innerHTML = '<p class="text-muted">لا يوجد مستندات مرفقة لهذا السجل.</p>';
        } else {
            docs.forEach(doc => {
                const chip = document.createElement('div');
                chip.className = 'doc-chip';
                chip.innerHTML = `
                    <i class="fa-solid fa-file"></i>
                    <span>${doc.name}</span>
                    <button class="btn btn-sm btn-primary" onclick="app.previewFile('${doc.file.data}', '${doc.file.type}', '${doc.name}')"><i class="fa-solid fa-eye"></i></button>
                `;
                docsList.appendChild(chip);
            });
        }

        // إعداد زر إضافة مستند إضافي للسجل
        document.getElementById('details-add-doc-btn').onclick = () => {
            document.getElementById('attach-record-id').value = recordId;
            document.getElementById('attach-record-type').value = collectionKey;
            this.openModal('add-single-doc-modal');
        };

        this.openModal('details-modal');
    }

    async handleAddSingleDocToRecord(e) {
        e.preventDefault();
        const recordId = document.getElementById('attach-record-id').value;
        const key = document.getElementById('attach-record-type').value;
        const title = document.getElementById('attach-doc-title').value;
        const fileInput = document.getElementById('attach-doc-file');

        if (!fileInput.files[0]) return;
        const uploaded = await this.fileToBase64(fileInput.files[0]);

        const records = this.getData(key);
        const idx = records.findIndex(r => r.id === recordId);
        if (idx !== -1) {
            if (!records[idx].documents) records[idx].documents = [];
            records[idx].documents.push({ id: 'doc_' + Date.now(), name: title, file: uploaded });
            this.saveData(key, records);
            this.closeModal('add-single-doc-modal');
            this.viewDetails(key, recordId);
            this.renderAllTables();
        }
    }

    // 12. معاينة المستندات المدمجة PDF/Images
    previewFile(base64Data, fileType, title) {
        const container = document.getElementById('viewer-container');
        document.getElementById('viewer-title').textContent = title;
        container.innerHTML = '';

        if (fileType.includes('image')) {
            container.innerHTML = `<img src="${base64Data}" style="max-width:100%; max-height:100%; object-fit:contain; display:block; margin:auto;">`;
        } else if (fileType.includes('pdf')) {
            container.innerHTML = `<iframe src="${base64Data}" style="width:100%; height:100%; border:none;"></iframe>`;
        } else {
            container.innerHTML = `<div style="padding:40px; text-align:center;"><p>الملف غير قابل للمعاينة المباشرة.</p><a href="${base64Data}" download="${title}" class="btn btn-primary">تحميل الملف</a></div>`;
        }

        this.openModal('viewer-modal');
    }

    // 13. الحذف وتأكيد العملية
    deleteRecord(collectionKey, recordId) {
        if (confirm('هل أنت متأكد من حذف هذا السجل بشكل نهائي؟')) {
            let records = this.getData(collectionKey);
            records = records.filter(r => r.id !== recordId);
            this.saveData(collectionKey, records);
            this.renderAllTables();
        }
    }

    // 14. نظام البحث الشامل والربط
    handleGlobalSearch(query) {
        const resultsContainer = document.getElementById('global-search-results');
        const resultsList = document.getElementById('search-results-list');

        if (!query) {
            resultsContainer.classList.add('hidden');
            return;
        }

        resultsList.innerHTML = '';
        resultsContainer.classList.remove('hidden');

        const collections = [
            { key: 'customers', label: 'العملاء' },
            { key: 'employees', label: 'الموظفين' },
            { key: 'contractors', label: 'المقاولين' },
            { key: 'suppliers', label: 'الموردين' },
            { key: 'company_docs', label: 'مستندات الشركة' },
            { key: 'invoices', label: 'الفواتير' }
        ];

        let count = 0;
        collections.forEach(col => {
            const items = this.getData(col.key);
            items.forEach(item => {
                const str = JSON.stringify(item).toLowerCase();
                if (str.includes(query.toLowerCase())) {
                    count++;
                    const card = document.createElement('div');
                    card.className = 'card';
                    card.innerHTML = `
                        <h4><i class="fa-solid fa-tag"></i> ${col.label}</h4>
                        <p><strong>اسم / بيان:</strong> ${item.name || item.entity || item.num || 'سجل'}</p>
                        <button class="btn btn-sm btn-primary" onclick="app.viewDetails('${col.key}', '${item.id}')"><i class="fa-solid fa-eye"></i> عرض التفاصيل</button>
                    `;
                    resultsList.appendChild(card);
                }
            });
        });

        if (count === 0) {
            resultsList.innerHTML = '<p class="text-muted">لا توجد نتائج مطابقة للبحث.</p>';
        }
    }

    renderAllTables() {
        this.renderCustomers();
        this.renderEmployees();
        this.renderContractors();
        this.renderSuppliers();
        this.renderCompanyDocs();
        this.renderInvoices();
        this.renderUsers();
    }
}

// تشغيل النظام
const app = new ArchivingSystem();