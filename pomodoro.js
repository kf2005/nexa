const END_TIME_KEY = 'pomodoroEndTime';

/* ========= Robust Pomodoro JS (with persistence) ========= */
let timer, timeLeft = 25 * 60, totalTime = 25 * 60;
let isRunning = false, mode = "work", sessionsCompleted = 0, onBreak = false, muted = false;

const WORK_MIN = 25, SHORT_MIN = 5, LONG_MIN = 15, LONG_EVERY = 4;
const display = document.getElementById('timer-display');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const skipBtn = document.getElementById('skip-btn');
const taskInput = document.getElementById('task-input');
const timeInput = document.getElementById('time-input');
const alarm = document.getElementById('alarm');
const sessionsEl = document.getElementById('sessions');
const notifEl = document.getElementById('notifState');
const darkEl = document.getElementById('darkState');
const muteBtn = document.getElementById('mute-btn');

const circle = document.querySelector('.progress-ring__circle');
const circleLength = 2 * Math.PI * 100;
circle.style.strokeDasharray = circleLength;

const modeButtons = document.querySelectorAll('.mode-btn');
const setActiveModeButton = () => {
modeButtons.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
};

function saveState() {
localStorage.setItem("pomodoroState", JSON.stringify({
    taskName: taskInput.value,
    timeLeft, totalTime, isRunning, onBreak, mode, sessionsCompleted, muted,
    lastTimestamp: Date.now()
}));
}

function loadState() {
const saved = localStorage.getItem("pomodoroState");
if (!saved) { setMode("work", WORK_MIN); return; }
try {
    const s = JSON.parse(saved);
    taskInput.value = s.taskName || "";
    timeLeft = s.timeLeft ?? WORK_MIN * 60;
    totalTime = s.totalTime ?? WORK_MIN * 60;
    isRunning = !!s.isRunning;
    onBreak = !!s.onBreak;
    mode = s.mode || "work";
    sessionsCompleted = s.sessionsCompleted || 0;
    muted = !!s.muted;

    if (isRunning && typeof s.lastTimestamp === "number") {
    const elapsed = Math.floor((Date.now() - s.lastTimestamp) / 1000);
    timeLeft = Math.max(0, timeLeft - elapsed);
    }

    setActiveModeButton();
    updateDisplay();
    updateBadges();
    updateTitle();

    if (isRunning && timeLeft > 0) runInterval();
} catch (e) {
    console.warn("State load failed:", e);
    setMode("work", WORK_MIN);
}
}

