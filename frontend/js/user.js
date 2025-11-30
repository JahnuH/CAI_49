let announcementCount = 0;
let selectedTrain = null;
let trackedTrains = new Set();
let allTrains = [];
let currentLanguage = 'en';

AuthManager.checkAuth('user');
AuthManager.preventBackButton();
AuthManager.disableCache();

function updateDateTime() {
    const now = new Date();
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    document.getElementById('navDateTime').textContent = now.toLocaleDateString('en-US', options);
}

document.addEventListener('DOMContentLoaded', () => {
    loadAllTrains();
    setupEventListeners();
    loadUserProfile();
    loadTrackedTrains();
    updateDateTime();
    setInterval(updateDateTime, 1000);
});

async function loadTrackedTrains() {
    try {
        const username = AuthManager.getUsername();
        const data = await API.getProfile(username);
        if (data.success && data.profile.tracked_trains) {
            const trains = JSON.parse(data.profile.tracked_trains);
            trains.forEach(trainNo => trackedTrains.add(trainNo));
            displayTrackedTrains();
            updateStats();
            await loadLiveUpdatesForTrackedTrains();
        }
    } catch (error) {
        console.error('Failed to load tracked trains:', error);
    }
}

async function loadLiveUpdatesForTrackedTrains() {
    const tracked = allTrains.filter(t => trackedTrains.has(t.train_no));
    for (const train of tracked) {
        const upcomingStops = train.stops.filter(s => s.status === 'upcoming' || s.status === 'in-transit');
        for (const stop of upcomingStops) {
            await addStopAnnouncement(train, stop);
        }
    }
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        if (!AuthManager.isAuthenticated() || AuthManager.getRole() !== 'user') {
            AuthManager.clearSession();
            window.location.replace('index.html');
        }
    }
});

function setupEventListeners() {
    document.getElementById('trainSearchInput').addEventListener('input', (e) => 
        filterTrainDropdown(e.target.value)
    );
    
    document.getElementById('addTrainBtn').addEventListener('click', addSelectedTrain);
    
    document.getElementById('pnrInput').addEventListener('input', handlePNRInput);
    document.getElementById('pnrInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addSelectedTrain();
    });
    
    document.getElementById('uploadTicketBtn').addEventListener('click', () => {
        document.getElementById('pdfFileInput').click();
    });
    
    document.getElementById('scanTicketBtn').addEventListener('click', () => {
        document.getElementById('cameraFileInput').click();
    });
    
    document.getElementById('pdfFileInput').addEventListener('change', handleFileUpload);
    document.getElementById('cameraFileInput').addEventListener('change', handleFileUpload);
    
    document.getElementById('chatInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (isRecording) stopRecording();
            setTimeout(() => sendChatMessage(), 100);
        }
    });
    
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('trainDropdown');
        const searchInput = document.getElementById('trainSearchInput');
        if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
            dropdown.classList.add('hidden');
        }
    });
    
    setTimeout(() => lucide.createIcons(), 100);
}

async function loadAllTrains() {
    try {
        const data = await API.getTrains();
        if (data.success) {
            allTrains = data.trains;
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load trains');
    }
}

function filterTrainDropdown(query) {
    const dropdown = document.getElementById('trainDropdown');
    
    if (!query) {
        dropdown.classList.add('hidden');
        dropdown.innerHTML = '';
        return;
    }
    
    const q = query.toLowerCase();
    const filtered = allTrains.filter(t => 
        !trackedTrains.has(t.train_no) &&
        (t.train_no.toLowerCase().includes(q) || 
        t.name.toLowerCase().includes(q) ||
        t.origin.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q))
    );
    
    if (filtered.length === 0) {
        dropdown.classList.add('hidden');
        return;
    }
    
    dropdown.innerHTML = filtered.map(train => `
        <div class="p-3 hover:bg-blue-500 hover:bg-opacity-30 cursor-pointer border-b border-gray-600 transition" 
             onclick="selectTrain('${train.train_no}')">
            <div class="font-bold text-white">${train.train_no} - ${train.name}</div>
            <div class="text-sm text-gray-300">${train.origin} → ${train.destination}</div>
        </div>
    `).join('');
    
    dropdown.classList.remove('hidden');
}

