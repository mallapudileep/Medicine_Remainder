let medicines = JSON.parse(localStorage.getItem('medicines')) || [];
let historyLog = JSON.parse(localStorage.getItem('medHistory')) || [];

const dashboard = document.getElementById('dashboard');
const historyList = document.getElementById('historyList');
const alarmSound = document.getElementById('alarmSound');
const aiChatWindow = document.getElementById('aiChatWindow');
const aiInput = document.getElementById('aiInput');

alarmSound.loop = true;

// Formatters
function formatTo12Hour(time24) {
    if (!time24) return "";
    let [hours, minutes] = time24.split(':');
    hours = parseInt(hours);
    let period = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12; 
    return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

function formatDateUI(dateStr) {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('medDate').valueAsDate = new Date();
    render();
    if (Notification.permission !== "granted") Notification.requestPermission();
});

// Manual Add
document.getElementById('addBtn').addEventListener('click', async () => {
    const name = document.getElementById('medName').value;
    const date = document.getElementById('medDate').value;
    const time = document.getElementById('medTime').value;
    const imgFile = document.getElementById('medImg').files[0];

    if (!name || !date || !time) return alert("Please fill all fields");

    let imgBase64 = 'https://via.placeholder.com/300x180?text=No+Image';
    if (imgFile) {
        imgBase64 = await new Promise(r => { const reader = new FileReader(); reader.readAsDataURL(imgFile); reader.onload = () => r(reader.result); });
    }

    addNewMed(name, date, time, imgBase64);
});

function addNewMed(name, date, time, image) {
    medicines.push({ id: Date.now(), name, date, time, image, taken: false, lastNotified: null });
    saveData(); render();
}

function saveData() { localStorage.setItem('medicines', JSON.stringify(medicines)); }

function markAsTaken(id) {
    const med = medicines.find(m => m.id === id);
    if (med) {
        med.taken = true;
        alarmSound.pause(); alarmSound.currentTime = 0;
        const now = new Date();
        historyLog.unshift({ name: med.name, displayTime: `${now.toLocaleDateString('en-IN')} | ${now.toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}` });
        localStorage.setItem('medHistory', JSON.stringify(historyLog));
        saveData(); render();
    }
}

function deleteMedicine(id) {
    alarmSound.pause();
    medicines = medicines.filter(m => m.id !== id);
    saveData(); render();
}

document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (confirm("Clear history?")) { historyLog = []; localStorage.setItem('medHistory', JSON.stringify([])); render(); }
});

// --- AI AGENT BRAIN ---
document.getElementById('aiSendBtn').addEventListener('click', () => {
    const input = aiInput.value.toLowerCase();
    if (!input) return;

    // Show User Message
    const uMsg = document.createElement('p'); uMsg.className = 'user-msg'; uMsg.innerText = input;
    aiChatWindow.appendChild(uMsg);
    aiInput.value = '';

    // Reasoning
    setTimeout(() => {
        let response = "I'm sorry, I didn't understand. Try 'Remind me Aspirin at 10am'.";
        
        if (input.includes("remind") || input.includes("add")) {
            const timeMatch = input.match(/(\d{1,2}:\d{2})|(\d{1,2}\s?(am|pm))/);
            const medName = input.replace(/remind me to take|add|remind me/g, "").split("at")[0].trim();
            
            if (medName && timeMatch) {
                let time = timeMatch[0];
                if (time.includes("pm") && parseInt(time) < 12) time = (parseInt(time) + 12) + ":00";
                else if (time.includes("am")) time = parseInt(time).toString().padStart(2, '0') + ":00";
                
                addNewMed(medName, new Date().toISOString().split('T')[0], time, 'https://via.placeholder.com/300x180?text=AI+Added');
                response = `Added ${medName} for today at ${formatTo12Hour(time)}.`;
            }
        } else if (input.includes("next") || input.includes("schedule")) {
            const next = medicines.filter(m => !m.taken)[0];
            response = next ? `Next is ${next.name} at ${formatTo12Hour(next.time)}.` : "All done for now!";
        }

        const aMsg = document.createElement('p'); aMsg.className = 'ai-msg'; aMsg.innerText = "🤖 " + response;
        aiChatWindow.appendChild(aMsg);
        aiChatWindow.scrollTop = aiChatWindow.scrollHeight;
    }, 600);
});

function render() {
    dashboard.innerHTML = medicines.length === 0 ? '<div class="empty-state">No schedule found.</div>' : '';
    
    // Sort: Pending first (Date/Time) then Taken
    const sorted = [...medicines.filter(m => !m.taken).sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
                    ...medicines.filter(m => m.taken).sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))];

    sorted.forEach(med => {
        const card = document.createElement('div');
        card.className = `med-card ${med.taken ? 'taken' : ''}`;
        card.innerHTML = `
            <div class="image-wrapper">
                ${med.taken ? '<div class="taken-tick">✅</div>' : ''}
                <img src="${med.image}" class="med-image">
            </div>
            <div class="med-info">
                <h3>${med.name}</h3>
                <div class="med-date-display">📅 ${formatDateUI(med.date)}</div>
                <div class="med-time">⏰ ${formatTo12Hour(med.time)}</div>
            </div>
            <div class="actions">
                <div style="flex-grow:1">${!med.taken ? `<button class="btn-done" onclick="markAsTaken(${med.id})">Mark Taken</button>` : `<span style="color:var(--success); font-weight:bold;">✓ Successfully Taken</span>`}</div>
                <button class="btn-delete" onclick="deleteMedicine(${med.id})">🗑️</button>
            </div>`;
        dashboard.appendChild(card);
    });

    historyList.innerHTML = historyLog.length === 0 ? '<li>No logs found.</li>' : '';
    historyLog.forEach(i => { const li = document.createElement('li'); li.className = 'history-item'; li.innerHTML = `<span><b>${i.name}</b></span><span>${i.displayTime}</span>`; historyList.appendChild(li); });
}

// Agent Checker Engine
setInterval(() => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    medicines.forEach(med => {
        if (med.date === today && med.time === time && !med.taken) {
            alarmSound.play().catch(() => {});
            if (med.lastNotified !== (today+time)) {
                if (Notification.permission === "granted") new Notification(`Time for ${med.name}!`, { body: `Scheduled for ${formatTo12Hour(med.time)}`, icon: med.image });
                med.lastNotified = today+time; saveData();
            }
        }
    });
}, 10000);