// 1. تعريف واجهة البيانات للتاسك
interface Task {
    id: string;
    title: string;
    description: string;
    priority: 'Low' | 'Medium' | 'High';
    dueDate: string;
    status: 'todo' | 'inprogress' | 'completed';
}

// 2. جلب البيانات الأوّلية من الـ LocalStorage
let allTasks: Task[] = JSON.parse(localStorage.getItem('kanban-tasks') || '[]');
let currentEditingTaskId: string | null = null;

// دالة مساعدة لتنسيق التاريخ (مثال: Jun 24)
function formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// دالة مساعدة لتحديد كلاس الـ Priority
function getPriorityClass(priority: string): string {
    if (priority === 'High') return 'badge-priority-high';
    if (priority === 'Medium') return 'badge-priority-medium';
    return 'badge-priority-low';
}

// دالة ذكية لإظهار إشعار النجاح فوق في الجنب 🎉
function showToast(message: string): void {
    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>${message}</span>`;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 50);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// دالة لتعطيل التواريخ السابقة في الـ Inputs (اليوم فصاعداً)
function disablePastDates(): void {
    const addDateInput = document.getElementById('taskDate') as HTMLInputElement;
    const editDateInput = document.getElementById('editTaskDate') as HTMLInputElement;
    
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const minDate = `${yyyy}-${mm}-${dd}`;
    
    if (addDateInput) addDateInput.min = minDate;
    if (editDateInput) editDateInput.min = minDate;
}

// 3. دالة العرض الأساسية ورسم الكروت ديناميكياً
function renderTasks(): void {
    const todoTasks = allTasks.filter(t => t.status === 'todo');
    const inprogressTasks = allTasks.filter(t => t.status === 'inprogress');
    const completedTasks = allTasks.filter(t => t.status === 'completed');

    if (todoCountSpan) todoCountSpan.innerText = todoTasks.length.toString();
    if (inprogressCountSpan) inprogressCountSpan.innerText = inprogressTasks.length.toString();
    if (completedCountSpan) completedCountSpan.innerText = completedTasks.length.toString();

    if (todoEmptyState) todoEmptyState.style.display = todoTasks.length === 0 ? 'block' : 'none';
    if (inprogressEmptyState) inprogressEmptyState.style.display = inprogressTasks.length === 0 ? 'block' : 'none';
    if (completedEmptyState) completedEmptyState.style.display = completedTasks.length === 0 ? 'block' : 'none';

    todoContainer.querySelectorAll('.inner-task-card').forEach(card => card.remove());
    if (inprogressContainer) inprogressContainer.querySelectorAll('.inner-task-card').forEach(card => card.remove());
    if (completedContainer) completedContainer.querySelectorAll('.inner-task-card').forEach(card => card.remove());

    allTasks.forEach(task => {
        const taskCard = document.createElement('div');
        taskCard.className = 'inner-task-card task-item p-3 mb-3 text-start';
        taskCard.setAttribute('data-id', task.id);
        
        let bottomButtons = '';
        let idIconColorClass = 'opacity-25';
        let doneBadgeHtml = '';
        
        // ميزة اختفاء الـ Due Soon الذكي لو مفيش تاريخ أصلاً أو التاسك خلصت
        let dueSoonBadgeHtml = (task.dueDate && task.status !== 'completed') 
            ? '<span class="task-badge badge-due-soon">DUE SOON</span>' 
            : '';
        let titleClass = '';

        if (task.status === 'todo') {
            bottomButtons = `
                <button class="btn btn-task-start btn-start-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-play fa-xs"></i> Start
                </button>
                <button class="btn btn-task-complete btn-complete-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-check fa-xs"></i> Complete
                </button>
            `;
        } else if (task.status === 'inprogress') {
            idIconColorClass = 'text-warning'; //
            bottomButtons = `
                <button class="btn btn-task-todo btn-todo-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-rotate-left fa-xs"></i> To Do
                </button>
                <button class="btn btn-task-complete btn-complete-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-check fa-xs"></i> Complete
                </button>
            `;
        } else if (task.status === 'completed') {
            idIconColorClass = 'text-success'; //
            titleClass = 'task-completed-title';
            doneBadgeHtml = `
                <span class="task-badge" style="background-color: #D1FAE5; color: #065F46;">
                    <i class="fa-solid fa-check fa-xs me-1"></i> DONE
                </span>
            `; //
            bottomButtons = `
                <button class="btn btn-task-todo btn-todo-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-rotate-left fa-xs"></i> To Do
                </button>
                <button class="btn btn-task-start btn-start-trigger flex-grow-2 d-flex align-items-center justify-content-center gap-1 py-2">
                    <i class="fa-solid fa-play fa-xs"></i> Start
                </button>
            `; //
        }

        // 🔥 التحكم بإخفاء صف التاريخ بالكامل لو مفيش تاريخ مدخل
        let dateHtml = '';
        if (task.dueDate && task.dueDate.trim() !== '') {
            dateHtml = `<span><i class="fa-solid fa-calendar-days me-1 text-orange"></i> ${formatDate(task.dueDate)}</span>`;
        }

        taskCard.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
                <div class="task-id d-flex align-items-center">
                    <i class="fa-solid fa-circle fa-2xs me-2 ${idIconColorClass}"></i> ${task.id}
                </div>
                <div class="task-actions d-flex gap-2">
                    <button class="btn-action edit-btn" title="Edit Task"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn-action delete-btn" title="Delete Task"><i class="fa-regular fa-trash-can"></i></button>
                </div>
            </div>
            
            <h5 class="task-title mb-1 ${titleClass}">${task.title}</h5>
            <p class="task-desc mb-3">${task.description || 'No description provided.'}</p>
            
            <div class="d-flex gap-2 mb-3">
                <span class="task-badge ${getPriorityClass(task.priority)}">
                    <i class="fa-solid fa-circle fa-2xs me-1"></i> ${task.priority.toUpperCase()}
                </span>
                ${doneBadgeHtml}
                ${dueSoonBadgeHtml}
            </div>
            
            <div class="task-meta d-flex gap-3 mb-3">
                ${dateHtml}
                <span><i class="fa-regular fa-clock me-1"></i> Just now</span>
            </div>
            
            <hr class="task-divider my-2">
            <div class="d-flex gap-2 mt-2">
                ${bottomButtons}
            </div>
        `;
        
        if (task.status === 'todo') {
            todoContainer.appendChild(taskCard);
        } else if (task.status === 'inprogress' && inprogressContainer) {
            inprogressContainer.appendChild(taskCard);
        } else if (task.status === 'completed' && completedContainer) {
            completedContainer.appendChild(taskCard);
        }
    });
}