function selectTrain(trainNo) {
    selectedTrain = allTrains.find(t => t.train_no === trainNo);
    if (selectedTrain) {
        document.getElementById('trainSearchInput').value = `${selectedTrain.train_no} - ${selectedTrain.name}`;
        document.getElementById('addTrainBtn').disabled = false;
        document.getElementById('trainDropdown').classList.add('hidden');
    }
}

async function addSelectedTrain() {
    const pnrInput = document.getElementById('pnrInput');
    const pnr = pnrInput.value.trim();
    
    if (pnr.length === 10) {
        const availableTrains = allTrains.filter(t => !trackedTrains.has(t.train_no));
        if (availableTrains.length > 0) {
            selectedTrain = availableTrains[Math.floor(Math.random() * availableTrains.length)];
        }
    }
    
    if (!selectedTrain || trackedTrains.has(selectedTrain.train_no)) return;
    
    trackedTrains.add(selectedTrain.train_no);
    await saveTrackedTrains();
    displayTrackedTrains();
    updateStats();
    
    const upcomingStops = selectedTrain.stops.filter(s => s.status === 'upcoming' || s.status === 'in-transit');
    for (const stop of upcomingStops) {
        await addStopAnnouncement(selectedTrain, stop);
    }
    
    document.getElementById('trainSearchInput').value = '';
    pnrInput.value = '';
    selectedTrain = null;
    document.getElementById('addTrainBtn').disabled = true;
}

function handlePNRInput(e) {
    const value = e.target.value.replace(/\D/g, '');
    e.target.value = value;
    document.getElementById('addTrainBtn').disabled = value.length !== 10;
}

function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const availableTrains = allTrains.filter(t => !trackedTrains.has(t.train_no));
    if (availableTrains.length === 0) {
        e.target.value = '';
        return;
    }
    
    selectedTrain = availableTrains[Math.floor(Math.random() * availableTrains.length)];
    document.getElementById('addTrainBtn').disabled = false;
    e.target.value = '';
}

async function saveTrackedTrains() {
    try {
        await fetch(`${CONFIG.API_BASE}/auth/trains`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                username: AuthManager.getUsername(),
                trains: Array.from(trackedTrains)
            })
        });
    } catch (error) {
        console.error('Failed to save trains:', error);
    }
}

function displayTrackedTrains() {
    const tbody = document.getElementById('trainBoard');
    const tracked = allTrains.filter(t => trackedTrains.has(t.train_no));
    
    if (tracked.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-gray-400">Search and add trains to track</td></tr>`;
        return;
    }
    
    tbody.innerHTML = tracked.map(train => {
        const nextStop = train.stops.find(s => s.status === 'upcoming' || s.status === 'in-transit');
        const statusBadge = train.delay > 0 ? 'badge-delayed' : 'badge-ontime';
        const delayText = train.delay > 0 
            ? `Delayed ${train.delay} min` 
            : 'On Time';
        
        return `
            <tr class="train-board-row">
                <td class="px-3 sm:px-6 py-3 sm:py-4 text-center">
                    <div class="font-bold text-white text-sm sm:text-base">${train.train_no}</div>
                    <div class="text-xs sm:text-sm text-gray-400">${train.name}</div>
                </td>
                <td class="px-3 sm:px-6 py-3 sm:py-4">
                    <div class="flex flex-col items-center">
                        <div class="text-xs sm:text-sm text-gray-300 text-center">${train.origin}</div>
                        <i data-lucide="arrow-down" class="w-3 h-3 text-gray-500 my-1"></i>
                        <div class="text-xs sm:text-sm text-gray-300 text-center">${train.destination}</div>
                    </div>
                </td>
                <td class="px-3 sm:px-6 py-3 sm:py-4 text-center">
                    <div class="text-white font-semibold text-sm sm:text-base">${nextStop ? nextStop.arrival : train.scheduled_time}</div>
                    ${train.delay > 0 ? `<div class="text-xs text-red-400">Delayed ${train.delay} min</div>` : ''}
                </td>
                <td class="px-3 sm:px-6 py-3 sm:py-4 text-center">
                    <div class="text-white font-semibold text-sm sm:text-base">${nextStop ? nextStop.station : train.destination}</div>
                    <div class="text-xs text-gray-400">Platform ${nextStop ? nextStop.platform : train.platform}</div>
                </td>
                <td class="px-3 sm:px-6 py-3 sm:py-4 text-center">
                    <span class="px-2 sm:px-3 py-1 text-xs rounded-full font-semibold ${statusBadge}">${delayText}</span>
                </td>
                <td class="px-3 sm:px-6 py-3 sm:py-4 text-center">
                    <button onclick="toggleStops('${train.train_no}')" class="px-3 py-1 bg-blue-500 bg-opacity-20 text-blue-400 rounded-lg text-xs sm:text-sm hover:bg-opacity-30 transition mr-2">
                        Stops
                    </button>
                    <button onclick="removeTrain('${train.train_no}')" class="px-3 py-1 bg-red-500 bg-opacity-20 text-red-400 rounded-lg text-xs sm:text-sm hover:bg-opacity-30 transition">
                        Remove
                    </button>
                </td>
            </tr>
            <tr id="stops-${train.train_no}" class="stops-row hidden">
                <td colspan="6" class="px-6 py-4">
                    ${renderStops(train)}
                </td>
            </tr>
        `;
    }).join('');
    
    setTimeout(() => lucide.createIcons(), 0);
}