function toMMSS(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

function updateDisplay() {
    display.textContent = toMMSS(timeLeft);
    const progress = circleLength - (timeLeft / Math.max(1, totalTime)) * circleLength;
    circle.style.strokeDashoffset = progress;
    saveState();
}

function updateTitle() {
    const label = mode === "work" ? "Pomodoro" : (mode === "short" ? "Short Break" : "Long Break");
    document.title = `${toMMSS(timeLeft)} — ${label}`;
}

function updateBadges() {
    sessionsEl.textContent = sessionsCompleted;
    darkEl.textContent = document.body.classList.contains('dark-mode') ? "On" : "Off";
    notifEl.textContent = ("Notification" in window) ? Notification.permission : "N/A";
    muteBtn.innerHTML = muted ? '<i class="bi bi-volume-mute"></i>' : '<i class="bi bi-volume-up"></i>';
    muteBtn.setAttribute('aria-pressed', String(muted));
}

function setMode(newMode, minutes, custom = false) {
    mode = newMode;
    onBreak = (mode !== "work");
    const mins = minutes ?? (mode === "work" ? WORK_MIN : mode === "short" ? SHORT_MIN : LONG_MIN);
    totalTime = timeLeft = Math.max(60, Math.round(mins) * 60);
    if (custom) timeInput.value = mins;
    setActiveModeButton();
    updateDisplay();
    updateTitle();
    saveState();
}

function showAlert(title, message, cb) {
    const box = document.getElementById('custom-alert');
    document.getElementById('alert-title').textContent = title;
    document.getElementById('alert-message').textContent = message;
    box.style.display = "flex";
    document.getElementById('alert-btn').onclick = () => {
        box.style.display = "none";
        cb && cb();
    };
}

function startTimer(fromUser = true) {
    if (mode === "work") {
        const t = taskInput.value.trim();
        if (!t) { showAlert("⚠ Missing Task", "Please enter a task first!"); return; }
    }

    const customMinutes = parseInt(timeInput.value);
    if (fromUser && customMinutes && customMinutes > 0) {
        totalTime = timeLeft = Math.round(customMinutes) * 60;
    }

    if (!isRunning) {
        isRunning = true;
        const endTime = Date.now() + timeLeft * 1000;
        localStorage.setItem(END_TIME_KEY, String(endTime));
        runInterval();
    }
    }

    function pauseTimer() {
    clearInterval(timer);
    isRunning = false;
    saveState();
}

function resetTimer() {
    pauseTimer();
    const mins = (mode === "work" ? WORK_MIN : mode === "short" ? SHORT_MIN : LONG_MIN);
    totalTime = timeLeft = mins * 60;
    timeInput.value = "";
    localStorage.removeItem(END_TIME_KEY);
    updateDisplay(); updateTitle(); saveState();
}

function skipBreak() {
    if (!onBreak) return;
    pauseTimer();
    onBreak = false;
    mode = "work";
    setMode("work", WORK_MIN);
}

function runInterval() {
    clearInterval(timer);
    timer = setInterval(() => {
        if (timeLeft > 0) {
        timeLeft--;
        updateDisplay(); updateTitle();
        } else {
        clearInterval(timer);
        isRunning = false;
        localStorage.removeItem(END_TIME_KEY);
        handleCompletion();
        }
    }, 1000);
}

function addToHistory(taskName, duration) {
  const historyList = document.getElementById("history-list");

  const item = document.createElement("div");
  item.className = "history-item";
  item.textContent = `${taskName} - ${duration} minutes`;

  historyList.appendChild(item);

  // Save to localStorage
  const history = JSON.parse(localStorage.getItem("history") || "[]");
  history.push({ taskName, duration });
  localStorage.setItem("history", JSON.stringify(history));
}

function loadHistory() {
  const historyList = document.getElementById("history-list");
  const history = JSON.parse(localStorage.getItem("history") || "[]");

  historyList.innerHTML = ""; // clear old stuff

  history.forEach(h => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.textContent = `${h.taskName} - ${h.duration} minutes`;
    historyList.appendChild(item);
  });
}
function clearHistory() {
  localStorage.removeItem("pomodoroHistory"); // ✅ clear the correct key
  renderHistory(); // ✅ refresh the side panel
}



// Run when page loads
window.addEventListener("DOMContentLoaded", loadHistory);



document.getElementById("menu-btn").addEventListener("click", () => {
  document.getElementById("side-panel").classList.toggle("open");
});

function handleCompletion() {
    if ("Notification" in window && Notification.permission === "granted") {
        const body = mode === "work" ? `Finished: "${taskInput.value.trim()}"` :
                    (mode === "short" ? "Short break over!" : "Long break over!");
        new Notification("Pomodoro", { body });
    }
    if (!muted) {
        alarm.currentTime = 0;
        alarm.play().catch(() => {});
    }

    if (mode === "work") {
        sessionsCompleted++;
        updateBadges();
        const takeLong = (sessionsCompleted % LONG_EVERY === 0);
        saveToHistory(taskInput.value.trim(), totalTime / 60);

        showAlert("🎉 Pomodoro Done!", takeLong ? "Time for a 15-min long break." : "Take a 5-min short break.", () => {
        if (!muted) { alarm.pause(); alarm.currentTime = 0; }
        setMode(takeLong ? "long" : "short");
        startTimer(false);
        });
    } else {
        showAlert("⏰ Break Over", "Ready for the next Task?", () => {
        if (!muted) { alarm.pause(); alarm.currentTime = 0; }
        setMode("work");
        });
    }
}

window.addEventListener('keydown', (e) => {
    if (e.target.tagName === "INPUT") return;
    switch (true) {
        case e.code === "Space":
        e.preventDefault();
        isRunning ? pauseTimer() : startTimer(false);
        break;
        case e.key.toLowerCase() === "r":
        resetTimer(); break;
        case e.key === "1":
        setMode("work", WORK_MIN); break;
        case e.key === "2":
        setMode("short", SHORT_MIN); break;
        case e.key === "3":
        setMode("long", LONG_MIN); break;
        case e.key.toLowerCase() === "s":
        skipBreak(); break;
        case e.key.toLowerCase() === "m":
        toggleMute(); break;
        case e.key === "ArrowUp":
        adjustMinutes(+1); break;
        case e.key === "ArrowDown":
        adjustMinutes(-1); break;
    }
});

