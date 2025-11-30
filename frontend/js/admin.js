let selectedLanguages = ['en', 'hi'];
let currentFilter = 'all';
let allTrains = [];
let modalSelectedLanguages = [];
let pendingAnnouncement = null;

AuthManager.checkAuth('admin');
AuthManager.preventBackButton();
AuthManager.disableCache();

document.addEventListener('DOMContentLoaded', () => {
    loadDashboard();
    setupEventListeners();
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        if (!AuthManager.isAuthenticated() || AuthManager.getRole() !== 'admin') {
            AuthManager.clearSession();
            window.location.replace('index.html');
        }
    }
});

function setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => filterTrains(btn.dataset.filter));
    });

    // Search
    document.getElementById('trainSearch').addEventListener('input', (e) => {
        searchTrains(e.target.value);
    });

    // Play announcement button in modal
    document.getElementById('playAnnouncementBtn').addEventListener('click', playModalAnnouncement);
}

function switchTab(tab) {
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.add('hidden'));
    
    document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
    document.getElementById(`${tab}Tab`).classList.remove('hidden');
    
    setTimeout(() => lucide.createIcons(), 100);
    
    if (tab === 'smart') loadSuggestions();
    if (tab === 'trains') loadTrains();
    if (tab === 'sos') loadSOSAlerts();
    if (tab === 'history') loadHistory();
    if (tab === 'quick') setupCustomAnnouncement();
    if (tab === 'notices') loadNoticesTab();
    if (tab === 'users') loadUsers();
}

async function loadDashboard() {
    await Promise.all([
        loadStats(),
        loadSuggestions(),
        loadQuickAnnouncements(),
        loadLanguages()
    ]);
}