function renderStops(train) {
    if (!train.stops || train.stops.length === 0) {
        return '<div class="text-center text-gray-400">No stops information available</div>';
    }
    
    return `
        <div class="stops-container glass-strong rounded-xl p-4">
            <h3 class="text-lg font-bold mb-4 flex items-center">
                <i data-lucide="map-pin" class="w-5 h-5 mr-2 text-blue-400"></i>
                Train Route & Stops
            </h3>
            <div class="stops-timeline">
                ${train.stops.map((stop, index) => {
                    const isLast = index === train.stops.length - 1;
                    const isSource = stop.status === 'source';
                    const isDeparted = stop.status === 'departed';
                    const isUpcoming = stop.status === 'upcoming';
                    
                    let statusClass = {
                        'source': 'stop-departed',
                        'departed': 'stop-departed',
                        'in-transit': 'stop-current',
                        'upcoming': 'stop-upcoming'
                    }[stop.status] || 'stop-upcoming';
                    
                    return `
                        <div class="stop-item ${statusClass}">
                            <div class="stop-marker">
                                <div class="stop-dot"></div>
                                ${!isLast ? '<div class="stop-line"></div>' : ''}
                            </div>
                            <div class="stop-content">
                                <div class="flex justify-between items-start mb-1">
                                    <div class="font-bold text-white text-base">${stop.station}</div>
                                    <span class="platform-badge-small px-2 py-1 rounded text-xs">Platform ${stop.platform}</span>
                                </div>
                                <div class="flex gap-4 text-sm text-gray-300">
                                    ${isSource ? `<div><span class="text-gray-400">Dep:</span> ${stop.departure}</div>` : ''}
                                    ${isDeparted && stop.arrival ? `<div><span class="text-gray-400">Arr:</span> ${stop.arrival}</div>` : ''}
                                    ${isDeparted && stop.departure ? `<div><span class="text-gray-400">Dep:</span> ${stop.departure}</div>` : ''}
                                    ${isUpcoming && stop.arrival ? `<div><span class="text-gray-400">ETA:</span> ${stop.arrival}</div>` : ''}
                                </div>
                                <div class="text-xs mt-1 stop-status-badge">${stop.status === 'source' ? 'departed' : (stop.status === 'upcoming' && index === train.stops.findIndex(s => s.status === 'upcoming' || s.status === 'in-transit') ? 'next stop' : stop.status.replace('-', ' '))}</div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
}