// 4. جلب عناصر الـ DOM
const taskForm = document.getElementById('taskForm') as HTMLFormElement;
const editTaskForm = document.getElementById('editTaskForm') as HTMLFormElement;

const todoContainer = document.getElementById('todo-tasks-container') as HTMLDivElement;
const inprogressContainer = document.getElementById('inprogress-tasks-container') as HTMLDivElement;
const completedContainer = document.getElementById('completed-tasks-container') as HTMLDivElement;

const todoCountSpan = document.getElementById('todo-count') as HTMLSpanElement;
const inprogressCountSpan = document.getElementById('inprogress-count') as HTMLSpanElement;
const completedCountSpan = document.getElementById('completed-count') as HTMLSpanElement;

const todoEmptyState = document.getElementById('todo-empty-state') as HTMLDivElement;
const inprogressEmptyState = document.getElementById('inprogress-empty-state') as HTMLDivElement;
const completedEmptyState = document.getElementById('completed-empty-state') as HTMLDivElement;

// 5. حدث إضافة تاسك جديدة + فحص الخطأ
taskForm.addEventListener('submit', (e: Event) => {
    e.preventDefault();

    const titleInput = document.getElementById('taskTitle') as HTMLInputElement;
    const prioritySelect = document.getElementById('taskPriority') as HTMLSelectElement;
    const dateInput = document.getElementById('taskDate') as HTMLInputElement;
    const descInput = document.getElementById('taskDescription') as HTMLTextAreaElement;
    const titleError = document.getElementById('titleError') as HTMLDivElement;

    if (!titleInput.value.trim()) {
        titleInput.classList.add('is-invalid-custom'); // حدود حمراء
        if (titleError) titleError.style.display = 'block'; // نص الخطأ
        return;
    } else {
        titleInput.classList.remove('is-invalid-custom');
        if (titleError) titleError.style.display = 'none';
    }

    const newTask: Task = {
        id: '', 
        title: titleInput.value,
        priority: prioritySelect.value as 'Low' | 'Medium' | 'High',
        dueDate: dateInput.value,
        description: descInput.value,
        status: 'todo'
    };

    allTasks.push(newTask);
    saveAndRender();
    
    showToast('Task added successfully!'); // إشعار عند الإضافة
    
    taskForm.reset();
    const closeButton = document.querySelector('#createTaskModal .btn-close') as HTMLButtonElement;
    if (closeButton) closeButton.click();
});

// تنظيف الخطأ بمجرد أن يبدأ المستخدم بالكتابة
const titleInputEl = document.getElementById('taskTitle') as HTMLInputElement;
if (titleInputEl) {
    titleInputEl.addEventListener('input', () => {
        const titleError = document.getElementById('titleError') as HTMLDivElement;
        if (titleInputEl.value.trim()) {
            titleInputEl.classList.remove('is-invalid-custom');
            if (titleError) titleError.style.display = 'none';
        }
    });
}