async function loadStats() {
    try {
        const data = await API.getDashboardStats();
        if (data.success) {
            document.getElementById('statTotalTrains').textContent = data.stats.total_trains;
            document.getElementById('statDelayed').textContent = data.stats.delayed_trains;
            document.getElementById('statAnnouncements').textContent = data.stats.total_announcements;
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load stats');
    }
}

async function loadSuggestions() {
    try {
        const data = await API.getSuggestions();
        if (data.success) {
            displaySuggestions(data.suggestions);
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load suggestions');
    }
}

function displaySuggestions(suggestions) {
    const container = document.getElementById('suggestionsList');
    document.getElementById('suggestCount').textContent = `${suggestions.length} suggestions`;
    
    if (suggestions.length === 0) {
        container.innerHTML = '<div class="text-center text-gray-400 py-8"><i data-lucide="check-circle" class="w-12 h-12 mx-auto mb-2 text-green-400"></i><p>No urgent announcements needed</p></div>';
        setTimeout(() => lucide.createIcons(), 100);
        return;
    }
    
    container.innerHTML = suggestions.map(sug => {
        const priorityBadge = sug.priority === 'high' ? 'badge-high' : 'badge-medium';
        const iconName = getTypeIconName(sug.type);
        
        return `
            <div class="suggestion-card glass rounded-xl p-4 border-l-4 border-blue-500">
                <div class="flex items-start justify-between mb-2">
                    <div class="flex items-center space-x-2">
                        <i data-lucide="${iconName}" class="w-5 h-5 text-blue-400"></i>
                        <span class="font-bold text-white">${sug.train_name}</span>
                    </div>
                    <span class="px-2 py-1 text-xs rounded-full font-semibold text-white ${priorityBadge}">${sug.priority.toUpperCase()}</span>
                </div>
                <p class="text-sm text-gray-400 mb-2">${sug.reason}</p>
                <p class="text-sm text-gray-300 mb-3">${sug.text}</p>
                <button class="btn-gradient w-full px-4 py-2 text-white text-sm font-semibold rounded-lg transition flex items-center justify-center space-x-2" 
                        onclick="openAnnouncementModal({train_no: '${sug.train_no}', type: '${sug.type}'})">
                    <i data-lucide="volume-2" class="w-4 h-4 text-white"></i><span>Announce Now</span>
                </button>
            </div>
        `;
    }).join('');
    setTimeout(() => lucide.createIcons(), 100);
}

async function loadQuickAnnouncements() {
    try {
        const data = await API.getQuickAnnouncements();
        if (data.success) {
            displayQuickAnnouncements(data.announcements);
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load quick announcements');
    }
}

function displayQuickAnnouncements(announcements) {
    const container = document.getElementById('quickAnnouncementsList');
    
    container.innerHTML = announcements.map(ann => {
        const iconName = ann.icon === '🚨' ? 'siren' : ann.icon === '⚠️' ? 'alert-triangle' : ann.icon === '🔧' ? 'wrench' : 'megaphone';
        return `
        <div class="glass rounded-xl p-4">
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center space-x-3">
                    <i data-lucide="${iconName}" class="w-6 h-6 text-orange-400"></i>
                    <span class="font-bold text-white">${ann.name}</span>
                </div>
            </div>
            <p class="text-sm text-gray-300 mb-3">${ann.text}</p>
            <button class="btn-success w-full px-4 py-2 text-white text-sm font-semibold rounded-lg transition flex items-center justify-center space-x-2" 
                    onclick="openAnnouncementModal({text: '${ann.text.replace(/"/g, '&quot;')}'})">
                <i data-lucide="volume-2" class="w-4 h-4" style="color: white;"></i><span>Announce</span>
            </button>
        </div>
    `;
    }).join('');
    setTimeout(() => lucide.createIcons(), 100);
}

async function loadTrains() {
    try {
        const data = await API.getTrains(currentFilter);
        if (data.success) {
            allTrains = data.trains;
            displayTrains(allTrains);
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load trains');
    }
}

function displayTrains(trains) {
    const container = document.getElementById('trainsList');
    
    if (trains.length === 0) {
        container.innerHTML = '<div class="text-center text-gray-400 py-8">No trains found</div>';
        return;
    }
    
    container.innerHTML = trains.map(train => {
        const statusBadge = train.delay > 0 ? 'badge-delayed' : 'badge-ontime';
        const delayBtns = train.delay > 0 
            ? `<button class="btn-gradient flex-1 px-3 py-2 text-xs font-semibold rounded-lg text-white flex items-center justify-center space-x-1" 
                       onclick="openAnnouncementModal({train_no: '${train.train_no}', type: 'delay'})" 
                       style="background: linear-gradient(135deg, #f59e0b, #d97706);"><i data-lucide="alert-triangle" class="w-3 h-3"></i><span>Delay</span></button>` 
            : '';
        
        return `
            <div class="train-card glass rounded-xl p-4">
                <div class="flex items-center justify-between mb-2">
                    <div>
                        <span class="font-bold text-white text-lg">${train.train_no}</span>
                        <span class="text-gray-400 ml-2">${train.name}</span>
                    </div>
                    <span class="px-3 py-1 text-xs rounded-full font-semibold text-white ${statusBadge}">${train.status}</span>
                </div>
                <div class="text-sm text-gray-400 mb-3">
                    ${train.origin} → ${train.destination} | Platform ${train.platform}
                    ${train.delay > 0 ? `<br><span class="text-white">Delayed by ${train.delay} min</span>` : ''}
                </div>
                <div class="flex space-x-2">
                    <button class="flex-1 px-3 py-2 text-xs font-semibold rounded-lg text-white" 
                            onclick="openAnnouncementModal({train_no: '${train.train_no}', type: 'arrival'})" 
                            style="background: linear-gradient(135deg, #3b82f6, #2563eb);">
                        Arrival
                    </button>
                    <button class="flex-1 px-3 py-2 text-xs font-semibold rounded-lg text-white" 
                            onclick="openAnnouncementModal({train_no: '${train.train_no}', type: 'departure'})" 
                            style="background: linear-gradient(135deg, #10b981, #059669);">
                        Departure
                    </button>
                    ${delayBtns}
                </div>
            </div>
        `;
    }).join('');
}

function filterTrains(filter) {
    currentFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-filter="${filter}"]`).classList.add('active');
    loadTrains();
}

async function searchTrains(query) {
    if (!query) {
        displayTrains(allTrains);
        return;
    }
    
    try {
        const data = await API.searchTrains(query);
        if (data.success) {
            displayTrains(data.results);
        }
    } catch (error) {
        Utils.handleError(error, 'Search failed');
    }
}

async function loadLanguages() {
    try {
        const data = await API.getConfigLanguages();
        if (data.success) {
            const langs = data.enabled_languages;
            
            // Populate main language selector
            const container = document.getElementById('langSelect');
            container.innerHTML = Object.keys(langs).map(code => {
                const lang = langs[code];
                const selected = selectedLanguages.includes(code) ? 'bg-blue-500' : 'glass';
                return `
                    <div class="lang-badge cursor-pointer px-3 sm:px-4 py-2 rounded-full transition text-white ${selected}" 
                         data-code="${code}" onclick="toggleLanguage('${code}', this)">
                        ${lang.name}
                    </div>
                `;
            }).join('');
            
            // Populate modal language selector
            const modalContainer = document.getElementById('modalLangSelect');
            modalContainer.innerHTML = Object.keys(langs).map(code => {
                const lang = langs[code];
                return `
                    <div class="modal-lang-badge cursor-pointer px-3 py-2 rounded-full transition text-sm glass" 
                         data-code="${code}" onclick="toggleModalLanguage('${code}', this)">
                        ${lang.name}
                    </div>
                `;
            }).join('');
        }
    } catch (error) {
        Utils.handleError(error, 'Failed to load languages');
    }
}

function toggleLanguage(code, element) {
    if (selectedLanguages.includes(code)) {
        selectedLanguages = selectedLanguages.filter(l => l !== code);
        element.classList.remove('bg-blue-500');
        element.classList.add('glass');
    } else {
        selectedLanguages.push(code);
        element.classList.remove('glass');
        element.classList.add('bg-blue-500');
    }
}

function toggleModalLanguage(code, element) {
    if (modalSelectedLanguages.includes(code)) {
        modalSelectedLanguages = modalSelectedLanguages.filter(l => l !== code);
        element.classList.remove('bg-blue-500');
        element.classList.add('glass');
    } else {
        modalSelectedLanguages.push(code);
        element.classList.remove('glass');
        element.classList.add('bg-blue-500');
    }
    updatePlayButtonState();
}

function updatePlayButtonState() {
    const playBtn = document.getElementById('playAnnouncementBtn');
    
    // Remove all state classes
    playBtn.classList.remove('processing', 'playing');
    
    // Disable if no languages selected OR if audio is currently processing
    if (modalSelectedLanguages.length === 0 || audioPlayer.isProcessing) {
        playBtn.disabled = true;
        playBtn.innerHTML = '🔊 Play';
    } else if (audioPlayer.isPlaying) {
        playBtn.disabled = false;
        playBtn.classList.add('playing');
        playBtn.innerHTML = '⏸️ Stop';
    } else {
        playBtn.disabled = false;
        playBtn.innerHTML = '🔊 Play';
    }
}

// MODAL FUNCTIONS

function openAnnouncementModal(announcementData) {
    console.log('[Modal] Opening with data:', announcementData);
    
    // Store the announcement data
    pendingAnnouncement = announcementData;
    
    // Reset modal state completely
    modalSelectedLanguages = [];
    
    // Reset all language badges
    document.querySelectorAll('.modal-lang-badge').forEach(badge => {
        badge.classList.remove('bg-blue-500');
        badge.classList.add('glass');
    });
    
    // Reset and disable play button
    const playBtn = document.getElementById('playAnnouncementBtn');
    playBtn.classList.remove('processing', 'playing');
    playBtn.innerHTML = '🔊 Play';
    playBtn.disabled = true;
    
    // Show modal
    document.getElementById('announcementModal').classList.add('active');
}

function closeAnnouncementModal() {
    console.log('[Modal] Closing');
    
    // Stop any playing audio and clear queue
    audioPlayer.forceStop();
    
    // Hide modal
    document.getElementById('announcementModal').classList.remove('active');
    
    // Reset state
    pendingAnnouncement = null;
    modalSelectedLanguages = [];
    
    // Reset all language badges
    document.querySelectorAll('.modal-lang-badge').forEach(badge => {
        badge.classList.remove('bg-blue-500');
        badge.classList.add('glass');
    });
    
    // Reset play button
    const playBtn = document.getElementById('playAnnouncementBtn');
    playBtn.classList.remove('processing', 'playing');
    playBtn.innerHTML = '🔊 Play';
    playBtn.disabled = true;
}

async function playModalAnnouncement() {
    const playBtn = document.getElementById('playAnnouncementBtn');
    
    // If audio is playing, stop it
    if (audioPlayer.isPlaying) {
        console.log('[Modal] Stopping playback');
        audioPlayer.forceStop();
        
        // Reset state
        modalSelectedLanguages = [];
        document.querySelectorAll('.modal-lang-badge').forEach(badge => {
            badge.classList.remove('bg-blue-500');
            badge.classList.add('glass');
        });
        
        playBtn.classList.remove('playing', 'processing');
        playBtn.innerHTML = '🔊 Play';
        playBtn.disabled = true;
        return;
    }
    
    // Check if we can start playback
    if (!pendingAnnouncement || modalSelectedLanguages.length === 0) {
        console.warn('[Modal] No announcement or languages selected');
        return;
    }
    
    if (audioPlayer.isBusy()) {
        console.warn('[Modal] Audio player is busy');
        return;
    }

    console.log('[Modal] Starting playback:', pendingAnnouncement, 'Languages:', modalSelectedLanguages);
    
    // Show processing state
    playBtn.classList.add('processing');
    playBtn.innerHTML = '<span class="spinner"></span>Processing...';
    playBtn.disabled = true;
    
    try {
        // Prepare announcement data with selected languages
        const announcementRequest = {
            ...pendingAnnouncement,
            targets: modalSelectedLanguages
        };
        
        console.log('[Modal] Sending request:', announcementRequest);
        
        // Execute announcement
        const data = await API.executeAnnouncement(announcementRequest);
        
        console.log('[Modal] Response:', data);
        
        if (data.success) {
            // Collect audio URLs in the order of selected languages
            const audioUrls = [];
            modalSelectedLanguages.forEach(lang => {
                if (data.translations[lang] && data.translations[lang].audio_url) {
                    audioUrls.push(data.translations[lang].audio_url);
                    console.log('[Modal] Added audio for', lang, ':', data.translations[lang].audio_url);
                }
            });
            
            if (audioUrls.length > 0) {
                // Remove processing state, add playing state
                playBtn.classList.remove('processing');
                playBtn.classList.add('playing');
                playBtn.innerHTML = '⏸️ Stop';
                playBtn.disabled = false;
                
                // Initialize audio player
                audioPlayer.initializePlayback('playAnnouncementBtn', '🔊 Play');
                
                console.log('[Modal] Starting playback of', audioUrls.length, 'files');
                await audioPlayer.startQueue(audioUrls);
                
                // After playback completes, reset the modal state
                modalSelectedLanguages = [];
                document.querySelectorAll('.modal-lang-badge').forEach(badge => {
                    badge.classList.remove('bg-blue-500');
                    badge.classList.add('glass');
                });
                playBtn.classList.remove('playing', 'processing');
                updatePlayButtonState();
            } else {
                playBtn.classList.remove('processing');
                updatePlayButtonState();
                alert('No audio files were generated');
            }
            
            loadStats();
        } else {
            playBtn.classList.remove('processing');
            updatePlayButtonState();
            alert('❌ Error: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        playBtn.classList.remove('processing');
        updatePlayButtonState();
        Utils.handleError(error, 'Failed to play announcement');
    }
}

// Setup custom announcement
function setupCustomAnnouncement() {
    const announceBtn = document.getElementById('announceCustomBtn');
    if (!announceBtn) return;
    
    // Set onclick handler
    announceBtn.onclick = announceCustom;
}

async function announceCustom() {
    const text = document.getElementById('customText').value.trim();
    if (!text) {
        alert('Please enter announcement text');
        return;
    }
    
    if (selectedLanguages.length === 0) {
        alert('Please select at least one language');
        return;
    }
    
    if (audioPlayer.isBusy()) {
        alert('Please wait for current playback to finish');
        return;
    }

    const announceBtn = document.getElementById('announceCustomBtn');
    const originalText = announceBtn.innerHTML;
    
    console.log('[Custom] Announcing:', text, 'Languages:', selectedLanguages);
    
    // Initialize audio player
    audioPlayer.initializePlayback('announceCustomBtn', originalText);
    
    try {
        const data = await API.executeAnnouncement({
            text: text,
            targets: selectedLanguages
        });
        
        if (data.success) {
            const audioUrls = [];
            selectedLanguages.forEach(lang => {
                if (data.translations[lang] && data.translations[lang].audio_url) {
                    audioUrls.push(data.translations[lang].audio_url);
                }
            });
            
            if (audioUrls.length > 0) {
                await audioPlayer.startQueue(audioUrls);
            } else {
                audioPlayer.reset();
                alert('No audio files were generated');
            }
            
            // Clear text field after successful execution
            document.getElementById('customText').value = '';
            loadStats();
        } else {
            audioPlayer.reset();
            alert('❌ Error: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        audioPlayer.reset();
        Utils.handleError(error, 'Failed to execute announcement');
    }
}

async function loadHistory() {
    const container = document.getElementById('historyList');
    container.innerHTML = '<div class="text-center text-gray-400 py-8">Loading history...</div>';
    
    try {
        const data = await API.getRecentAnnouncements();
        if (data.success) {
            displayHistory(data.announcements);
        } else {
            container.innerHTML = '<div class="text-center text-red-400 py-8">Failed to load history</div>';
        }
    } catch (error) {
        console.error('Load history error:', error);
        container.innerHTML = '<div class="text-center text-red-400 py-8">Error loading history</div>';
    }
}

function displayHistory(announcements) {
    const container = document.getElementById('historyList');
    
    if (announcements.length === 0) {
        container.innerHTML = '<div class="text-center text-gray-400 py-8">No announcements yet</div>';
        return;
    }
    
    container.innerHTML = announcements.map(ann => {
        const date = new Date(ann.created_at).toLocaleString();
        const targets = JSON.parse(ann.targets || '[]');
        
        return `
            <div class="glass rounded-xl p-4 sm:p-6">
                <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-3 gap-2">
                    <span class="text-xs text-gray-400">${date}</span>
                    <span class="px-2 py-1 text-xs rounded-full bg-green-500 bg-opacity-20 text-green-400">${ann.status}</span>
                </div>
                <p class="text-sm text-gray-300 mb-3">${ann.text}</p>
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-2">
                        ${targets.map(lang => `<span class="px-2 py-1 text-xs glass rounded-full text-white">${lang}</span>`).join('')}
                    </div>
                    <button class="btn-gradient px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap flex items-center space-x-2" 
                            onclick="openAnnouncementModal({text: '${ann.text.replace(/"/g, '&quot;')}', source_lang: '${ann.source_lang}'})">
                        <i data-lucide="volume-2" class="w-4 h-4"></i><span>Play Again</span>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    setTimeout(() => lucide.createIcons(), 100);
}

async function loadUsers() {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-gray-400">Loading users...</td></tr>';
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/auth/users`);
        const data = await response.json();
        
        if (data.success) {
            displayUsers(data.users);
        } else {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-red-400">Failed to load users</td></tr>';
        }
    } catch (error) {
        console.error('Load users error:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-red-400">Error loading users</td></tr>';
    }
}

function displayUsers(users) {
    const tbody = document.getElementById('usersTableBody');
    
    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8 text-gray-400">No users found</td></tr>';
        return;
    }
    
    tbody.innerHTML = users.map(user => {
        const date = new Date(user.created_at);
        const formattedDate = `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
        const roleBadge = user.role === 'admin' ? 'bg-red-500 bg-opacity-20 text-red-400' : 'bg-blue-500 bg-opacity-20 text-blue-400';
        const roleDisplay = user.role === 'admin' ? 'Admin' : 'User';
        const userData = JSON.stringify(user).replace(/"/g, '&quot;');
        const isAdmin = user.username === 'admin';
        
        return `
            <tr class="border-b border-gray-700 hover:bg-white hover:bg-opacity-5">
                <td class="px-4 py-3 text-center text-white font-semibold">${user.username}</td>
                <td class="px-4 py-3 text-center text-gray-300">${user.full_name || '-'}</td>
                <td class="px-4 py-3 text-center text-gray-300">${user.email || '-'}</td>
                <td class="px-4 py-3 text-center text-gray-300">${user.phone || '-'}</td>
                <td class="px-4 py-3 text-center"><span class="px-2 py-1 text-xs rounded-full font-semibold ${roleBadge}">${roleDisplay}</span></td>
                <td class="px-4 py-3 text-center text-gray-400 text-xs">${formattedDate}</td>
                <td class="px-4 py-3 text-center">
                    <div class="flex justify-center space-x-2">
                        ${!isAdmin ? `<button onclick='openEditUserModal(${userData})' class="px-3 py-1 bg-blue-500 bg-opacity-20 text-blue-400 rounded-lg text-xs hover:bg-opacity-30 transition">Edit</button>` : ''}
                        ${!isAdmin ? `<button onclick="deleteUser('${user.username}', ${user.id})" class="px-3 py-1 bg-red-500 bg-opacity-20 text-red-400 rounded-lg text-xs hover:bg-opacity-30 transition">Delete</button>` : '<span class="text-gray-500 text-xs">Protected</span>'}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function getTypeIconName(type) {
    const icons = {
        'arrival': 'train',
        'departure': 'train-front',
        'delay': 'alert-triangle',
        'platform_change': 'repeat',
        'cancellation': 'x-circle'
    };
    return icons[type] || 'megaphone';
}

function openEditUserModal(user) {
    document.getElementById('editUserId').value = user.id;
    document.getElementById('editUsername').value = user.username;
    document.getElementById('editFullName').value = user.full_name || '';
    document.getElementById('editEmail').value = user.email || '';
    document.getElementById('editPhone').value = user.phone || '';
    document.getElementById('editUserError').textContent = '';
    document.getElementById('editUserModal').classList.add('active');
}

function closeEditUserModal() {
    document.getElementById('editUserModal').classList.remove('active');
    document.getElementById('editUserError').textContent = '';
}

async function saveUserEdit() {
    const errorMsg = document.getElementById('editUserError');
    const username = document.getElementById('editUsername').value;
    const fullName = document.getElementById('editFullName').value.trim();
    const email = document.getElementById('editEmail').value.trim();
    const phone = document.getElementById('editPhone').value.trim();
    
    if (!fullName) {
        errorMsg.textContent = 'Full name is required';
        return;
    }
    
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorMsg.textContent = 'Invalid email format';
        return;
    }
    
    if (phone && !/^\d{10}$/.test(phone)) {
        errorMsg.textContent = 'Phone must be 10 digits';
        return;
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/auth/profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, full_name: fullName, email, phone })
        });
        
        const data = await response.json();
        
        if (data.success) {
            closeEditUserModal();
            loadUsers();
        } else {
            errorMsg.textContent = data.error || 'Update failed';
        }
    } catch (error) {
        errorMsg.textContent = 'Update failed';
        console.error('Update error:', error);
    }
}

async function deleteUser(username, userId) {
    if (!confirm(`Are you sure you want to delete user "${username}"?`)) {
        return;
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/auth/user/${userId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadUsers();
        } else {
            alert('Delete failed: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        alert('Delete failed');
        console.error('Delete error:', error);
    }
}

// Notices Management
let selectedNoticeType = 'notice';

function loadNoticesTab() {
    setupNoticeTypeButtons();
    setupAddNoticeButton();
    loadNoticesList();
}

function setupNoticeTypeButtons() {
    document.querySelectorAll('.notice-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.notice-type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedNoticeType = btn.dataset.type;
        });
    });
    setTimeout(() => lucide.createIcons(), 100);
}

function setupAddNoticeButton() {
    const addBtn = document.getElementById('addNoticeBtn');
    if (addBtn) {
        addBtn.onclick = addNotice;
    }
}

function setSuggestedNotice(text) {
    document.getElementById('noticeText').value = text;
}

async function addNotice() {
    const text = document.getElementById('noticeText').value.trim();
    if (!text) {
        alert('Please enter notice text');
        return;
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/admin/notices`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, type: selectedNoticeType })
        });
        
        const data = await response.json();
        if (data.success) {
            document.getElementById('noticeText').value = '';
            loadNoticesList();
        } else {
            alert('Failed to add notice: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Add notice error:', error);
        alert('Failed to add notice');
    }
}

