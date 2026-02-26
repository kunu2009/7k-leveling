const storageKey = "seven-k-productivity";

const state = loadState();
const tabs = document.querySelectorAll(".tab");
const scheduleList = document.getElementById("scheduleList");
const taskList = document.getElementById("taskList");
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskXp = document.getElementById("taskXp");
const weekStrip = document.getElementById("weekStrip");
const screenTitle = document.getElementById("screenTitle");
const sidebarDays = document.querySelectorAll(".sidebar .day");

const levelValue = document.getElementById("levelValue");
const xpValue = document.getElementById("xpValue");
const streakValue = document.getElementById("streakValue");
const xpBar = document.getElementById("xpBar");
const goalsChart = document.getElementById("goalsChart");
const goalsSummary = document.getElementById("goalsSummary");

let deferredPrompt;
const installBtn = document.getElementById("installBtn");

const defaultSchedule = [
  { time: "09:30", title: "Project setup", note: "Zoom meeting" },
  { time: "13:30", title: "App design", note: "Conference call" },
  { time: "16:00", title: "Launch details", note: "Zoom meeting" },
  { time: "18:00", title: "Workout", note: "Stay consistent" }
];

if (state.schedule.length === 0) {
  state.schedule = defaultSchedule;
}

wireTabs();
wireTaskForm();
setSidebarToday();
renderAll();
registerServiceWorker();

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installBtn.classList.remove("hidden");
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add("hidden");
});

function wireTabs() {
  tabs.forEach((button) => {
    button.addEventListener("click", () => {
      tabs.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");

      const tab = button.dataset.tab;
      document.getElementById("scheduleTab").classList.toggle("active", tab === "schedule");
      document.getElementById("tasksTab").classList.toggle("active", tab === "tasks");
      screenTitle.textContent = tab === "schedule" ? "Schedule" : "Tasks";
    });
  });
}

function wireTaskForm() {
  taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = taskInput.value.trim();
    if (!title) return;

    state.tasks.unshift({
      id: crypto.randomUUID(),
      title,
      xp: Number(taskXp.value),
      done: false,
      createdAt: Date.now()
    });

    taskInput.value = "";
    saveAndRender();
  });
}

function toggleTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;

  if (task.done) return;

  task.done = true;
  task.completedAt = Date.now();
  gainXp(task.xp);
  updateStreak();

  saveAndRender();
}

function deleteTask(id) {
  const index = state.tasks.findIndex((item) => item.id === id);
  if (index === -1) return;
  state.tasks.splice(index, 1);
  saveAndRender();
}

function gainXp(amount) {
  state.xp += amount;
  while (state.xp >= 100) {
    state.xp -= 100;
    state.level += 1;
  }
}

function updateStreak() {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  if (state.lastDoneDate === today) {
    return;
  }

  if (state.lastDoneDate === yesterday) {
    state.streak += 1;
  } else {
    state.streak = 1;
  }

  state.lastDoneDate = today;
}

function renderAll() {
  renderSchedule();
  renderTasks();
  renderWeekStrip();
  renderStats();
  renderGoalsChart();
}

function renderSchedule() {
  scheduleList.innerHTML = "";
  state.schedule.forEach((entry, index) => {
    const row = document.createElement("article");
    row.className = "schedule-item";
    row.innerHTML = `
      <div class="schedule-time">${entry.time}</div>
      <div class="schedule-card tone-${(index % 4) + 1}">
        <div>
          <div class="item-title">${escapeHtml(entry.title)}</div>
          <small>${escapeHtml(entry.note)}</small>
        </div>
        <span class="arrow">›</span>
      </div>
    `;
    scheduleList.appendChild(row);
  });
}