// 6. حدث حفظ التعديلات الـ Edit
if (editTaskForm) {
    editTaskForm.addEventListener('submit', (e: Event) => {
        e.preventDefault();

        if (currentEditingTaskId) {
            const task = allTasks.find(t => t.id === currentEditingTaskId);
            const editTitleInput = document.getElementById('editTaskTitle') as HTMLInputElement;
            const editTitleError = document.getElementById('editTitleError') as HTMLDivElement;

            // فحص الخطأ أيضاً في مودال التعديل
            if (!editTitleInput.value.trim()) {
                editTitleInput.classList.add('is-invalid-custom');
                if (editTitleError) editTitleError.style.display = 'block';
                return;
            }

            if (task) {
                const editPrioritySelect = document.getElementById('editTaskPriority') as HTMLSelectElement;
                const editDateInput = document.getElementById('editTaskDate') as HTMLInputElement;
                const editDescInput = document.getElementById('editTaskDescription') as HTMLTextAreaElement;

                task.title = editTitleInput.value;
                task.priority = editPrioritySelect.value as 'Low' | 'Medium' | 'High';
                task.dueDate = editDateInput.value;
                task.description = editDescInput.value;

                saveAndRender();
                showToast('Task updated successfully!'); // إشعار عند التعديل

                const closeButton = document.querySelector('#editTaskModal .btn-close') as HTMLButtonElement;
                if (closeButton) closeButton.click();
                
                currentEditingTaskId = null;
            }
        }
    });
}

// دالة الحفظ المركزية مع إعادة حساب الترقيم تصاعدياً تلقائياً
function saveAndRender() {
    allTasks.forEach((task, index) => {
        task.id = `#${(index + 1).toString().padStart(3, '0')}`;
    });
    localStorage.setItem('kanban-tasks', JSON.stringify(allTasks));
    renderTasks();
}

// 7. الـ Event Delegation المركزي لأزرار التحكم (صامت وبدون إشعارات للحذف والنقل)
document.addEventListener('click', (e: Event) => {
    const target = e.target as HTMLElement;
    
    const triggerStart = target.classList.contains('btn-start-trigger') || target.closest('.btn-start-trigger');
    const triggerTodo = target.classList.contains('btn-todo-trigger') || target.closest('.btn-todo-trigger');
    const triggerComplete = target.classList.contains('btn-complete-trigger') || target.closest('.btn-complete-trigger');
    const triggerDelete = target.classList.contains('delete-btn') || target.closest('.delete-btn');
    const triggerEdit = target.classList.contains('edit-btn') || target.closest('.edit-btn');

    // أزرار التنقل
    if (triggerStart || triggerTodo || triggerComplete) {
        const card = target.closest('.task-item') as HTMLElement;
        const taskId = card?.getAttribute('data-id');
        const task = allTasks.find(t => t.id === taskId);
        
        if (task) {
            if (triggerStart) task.status = 'inprogress';
            if (triggerTodo) task.status = 'todo';
            if (triggerComplete) task.status = 'completed';
            saveAndRender();
        }
    }

    // زر الحذف
    if (triggerDelete) {
        const card = target.closest('.task-item') as HTMLElement;
        const taskId = card?.getAttribute('data-id');
        
        if (taskId) {
            allTasks = allTasks.filter(t => t.id !== taskId);
            saveAndRender();
        }
    }

    // زر فتح التعديل وملء الـ Modal الحقيقي بالبيانات المخزنة
    if (triggerEdit) {
        const card = target.closest('.task-item') as HTMLElement;
        const taskId = card?.getAttribute('data-id');
        const task = allTasks.find(t => t.id === taskId);
        
        if (task && taskId) {
            currentEditingTaskId = task.id;

            const editTitleInput = document.getElementById('editTaskTitle') as HTMLInputElement;
            const editPrioritySelect = document.getElementById('editTaskPriority') as HTMLSelectElement;
            const editDateInput = document.getElementById('editTaskDate') as HTMLInputElement;
            const editDescInput = document.getElementById('editTaskDescription') as HTMLTextAreaElement;
            const editTitleError = document.getElementById('editTitleError') as HTMLDivElement;

            // تصفير شكل الخطأ إن وجد من زيارة سابقة
            if (editTitleInput) editTitleInput.classList.remove('is-invalid-custom');
            if (editTitleError) editTitleError.style.display = 'none';

            // ملء الحقول
            if (editTitleInput) editTitleInput.value = task.title;
            if (editPrioritySelect) editPrioritySelect.value = task.priority;
            if (editDateInput) editDateInput.value = task.dueDate;
            if (editDescInput) editDescInput.value = task.description;

            // فتح المودال برمجياً عبر بووتستراب
            // @ts-ignore
            const editModalEl = document.getElementById('editTaskModal');
            // @ts-ignore
            if (editModalEl && typeof bootstrap !== 'undefined') {
                // @ts-ignore
                const modalInstance = bootstrap.Modal.getOrCreateInstance(editModalEl);
                modalInstance.show();
            }
        }
    }
});

// تشغيل الفحوصات والوظائف عند تحميل الصفحة لأول مرة
disablePastDates();
saveAndRender();