async function loadNoticesList() {
    const container = document.getElementById('noticesList');
    container.innerHTML = '<div class="text-center text-gray-400 py-8">Loading notices...</div>';
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/admin/notices`);
        const data = await response.json();
        
        if (data.success) {
            displayNotices(data.notices);
        } else {
            container.innerHTML = '<div class="text-center text-red-400 py-8">Failed to load notices</div>';
        }
    } catch (error) {
        console.error('Load notices error:', error);
        container.innerHTML = '<div class="text-center text-red-400 py-8">Error loading notices</div>';
    }
}

function displayNotices(notices) {
    const container = document.getElementById('noticesList');
    
    if (notices.length === 0) {
        container.innerHTML = '<div class="text-center text-gray-400 py-8">No active notices</div>';
        return;
    }
    
    container.innerHTML = notices.map(notice => {
        const iconName = notice.type === 'emergency' ? 'siren' : notice.type === 'warning' ? 'alert-triangle' : 'megaphone';
        const typeColor = notice.type === 'emergency' ? 'text-red-400' : notice.type === 'warning' ? 'text-yellow-400' : 'text-blue-400';
        const date = new Date(notice.created_at).toLocaleString();
        
        return `
            <div class="glass rounded-xl p-4">
                <div class="flex items-start justify-between mb-2">
                    <div class="flex items-center space-x-2">
                        <i data-lucide="${iconName}" class="w-5 h-5 ${typeColor}"></i>
                        <span class="text-xs ${typeColor} font-semibold uppercase">${notice.type}</span>
                    </div>
                    <button onclick="deleteNotice(${notice.id})" class="px-3 py-1 bg-red-500 bg-opacity-20 text-red-400 rounded-lg text-xs hover:bg-opacity-30 transition">
                        Delete
                    </button>
                </div>
                <p class="text-sm text-white mb-2">${notice.text}</p>
                <p class="text-xs text-gray-400">${date}</p>
            </div>
        `;
    }).join('');
    setTimeout(() => lucide.createIcons(), 100);
}

async function deleteNotice(noticeId) {
    if (!confirm('Are you sure you want to delete this notice?')) {
        return;
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/admin/notices/${noticeId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        if (data.success) {
            loadNoticesList();
        } else {
            alert('Failed to delete notice');
        }
    } catch (error) {
        console.error('Delete notice error:', error);
        alert('Failed to delete notice');
    }
}

// Make functions globally accessible for onclick handlers
window.openAnnouncementModal = openAnnouncementModal;
window.closeAnnouncementModal = closeAnnouncementModal;
window.toggleLanguage = toggleLanguage;
window.toggleModalLanguage = toggleModalLanguage;
window.announceCustom = announceCustom;
window.openEditUserModal = openEditUserModal;
window.closeEditUserModal = closeEditUserModal;
window.deleteUser = deleteUser;
window.setSuggestedNotice = setSuggestedNotice;
window.deleteNotice = deleteNotice;

// SOS Alerts Management
async function loadSOSAlerts() {
    const container = document.getElementById('sosAlertsList');
    container.innerHTML = '<div class="text-center text-gray-400 py-8">Loading alerts...</div>';
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/sos/alerts?status=active`);
        const data = await response.json();
        
        if (data.success) {
            displaySOSAlerts(data.alerts);
        } else {
            container.innerHTML = '<div class="text-center text-red-400 py-8">Failed to load alerts</div>';
        }
    } catch (error) {
        console.error('Load SOS alerts error:', error);
        container.innerHTML = '<div class="text-center text-red-400 py-8">Error loading alerts</div>';
    }
}