function toggleStops(trainNo) {
    const stopsRow = document.getElementById(`stops-${trainNo}`);
    if (stopsRow) {
        stopsRow.classList.toggle('hidden');
        setTimeout(() => lucide.createIcons(), 0);
    }
}

async function removeTrain(trainNo) {
    trackedTrains.delete(trainNo);
    await saveTrackedTrains();
    
    const feed = document.getElementById('announcementFeed');
    const updates = feed.querySelectorAll(`[data-train="${trainNo}"]`);
    updates.forEach(update => {
        update.remove();
        announcementCount--;
    });
    
    if (trackedTrains.size === 0) {
        feed.innerHTML = `
            <div class="flex items-center justify-center h-full text-center text-gray-400">
                <div>
                    <i data-lucide="radio" class="w-10 h-10 sm:w-14 sm:h-14 mx-auto mb-4 animate-pulse text-blue-400"></i>
                    <p class="text-lg sm:text-xl mb-2">Listening for updates...</p>
                    <p class="text-xs sm:text-sm">Add trains to receive live notifications</p>
                </div>
            </div>
        `;
        setTimeout(() => lucide.createIcons(), 0);
    }
    
    displayTrackedTrains();
    updateStats();
}

function updateStats() {
    const tracked = allTrains.filter(t => trackedTrains.has(t.train_no));
    const ontime = tracked.filter(t => t.delay === 0).length;
    const delayed = tracked.filter(t => t.delay > 0).length;
    
    document.getElementById('trackedCount').textContent = tracked.length;
    document.getElementById('ontimeCount').textContent = ontime;
    document.getElementById('delayedCount').textContent = delayed;
    document.getElementById('announcementCountStat').textContent = announcementCount;
    document.getElementById('feedCount').innerHTML = `${announcementCount} <span>updates</span>`;
}

async function addStopAnnouncement(train, stop) {
    const feed = document.getElementById('announcementFeed');
    const emptyState = feed.querySelector('.text-center');
    if (emptyState) feed.innerHTML = '';
    
    const englishText = `Train ${train.train_no} - ${train.name} arriving at ${stop.station}, Platform ${stop.platform}, ETA: ${stop.arrival}`;
    
    const card = document.createElement('div');
    card.className = 'announcement-card glass-strong rounded-xl sm:rounded-2xl p-4 sm:p-6';
    card.dataset.eta = stop.arrival;
    card.dataset.train = train.train_no;
    card.innerHTML = `
        <p class="text-base font-semibold text-white">Train ${train.train_no} - ${train.name}</p>
        <p class="text-sm text-gray-300 mt-1 notranslate">${stop.station} • Platform ${stop.platform} • ETA: ${stop.arrival}</p>
    `;
    
    feed.appendChild(card);
    sortAnnouncementsByETA();
    announcementCount++;
    updateStats();
}

function sortAnnouncementsByETA() {
    const feed = document.getElementById('announcementFeed');
    const cards = Array.from(feed.querySelectorAll('.announcement-card'));
    cards.sort((a, b) => {
        const etaA = a.dataset.eta || 'ZZ:ZZ';
        const etaB = b.dataset.eta || 'ZZ:ZZ';
        return etaA.localeCompare(etaB);
    });
    cards.forEach(card => feed.appendChild(card));
}

function addSystemAnnouncement(train, type) {
    const message = `Train ${train.train_no} - ${type}`;
    
    const feed = document.getElementById('announcementFeed');
    const emptyState = feed.querySelector('.text-center');
    if (emptyState) feed.innerHTML = '';
    
    const card = document.createElement('div');
    card.className = 'announcement-card glass-strong rounded-xl sm:rounded-2xl p-4 sm:p-6';
    card.innerHTML = `
        <div class="flex items-start justify-between mb-3">
            <div class="flex items-center space-x-2">
                <span class="text-2xl">📢</span>
                <span class="text-xs text-gray-400">${new Date().toLocaleTimeString()}</span>
            </div>
        </div>
        <p class="text-base font-semibold text-white">${message}</p>
    `;
    
    feed.insertBefore(card, feed.firstChild);
    announcementCount++;
    updateStats();
}

