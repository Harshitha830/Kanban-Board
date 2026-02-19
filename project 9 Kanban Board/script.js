let tasks = JSON.parse(localStorage.getItem('kanban-tasks')) || [];
let editingTaskId = null;

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing app');
    
    // Set minimum date for due date input
    const today = new Date().toISOString().split('T')[0];
    const dueDateInput = document.getElementById('taskDueDate');
    if (dueDateInput) {
        dueDateInput.setAttribute('min', today);
    }
    
    // Setup event listeners
    setupEventListeners();
    
    // Check for overdue tasks on load
    checkAndUpdateOverdueTasks();
    
    // Initial render
    renderTasks();
    updateProgress();
    
    // Check for overdue tasks every hour
    setInterval(checkAndUpdateOverdueTasks, 3600000);
});

function setupEventListeners() {
    // Add task button
    const addTaskBtn = document.getElementById('addTaskBtn');
    if (addTaskBtn) {
        addTaskBtn.onclick = () => openModal();
    }
    
    // Close modal button
    const closeBtn = document.querySelector('.close');
    if (closeBtn) {
        closeBtn.onclick = closeModal;
    }
    
    // Form submission
    const taskForm = document.getElementById('taskForm');
    if (taskForm) {
        taskForm.onsubmit = function(e) {
            e.preventDefault();
            saveTask();
        };
    }
    
    // Search and filter
    const searchBar = document.getElementById('searchBar');
    if (searchBar) {
        searchBar.oninput = renderTasks;
    }
    
    const filterPriority = document.getElementById('filterPriority');
    if (filterPriority) {
        filterPriority.onchange = renderTasks;
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('taskModal');
    if (modal) {
        window.onclick = function(e) {
            if (e.target === modal) {
                closeModal();
            }
        };
    }
}

function openModal(task = null) {
    console.log('Opening modal', task);
    const modal = document.getElementById('taskModal');
    const taskForm = document.getElementById('taskForm');
    
    if (!modal || !taskForm) {
        console.error('Modal or form not found');
        return;
    }
    
    modal.style.display = 'block';
    taskForm.reset();
    
    if (task) {
        document.getElementById('modalTitle').textContent = 'Edit Task';
        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('taskDescription').value = task.description || '';
        document.getElementById('taskPriority').value = task.priority || 'low';
        document.getElementById('taskDueDate').value = task.dueDate || '';
        document.getElementById('taskAssignedTo').value = task.assignedTo || '';
        editingTaskId = task.id;
    } else {
        document.getElementById('modalTitle').textContent = 'Add New Task';
        editingTaskId = null;
    }
    
    // Focus on title input
    setTimeout(() => {
        const titleInput = document.getElementById('taskTitle');
        if (titleInput) titleInput.focus();
    }, 100);
}

function closeModal() {
    console.log('Closing modal');
    const modal = document.getElementById('taskModal');
    const taskForm = document.getElementById('taskForm');
    
    if (modal) modal.style.display = 'none';
    if (taskForm) taskForm.reset();
    editingTaskId = null;
}

function saveTask() {
    console.log('Saving task...');
    
    const titleInput = document.getElementById('taskTitle');
    const title = titleInput ? titleInput.value.trim() : '';
    
    if (!title) {
        alert('Please enter a task title');
        if (titleInput) titleInput.focus();
        return;
    }
    
    const task = {
        id: editingTaskId || Date.now(),
        title: title,
        description: document.getElementById('taskDescription').value.trim(),
        priority: document.getElementById('taskPriority').value,
        dueDate: document.getElementById('taskDueDate').value,
        assignedTo: document.getElementById('taskAssignedTo').value.trim(),
        status: editingTaskId ? (tasks.find(t => t.id === editingTaskId)?.status || 'todo') : 'todo',
        createdDate: editingTaskId ? (tasks.find(t => t.id === editingTaskId)?.createdDate || new Date().toLocaleDateString()) : new Date().toLocaleDateString(),
        completedDate: null
    };
    
    console.log('Task object:', task);
    
    if (editingTaskId) {
        tasks = tasks.map(t => t.id === editingTaskId ? task : t);
        console.log('Updated existing task');
    } else {
        tasks.push(task);
        console.log('Added new task');
    }
    
    // Save to localStorage
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
    console.log('Saved to localStorage, total tasks:', tasks.length);
    
    closeModal();
    renderTasks();
    updateProgress();
}

function deleteTask(id) {
    if (confirm('Are you sure you want to delete this task?')) {
        tasks = tasks.filter(t => t.id !== id);
        localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
        renderTasks();
        updateProgress();
    }
}

function renderTasks() {
    console.log('Rendering tasks, total:', tasks.length);
    
    const searchBar = document.getElementById('searchBar');
    const filterPriority = document.getElementById('filterPriority');
    
    const search = searchBar ? searchBar.value.toLowerCase() : '';
    const filter = filterPriority ? filterPriority.value : 'all';
    
    let filteredTasks = tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(search) || 
                            (task.description && task.description.toLowerCase().includes(search));
        const matchesFilter = filter === 'all' || task.priority === filter;
        return matchesSearch && matchesFilter;
    });
    
    // Render each column
    ['todo', 'inprogress', 'done'].forEach(status => {
        const list = document.getElementById(`${status}List`);
        const countElement = document.getElementById(`${status}Count`);
        
        if (!list) {
            console.error(`List element not found: ${status}List`);
            return;
        }
        
        const statusTasks = filteredTasks.filter(t => t.status === status);
        console.log(`${status} tasks:`, statusTasks.length);
        
        list.innerHTML = '';
        
        statusTasks.forEach(task => {
            const taskCard = createTaskCard(task);
            list.appendChild(taskCard);
        });
        
        if (countElement) {
            countElement.textContent = statusTasks.length;
        }
    });
    
    setupDragAndDrop();
}

