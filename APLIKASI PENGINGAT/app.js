
const app = {
    tasks: [],

    init() {
        this.cacheDOM();
        this.bindEvents();
        this.loadTasks();
        this.requestNotificationPermission();

        // Update countdowns every minute
        setInterval(() => this.renderTasks(), 60000);
    },

    cacheDOM() {
        this.taskList = document.getElementById('task-list');
        this.emptyState = document.getElementById('empty-state');
        this.fabAdd = document.getElementById('fab-add');
        this.modalContainer = document.getElementById('modal-container');
        this.closeModalBtn = document.getElementById('close-modal');
        this.taskForm = document.getElementById('task-form');

        // Form inputs
        this.inputs = {
            title: document.getElementById('title'),
            description: document.getElementById('description'),
            date: document.getElementById('date'),
            time: document.getElementById('time'),
            reminder: document.getElementById('reminder')
        };
    },

    bindEvents() {
        this.fabAdd.addEventListener('click', () => this.toggleModal(true));
        this.closeModalBtn.addEventListener('click', () => this.toggleModal(false));
        this.modalContainer.addEventListener('click', (e) => {
            if (e.target === this.modalContainer) this.toggleModal(false);
        });
        this.taskForm.addEventListener('submit', (e) => this.handleSubmit(e));
    },

    loadTasks() {
        const stored = localStorage.getItem('schedule_tasks');
        if (stored) {
            this.tasks = JSON.parse(stored);
            this.reschedulePendingNotifications();
        }
        this.renderTasks();
    },

    saveTasks() {
        localStorage.setItem('schedule_tasks', JSON.stringify(this.tasks));
        this.renderTasks();
    },

    toggleModal(show) {
        if (show) {
            this.modalContainer.classList.remove('hidden');
            // Set default date/time to now
            const now = new Date();
            this.inputs.date.valueAsDate = now;
            this.inputs.time.value = now.toTimeString().substring(0, 5);
        } else {
            this.modalContainer.classList.add('hidden');
            this.taskForm.reset();
        }
    },

    requestNotificationPermission() {
        if (!("Notification" in window)) {
            alert("This browser does not support desktop notification");
        } else if (Notification.permission !== "denied") {
            Notification.requestPermission();
        }
    },

    handleSubmit(e) {
        e.preventDefault();

        const title = this.inputs.title.value;
        const desc = this.inputs.description.value;
        const dateStr = this.inputs.date.value;
        const timeStr = this.inputs.time.value;
        const offsetMinutes = parseInt(this.inputs.reminder.value);

        const targetDateTime = new Date(`${dateStr}T${timeStr}`);

        const newTask = {
            id: Date.now(),
            title,
            description: desc,
            targetDisplay: targetDateTime.toISOString(), // For display
            targetTimestamp: targetDateTime.getTime(),   // For sorting/logic
            reminderOffset: offsetMinutes,
            notified: false
        };

        this.tasks.push(newTask);
        this.saveTasks();
        this.scheduleNotification(newTask);
        this.toggleModal(false);
    },

    deleteTask(id) {
        if (confirm('Delete this task?')) {
            this.tasks = this.tasks.filter(t => t.id !== id);
            this.saveTasks();
        }
    },

    renderTasks() {
        if (this.tasks.length === 0) {
            this.taskList.innerHTML = '';
            this.taskList.appendChild(this.emptyState);
            this.emptyState.style.display = 'block';
            return;
        }

        this.emptyState.style.display = 'none';

        // Sort by closest date
        const sortedTasks = [...this.tasks].sort((a, b) => a.targetTimestamp - b.targetTimestamp);

        this.taskList.innerHTML = sortedTasks.map(task => {
            const timeLeft = this.getTimeLeft(task.targetTimestamp);
            const dateObj = new Date(task.targetTimestamp);
            const dateStr = dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            const timeStr = dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

            return `
            <div class="task-card">
                <div class="card-header">
                    <h3 class="task-title">${this.escapeHtml(task.title)}</h3>
                    <button class="delete-btn" onclick="app.deleteTask(${task.id})">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
                <p class="task-desc">${this.escapeHtml(task.description || 'No description')}</p>
                <div class="card-footer">
                    <div class="date-badge">
                        <i class="fa-regular fa-clock"></i>
                        <span>${dateStr} at ${timeStr}</span>
                    </div>
                    <div class="countdown">${timeLeft}</div>
                </div>
            </div>
            `;
        }).join('');
    },

    getTimeLeft(target) {
        const diff = target - Date.now();
        if (diff <= 0) return "Event passed";

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

        if (days > 0) return `${days}d ${hours}h left`;
        if (hours > 0) return `${hours}h left`;
        return `${Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))}m left`;
    },

    scheduleNotification(task) {
        const triggerTime = task.targetTimestamp - (task.reminderOffset * 60 * 1000);
        const now = Date.now();
        const delay = triggerTime - now;

        if (delay > 0) {
            console.log(`Notification scheduled for ${task.title} in ${delay / 1000} seconds`);
            setTimeout(() => {
                this.showNotification(task);
            }, delay);
        }
    },

    reschedulePendingNotifications() {
        this.tasks.forEach(task => {
            if (!task.notified) {
                this.scheduleNotification(task);
            }
        });
    },

    showNotification(task) {
        if (Notification.permission === "granted") {
            const notif = new Notification("Schedule Reminder", {
                body: `Upcoming: ${task.title} is starting in ${task.reminderOffset === 0 ? 'now' : this.formatOffset(task.reminderOffset)}!`,
                icon: "https://cdn-icons-png.flaticon.com/512/2693/2693507.png"
            });

            // Mark as notified so we don't spam if complex logic was added
            // (In this simple version, we just fire and forget)
        }
    },

    formatOffset(minutes) {
        if (minutes === 0) return 'now';
        if (minutes === 1440) return '1 day';
        if (minutes === 2880) return '2 days';
        return `${minutes} minutes`;
    },

    escapeHtml(text) {
        if (!text) return text;
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
};

// Initialize after DOM load
document.addEventListener('DOMContentLoaded', () => app.init());
// Expose for inline onclick handlers
window.app = app;