// Settings Functions
async function loadUserProfile() {
    try {
        const username = AuthManager.getUsername();
        const data = await API.getProfile(username);
        if (data.success && data.profile) {
            document.getElementById('profileFullName').value = data.profile.full_name || '';
            document.getElementById('profileEmail').value = data.profile.email || '';
            document.getElementById('profilePhone').value = data.profile.phone || '';
        }
    } catch (error) {
        console.log('Profile not loaded:', error);
    }
}

function openSettings() {
    document.getElementById('settingsModal').classList.add('active');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleSettingsEscape);
}

function handleSettingsEscape(e) {
    if (e.key === 'Escape') closeSettings();
}

function closeSettings() {
    document.getElementById('settingsModal').classList.remove('active');
    document.getElementById('settingsError').textContent = '';
    document.body.style.overflow = '';
    document.removeEventListener('keydown', handleSettingsEscape);
    document.activeElement.blur();
}

async function saveProfile() {
    const errorMsg = document.getElementById('settingsError');
    const fullName = document.getElementById('profileFullName').value.trim();
    const email = document.getElementById('profileEmail').value.trim();
    const phone = document.getElementById('profilePhone').value.trim();
    
    // Validation
    if (!fullName) {
        errorMsg.textContent = 'Please enter your full name';
        return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (email && !emailRegex.test(email)) {
        errorMsg.textContent = 'Please enter a valid email address';
        return;
    }
    
    const phoneRegex = /^\d{10}$/;
    if (phone && !phoneRegex.test(phone)) {
        errorMsg.textContent = 'Please enter a valid 10-digit phone number';
        return;
    }
    
    try {
        const profileData = {
            username: AuthManager.getUsername(),
            role: AuthManager.getRole(),
            full_name: fullName,
            email: email,
            phone: phone,
            language: 'en'
        };
        
        const data = await API.updateProfile(profileData);
        if (data.success) {
            closeSettings();
        }
    } catch (error) {
        errorMsg.textContent = 'Failed to update profile';
    }
}

// Speech Recognition with Noise Cancellation
let recognition = null;
let isRecording = false;
let finalTranscript = '';

if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;
    
    recognition.onresult = (event) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript + ' ';
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        const input = document.getElementById('chatInput');
        input.value = finalTranscript + interimTranscript;
        input.scrollLeft = input.scrollWidth;
    };
    
    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        stopRecording();
    };
    
    recognition.onend = () => {
        if (isRecording) {
            recognition.start();
        }
    };
}

function toggleRecording() {
    if (!recognition) {
        alert('Speech recognition not supported in this browser');
        return;
    }
    
    if (isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
}

function startRecording() {
    audioPlayer.stop();
    document.querySelectorAll('[id^="audio_"]').forEach(btn => {
        btn.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
    });
    
    isRecording = true;
    finalTranscript = document.getElementById('chatInput').value;
    if (finalTranscript && !finalTranscript.endsWith(' ')) {
        finalTranscript += ' ';
    }
    recognition.start();
    const micBtn = document.querySelector('#chatbotModal button[onclick*="toggleRecording"]');
    micBtn.innerHTML = '<i data-lucide="mic-off" class="w-5 h-5 animate-pulse text-red-400"></i>';
    lucide.createIcons();
    document.getElementById('chatInput').focus();
}

function stopRecording() {
    isRecording = false;
    if (recognition) recognition.stop();
    const micBtn = document.querySelector('#chatbotModal button[onclick*="toggleRecording"]');
    micBtn.innerHTML = '<i data-lucide="mic" class="w-5 h-5"></i>';
    lucide.createIcons();
}

// Chatbot Functions
function openChatbot() {
    document.getElementById('chatbotModal').classList.add('active');
    document.body.style.overflow = 'hidden';
    loadWelcomeMessage();
    
    const chatInput = document.getElementById('chatInput');
    const placeholders = {
        'en': 'Type your message...',
        'hi': 'अपना संदेश टाइप करें...',
        'kn': 'ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಿ...',
        'te': 'మీ సందేశాన్ని టైప్ చేయండి...',
        'ta': 'உங்கள் செய்தியை தட்டச்சு செய்யவும்...',
        'fr': 'Tapez votre message...'
    };
    chatInput.placeholder = placeholders[currentLanguage] || placeholders['en'];
    
    document.addEventListener('keydown', handleChatbotEscape);
    setTimeout(() => chatInput.focus(), 100);
}

function handleChatbotEscape(e) {
    if (e.key === 'Escape') closeChatbot();
}

function closeChatbot() {
    stopRecording();
    document.getElementById('chatInput').value = '';
    finalTranscript = '';
    document.getElementById('chatbotModal').classList.remove('active');
    document.body.style.overflow = '';
    audioPlayer.stop();
    document.querySelectorAll('[id^="audio_"]').forEach(btn => {
        btn.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
    });
    lucide.createIcons();
    document.removeEventListener('keydown', handleChatbotEscape);
    document.activeElement.blur();
}

function loadWelcomeMessage() {
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages.children.length === 0) {
        addChatMessage('Hello! I\'m your railway assistant. How can I help you today?', 'bot', true);
    }
}