function renderTasks() {
  taskList.innerHTML = "";
  if (state.tasks.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No tasks yet. Add one to start leveling up.";
    taskList.appendChild(empty);
    return;
  }

  state.tasks.forEach((task, index) => {
    const card = document.createElement("article");
    card.className = `task-card tone-${(index % 5) + 1} ${task.done ? "done" : ""}`;
    const completionLabel = task.completedAt
      ? formatDate(task.completedAt)
      : formatDate(task.createdAt);

    card.innerHTML = `
      <div>
        <div class="item-title">${escapeHtml(task.title)}</div>
        <small>Completion date: ${completionLabel}</small>
      </div>
      <div class="task-actions">
        <button data-action="done" data-id="${task.id}" aria-label="Mark done" ${task.done ? "disabled" : ""}>${task.done ? "✓" : "□"}</button>
        <button data-action="delete" data-id="${task.id}" aria-label="Delete task">✕</button>
      </div>
    `;

    taskList.appendChild(card);
  });

  taskList.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      const id = button.dataset.id;
      if (action === "done") toggleTask(id);
      if (action === "delete") deleteTask(id);
    });
  });
}

function renderWeekStrip() {
  if (!weekStrip) return;
  const today = new Date();
  const days = getLastSevenDays();
  weekStrip.innerHTML = "";

  days.forEach((day) => {
    const date = new Date(day.key);
    const cell = document.createElement("div");
    const isToday = date.toDateString() === today.toDateString();
    cell.className = `week-day ${isToday ? "active" : ""}`;
    cell.innerHTML = `<span>${day.label}</span><strong>${date.getDate()}</strong>`;
    weekStrip.appendChild(cell);
  });
}

function renderGoalsChart() {
  const days = getLastSevenDays();
  const dayMap = new Map(days.map((day) => [day.key, 0]));

  state.tasks.forEach((task) => {
    if (!task.done || !task.completedAt) return;
    const key = new Date(task.completedAt).toDateString();
    if (dayMap.has(key)) {
      dayMap.set(key, dayMap.get(key) + 1);
    }
  });

  const values = days.map((day) => dayMap.get(day.key));
  const maxValue = Math.max(1, ...values);
  const total = values.reduce((sum, value) => sum + value, 0);
  goalsSummary.textContent = `${total} task${total === 1 ? "" : "s"} done this week`;

  goalsChart.innerHTML = "";
  days.forEach((day, index) => {
    const value = values[index];
    const height = Math.max(6, Math.round((value / maxValue) * 100));

    const dayNode = document.createElement("div");
    dayNode.className = "goal-day";
    dayNode.innerHTML = `
      <span class="goal-count">${value}</span>
      <div class="goal-bar-wrap">
        <div class="goal-bar" style="height:${height}%"></div>
      </div>
      <span class="goal-label">${day.label}</span>
    `;

    goalsChart.appendChild(dayNode);
  });
}

function getLastSevenDays() {
  const names = ["S", "M", "T", "W", "T", "F", "S"];
  const result = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);

    result.push({
      key: date.toDateString(),
      label: names[date.getDay()]
    });
  }

  return result;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  const day = date.getDate();
  const month = date.toLocaleString(undefined, { month: "short" });
  return `${day} ${month}`;
}

function setSidebarToday() {
  if (!sidebarDays.length) return;
  const today = new Date().getDay();
  sidebarDays.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.day) === today);
  });
}

function renderStats() {
  levelValue.textContent = String(state.level);
  xpValue.textContent = String(state.xp);
  streakValue.textContent = String(state.streak);
  xpBar.value = state.xp;
}

function saveAndRender() {
  localStorage.setItem(storageKey, JSON.stringify(state));
  renderAll();
}

function loadState() {
  const fallback = {
    level: 1,
    xp: 0,
    streak: 0,
    lastDoneDate: "",
    schedule: [],
    tasks: []
  };

  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = { ...fallback, ...JSON.parse(raw) };
    parsed.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    parsed.tasks = parsed.tasks.map((task) => ({
      ...task,
      completedAt: task.completedAt || null
    }));
    return parsed;
  } catch {
    return fallback;
  }
}

function escapeHtml(input) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js");
    });
  }
}