function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card ${task.priority}`;
    card.draggable = true;
    card.dataset.id = task.id;
    
    const isOverdue = isTaskOverdue(task);
    const isCompleted = task.completed || task.status === 'done';
    const isEarlyCompletion = isTaskCompletedEarly(task);
    
    if (isOverdue) card.classList.add('overdue');
    if (isCompleted) card.classList.add('completed');
    
    card.innerHTML = `
        ${isOverdue ? '<div class="overdue-badge">OVERDUE</div>' : ''}
        <div class="task-header">
            <div class="task-checkbox">
                <input type="checkbox" ${isCompleted ? 'checked' : ''} onchange="toggleTaskComplete(${task.id})">
            </div>
            <div class="task-title ${isCompleted ? 'completed-text' : ''}">${task.title}</div>
            <div class="task-actions">
                <button onclick="editTask(${task.id})">✏️</button>
                ${isOverdue ? `<button onclick="extendDueDate(${task.id})" title="Extend by 7 days">📅+</button>` : ''}
                <button onclick="deleteTask(${task.id})">🗑️</button>
            </div>
        </div>
        ${task.description ? `<div class="task-description ${isCompleted ? 'completed-text' : ''}">${task.description}</div>` : ''}
        <div class="task-meta">
            <span class="priority-badge ${task.priority}">${task.priority.toUpperCase()}</span>
            ${task.dueDate ? `<span ${isOverdue ? 'style="color: #f44336; font-weight: bold;"' : ''}>📅 ${task.dueDate}</span>` : ''}
            ${task.assignedTo ? `<span>👤 ${task.assignedTo}</span>` : ''}
            <span>📆 ${task.createdDate}</span>
            ${isCompleted ? `<span style="color: #4caf50; font-weight: bold;">✅ COMPLETED ${task.completedDate ? `(${task.completedDate})` : ''}</span>` : ''}
            ${isEarlyCompletion ? '<span class="early-completion-badge">🎆 EARLY</span>' : ''}
        </div>
    `;
    
    return card;
}

function editTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        openModal(task);
    }
}

function updateProgress() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed || t.status === 'done').length;
    const pending = tasks.filter(t => !t.completed && t.status !== 'done').length;
    const overdue = getOverdueTasks().length;
    const earlyCompletions = getEarlyCompletions().length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    // Update progress bar
    const progressText = document.getElementById('progressText');
    const progressFill = document.getElementById('progressFill');
    
    if (progressText) progressText.textContent = `Progress: ${percentage}% (${completed}/${total})`;
    if (progressFill) progressFill.style.width = `${percentage}%`;
    
    // Update statistics
    const elements = {
        totalTasks: total,
        completedTasks: completed,
        pendingTasks: pending,
        overdueTasks: overdue,
        earlyCompletions: earlyCompletions
    };
    
    Object.keys(elements).forEach(key => {
        const element = document.getElementById(key);
        if (element) element.textContent = elements[key];
    });
    
    // Show completion message
    if (total > 0 && completed === total) {
        showCompletionMessage();
    }
}

function getOverdueTasks() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return tasks.filter(task => {
        if (!task.dueDate || task.completed || task.status === 'done') return false;
        const dueDate = new Date(task.dueDate);
        return dueDate < today;
    });
}

function getEarlyCompletions() {
    return tasks.filter(task => {
        if ((!task.completed && task.status !== 'done') || !task.dueDate || !task.completedDate) return false;
        
        const dueDate = new Date(task.dueDate);
        const completedDate = new Date(task.completedDate);
        
        return completedDate <= dueDate;
    });
}

function isTaskOverdue(task) {
    if (!task.dueDate || task.completed || task.status === 'done') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(task.dueDate);
    return dueDate < today;
}

function isTaskCompletedEarly(task) {
    if ((!task.completed && task.status !== 'done') || !task.dueDate || !task.completedDate) return false;
    
    const dueDate = new Date(task.dueDate);
    const completedDate = new Date(task.completedDate);
    
    return completedDate <= dueDate;
}

function showCompletionMessage() {
    if (!document.getElementById('completionMessage')) {
        const message = document.createElement('div');
        message.id = 'completionMessage';
        message.innerHTML = '🎉 Congratulations! All tasks completed!';
        message.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4caf50;
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 1001;
            animation: slideIn 0.5s ease;
        `;
        document.body.appendChild(message);
        
        setTimeout(() => {
            message.remove();
        }, 5000);
    }
}