async function sendChatMessage() {
    stopRecording();
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message) return;
    
    addChatMessage(message, 'user');
    input.value = '';
    finalTranscript = '';
    
    try {
        const data = await API.sendChatMessage(
            message,
            AuthManager.getUsername(),
            'en',
            AuthManager.getUsername()
        );
        
        if (data.success) {
            addChatMessage(data.response, 'bot', data.audio_url);
        }
    } catch (error) {
        Utils.handleError(error, 'Chat error');
        addChatMessage('Sorry, I encountered an error. Please try again.', 'bot');
    }
}

function addChatMessage(text, sender, audioUrl = null) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${sender}`;
    
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    bubble.textContent = text;
    
    msgDiv.appendChild(bubble);
    
    if (sender === 'bot') {
        const audioId = 'audio_' + Date.now();
        const speakerBtn = document.createElement('button');
        speakerBtn.id = audioId;
        speakerBtn.className = 'ml-2 text-blue-400 hover:text-blue-300 transition';
        speakerBtn.onclick = () => toggleChatAudio(bubble, audioId);
        speakerBtn.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
        msgDiv.appendChild(speakerBtn);
        setTimeout(() => lucide.createIcons(), 0);
    }
    
    document.getElementById('chatMessages').appendChild(msgDiv);
    document.getElementById('chatMessages').scrollTop = 
        document.getElementById('chatMessages').scrollHeight;
}

async function toggleChatAudio(bubbleElement, buttonId) {
    stopRecording();
    
    const button = document.getElementById(buttonId);
    const wasPlaying = audioPlayer.currentAudio && !audioPlayer.currentAudio.paused;
    const isSameButton = button.innerHTML.includes('pause-circle');
    
    audioPlayer.stop();
    document.querySelectorAll('[id^="audio_"]').forEach(btn => {
        btn.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
    });
    lucide.createIcons();
    
    if (wasPlaying && isSameButton) return;
    
    button.innerHTML = '<i data-lucide="pause-circle" class="w-5 h-5"></i>';
    lucide.createIcons();
    
    const currentText = bubbleElement.textContent;
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: currentText, language: currentLanguage })
        });
        
        const data = await response.json();
        if (data.success && data.audio_url) {
            audioPlayer.play(data.audio_url).then(() => {
                audioPlayer.currentAudio.onended = () => {
                    button.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
                    lucide.createIcons();
                };
            });
        }
    } catch (error) {
        console.error('Audio generation error:', error);
        button.innerHTML = '<i data-lucide="volume-2" class="w-5 h-5"></i>';
        lucide.createIcons();
    }
}

// IVRS Functions
let dialedNumber = '';
let ivrsTrainQueryMode = false;

function openIVRS() {
    ivrsTrainQueryMode = false;
    const dialedDisplay = document.getElementById('ivrsDialed');
    if (dialedNumber) {
        dialedDisplay.querySelector('div').textContent = dialedNumber;
        dialedDisplay.style.display = 'block';
    } else {
        dialedDisplay.style.display = 'none';
    }
    document.getElementById('ivrsModal').classList.add('active');
    document.body.style.overflow = 'hidden';
    loadIVRSMenu();
    document.addEventListener('keydown', handleIVRSEscape);
}

function handleIVRSEscape(e) {
    if (e.key === 'Escape') closeIVRS();
}

function closeIVRS() {
    dialedNumber = '';
    ivrsTrainQueryMode = false;
    const dialedDisplay = document.getElementById('ivrsDialed');
    dialedDisplay.querySelector('div').textContent = '';
    dialedDisplay.style.display = 'none';
    document.getElementById('ivrsModal').classList.remove('active');
    document.body.style.overflow = '';
    audioPlayer.stop();
    document.querySelectorAll('.ivrs-text').forEach(el => el.classList.remove('ivrs-highlight'));
    document.removeEventListener('keydown', handleIVRSEscape);
    document.activeElement.blur();
}

async function loadIVRSMenu() {
    try {
        const data = await API.getIVRSMenu(currentLanguage);
        if (data.success) {
            displayIVRSText(data.menu);
            if (data.audio_url) {
                await playIVRSAudio(data.audio_url, data.menu);
            }
        }
    } catch (error) {
        Utils.handleError(error, 'IVRS menu error');
    }
}

async function pressIVRS(key) {
    const dialedDisplay = document.getElementById('ivrsDialed');
    
    if (key === '*') {
        dialedNumber = '';
        dialedDisplay.querySelector('div').textContent = '';
        dialedDisplay.style.display = 'none';
    } else {
        dialedNumber += key;
        dialedDisplay.querySelector('div').textContent = dialedNumber;
        dialedDisplay.style.display = 'block';
    }
    
    try {
        const data = await API.pressIVRSKey(key, currentLanguage);
        if (data.success) {
            ivrsTrainQueryMode = data.train_query_mode || false;
            
            if (!data.silent && data.response) {
                displayIVRSText(data.response);
                if (data.audio_url) {
                    await playIVRSAudio(data.audio_url, data.response);
                }
            }
        }
    } catch (error) {
        Utils.handleError(error, 'IVRS error');
    }
}

function displayIVRSText(text) {
    const display = document.getElementById('ivrsDisplay');
    const sentences = text.split(/(?<=[.!?])\s+/);
    display.innerHTML = sentences.map((sentence, idx) => 
        `<span id="ivrs-sentence-${idx}" class="ivrs-text">${sentence}</span>`
    ).join(' ');
}

async function playIVRSAudio(audioUrl, text) {
    audioPlayer.stop();
    const sentences = text.split(/(?<=[.!?])\s+/);
    const words = text.split(/\s+/);
    const avgWordsPerSentence = words.length / sentences.length;
    const avgDuration = 0.4;
    
    audioPlayer.play(audioUrl).then(() => {
        if (audioPlayer.currentAudio) {
            const totalDuration = audioPlayer.currentAudio.duration || (words.length * avgDuration);
            const durationPerSentence = totalDuration / sentences.length;
            
            sentences.forEach((sentence, idx) => {
                setTimeout(() => {
                    document.querySelectorAll('.ivrs-text').forEach(el => el.classList.remove('ivrs-highlight'));
                    const element = document.getElementById(`ivrs-sentence-${idx}`);
                    if (element) element.classList.add('ivrs-highlight');
                }, idx * durationPerSentence * 1000);
            });
            
            audioPlayer.currentAudio.onended = () => {
                document.querySelectorAll('.ivrs-text').forEach(el => el.classList.remove('ivrs-highlight'));
            };
        }
    });
}

// Rules Dialog Functions
function openRulesDialog() {
    document.getElementById('rulesModal').classList.add('active');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleRulesEscape);
}

function handleRulesEscape(e) {
    if (e.key === 'Escape') closeRulesDialog();
}

function closeRulesDialog() {
    document.getElementById('rulesModal').classList.remove('active');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', handleRulesEscape);
    document.activeElement.blur();
}