function adjustMinutes(delta) {
    timeLeft = Math.max(60, timeLeft + delta * 60);
    totalTime = Math.max(totalTime, timeLeft);
    updateDisplay(); updateTitle(); saveState();
}

startBtn.addEventListener('click', () => startTimer(true));
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);
skipBtn.addEventListener('click', skipBreak);
document.getElementById('plus1').addEventListener('click', () => adjustMinutes(+1));
document.getElementById('plus5').addEventListener('click', () => adjustMinutes(+5));
document.getElementById('minus1').addEventListener('click', () => adjustMinutes(-1));
document.getElementById('modeWork').addEventListener('click', () => setMode("work", WORK_MIN));
document.getElementById('modeShort').addEventListener('click', () => setMode("short", SHORT_MIN));
document.getElementById('modeLong').addEventListener('click', () => setMode("long", LONG_MIN));

function toggleMute() { muted = !muted; updateBadges(); saveState(); }
muteBtn.addEventListener('click', toggleMute);

const darkToggle = document.getElementById('darkToggle');
if (localStorage.getItem("darkMode") === "enabled") {
    document.body.classList.add("dark-mode");
    darkToggle.checked = true;
}
function setDark(isOn) {
    document.body.classList.toggle("dark-mode", isOn);
    localStorage.setItem("darkMode", isOn ? "enabled" : "disabled");
    updateBadges();
}
darkToggle.addEventListener('change', () => setDark(darkToggle.checked));

function askNotifications() {
    if (!("Notification" in window)) { notifEl.textContent = "Unsupported"; return; }
    if (Notification.permission === "default") {
        Notification.requestPermission().finally(updateBadges);
    } else {
        updateBadges();
    }
}

document.addEventListener("visibilitychange", updateTitle);

askNotifications();

window.addEventListener('DOMContentLoaded', () => {
    const stored = Number(localStorage.getItem(END_TIME_KEY));
    if (!isNaN(stored) && stored > Date.now()) {
        timeLeft = Math.ceil((stored - Date.now()) / 1000);
        isRunning = true;
        updateDisplay();
        runInterval();
    } else {
        localStorage.removeItem(END_TIME_KEY);
        loadState();
    }
});

document.addEventListener('click', () => {
    if (alarm.paused && !muted) {
        alarm.play().then(() => { alarm.pause(); alarm.currentTime = 0; }).catch(() => {});
    }
}, { once: true });
function saveToHistory(taskName, minutes) {
    if (!taskName) return;

    const dateStr = new Date().toLocaleDateString();
    const history = JSON.parse(localStorage.getItem("pomodoroHistory") || "{}");

    if (!history[dateStr]) history[dateStr] = [];
    history[dateStr].push({ task: taskName, minutes, time: new Date().toLocaleTimeString() });

    localStorage.setItem("pomodoroHistory", JSON.stringify(history));
    renderHistory();
}

function renderHistory() {
    const container = document.getElementById("history");
    container.innerHTML = "<br><br>";

    const history = JSON.parse(localStorage.getItem("pomodoroHistory") || "{}");
    Object.keys(history).sort((a,b)=> new Date(b)-new Date(a)).forEach(date => {
        const dateEl = document.createElement("div");
        dateEl.className = "history-date";
        dateEl.textContent = date;
        container.appendChild(dateEl);

        history[date].forEach(entry => {
            const item = document.createElement("div");
            item.className = "history-item";
            item.innerHTML = `<i class="bi bi-check2-circle"></i> ${entry.task} — ${entry.minutes} min (at ${entry.time})`;
            container.appendChild(item);
        });
    });
}

window.addEventListener('DOMContentLoaded', () => {
    const stored = Number(localStorage.getItem(END_TIME_KEY));
    if (!isNaN(stored) && stored > Date.now()) {
        timeLeft = Math.ceil((stored - Date.now()) / 1000);
        isRunning = true;
        updateDisplay();
        runInterval();
    } else {
        localStorage.removeItem(END_TIME_KEY);
        loadState();
    }
    renderHistory();
});