function displaySOSAlerts(alerts) {
    const container = document.getElementById('sosAlertsList');
    
    if (alerts.length === 0) {
        container.innerHTML = '<div class="text-center text-gray-400 py-8"><i data-lucide="check-circle" class="w-12 h-12 mx-auto mb-2 text-green-400"></i><p>No active emergency alerts</p></div>';
        setTimeout(() => lucide.createIcons(), 100);
        return;
    }
    
    container.innerHTML = alerts.map(alert => {
        const typeIcons = {
            'medical': 'heart-pulse',
            'safety': 'shield-alert',
            'harassment': 'user-x',
            'accident': 'car-front',
            'other': 'help-circle'
        };
        const typeColors = {
            'medical': 'text-red-400',
            'safety': 'text-orange-400',
            'harassment': 'text-purple-400',
            'accident': 'text-yellow-400',
            'other': 'text-blue-400'
        };
        const icon = typeIcons[alert.type] || 'alert-octagon';
        const color = typeColors[alert.type] || 'text-red-400';
        const date = new Date(alert.created_at).toLocaleString();
        
        return `
            <div class="glass rounded-xl p-4 border-l-4 border-red-500">
                <div class="flex items-start justify-between mb-3">
                    <div class="flex items-center space-x-3">
                        <i data-lucide="${icon}" class="w-6 h-6 ${color}"></i>
                        <div>
                            <span class="font-bold text-white text-lg uppercase">${alert.type}</span>
                            <p class="text-xs text-gray-400">${date}</p>
                        </div>
                    </div>
                    <span class="px-3 py-1 text-xs rounded-full bg-red-500 bg-opacity-20 text-red-400 font-semibold animate-pulse">ACTIVE</span>
                </div>
                <div class="space-y-2 mb-3">
                    ${alert.user_name ? `<p class="text-sm text-gray-300"><span class="font-semibold">Name:</span> ${alert.user_name}</p>` : ''}
                    ${alert.user_phone ? `<p class="text-sm text-gray-300"><span class="font-semibold">Phone:</span> <a href="tel:${alert.user_phone}" class="text-blue-400 hover:underline">${alert.user_phone}</a></p>` : ''}
                    ${alert.user_email ? `<p class="text-sm text-gray-300"><span class="font-semibold">Email:</span> <a href="mailto:${alert.user_email}" class="text-blue-400 hover:underline">${alert.user_email}</a></p>` : ''}
                    ${alert.train_no ? `<p class="text-sm text-gray-300"><span class="font-semibold">Train:</span> ${alert.train_no}</p>` : ''}
                    ${alert.location ? `<p class="text-sm text-gray-300"><span class="font-semibold">Location:</span> ${alert.location}</p>` : ''}
                    ${alert.message ? `<p class="text-sm text-gray-300"><span class="font-semibold">Details:</span> ${alert.message}</p>` : ''}
                </div>
                <button onclick="resolveSOSAlert(${alert.id})" class="btn-gradient w-full px-4 py-2 text-white text-sm font-semibold rounded-lg transition flex items-center justify-center space-x-2">
                    <i data-lucide="check" class="w-4 h-4"></i><span>Mark as Resolved</span>
                </button>
            </div>
        `;
    }).join('');
    setTimeout(() => lucide.createIcons(), 100);
}

async function resolveSOSAlert(alertId) {
    if (!confirm('Mark this emergency alert as resolved?')) {
        return;
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}/sos/alert/${alertId}/resolve`, {
            method: 'POST'
        });
        
        const data = await response.json();
        if (data.success) {
            loadSOSAlerts();
        } else {
            alert('Failed to resolve alert');
        }
    } catch (error) {
        console.error('Resolve SOS alert error:', error);
        alert('Failed to resolve alert');
    }
}

window.resolveSOSAlert = resolveSOSAlert;