function checkAndUpdateOverdueTasks() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let updated = false;
    
    tasks = tasks.map(task => {
        if (task.dueDate && task.status !== 'done') {
            const dueDate = new Date(task.dueDate);
            const wasOverdue = task.isOverdue || false;
            const isNowOverdue = dueDate < today;
            
            if (isNowOverdue && !wasOverdue) {
                updated = true;
                return { ...task, isOverdue: true };
            }
        }
        return task;
    });
    
    if (updated) {
        localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
        renderTasks();
        updateProgress();
    }
}

function toggleTaskComplete(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    if (task.completed || task.status === 'done') {
        // Uncheck - move back to todo
        task.completed = false;
        task.status = 'todo';
        task.completedDate = null;
    } else {
        // Check - move to done
        task.completed = true;
        task.status = 'done';
        task.completedDate = new Date().toLocaleDateString();
    }
    
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
    renderTasks();
    updateProgress();
}

function toggleComplete(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    if (task.status === 'done') {
        task.status = 'todo';
        task.completedDate = null;
    } else {
        task.status = 'done';
        task.completedDate = new Date().toLocaleDateString();
    }
    
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
    renderTasks();
    updateProgress();
}

function extendDueDate(taskId, days = 7) {
    const task = tasks.find(t => t.id === taskId);
    if (task && task.dueDate) {
        const newDueDate = new Date(task.dueDate);
        newDueDate.setDate(newDueDate.getDate() + days);
        
        tasks = tasks.map(t => 
            t.id === taskId 
                ? { ...t, dueDate: newDueDate.toISOString().split('T')[0], isOverdue: false }
                : t
        );
        
        localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
        renderTasks();
        updateProgress();
    }
}

function setupDragAndDrop() {
    const cards = document.querySelectorAll('.task-card');
    const lists = document.querySelectorAll('.task-list');

    cards.forEach(card => {
        card.ondragstart = function(e) {
            card.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/html', card.innerHTML);
        };

        card.ondragend = function() {
            card.classList.remove('dragging');
        };
    });

    lists.forEach(list => {
        list.ondragover = function(e) {
            e.preventDefault();
            const dragging = document.querySelector('.dragging');
            if (dragging) {
                list.appendChild(dragging);
            }
        };

        list.ondrop = function(e) {
            e.preventDefault();
            const dragging = document.querySelector('.dragging');
            if (dragging) {
                const taskId = parseInt(dragging.dataset.id);
                const newStatus = list.id.replace('List', '');
                
                tasks = tasks.map(t => {
                    if (t.id === taskId) {
                        return {
                            ...t, 
                            status: newStatus, 
                            completedDate: newStatus === 'done' ? new Date().toLocaleDateString() : null
                        };
                    }
                    return t;
                });
                
                localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
                renderTasks();
                updateProgress();
            }
        };
    });
}