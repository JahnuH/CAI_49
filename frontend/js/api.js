class API {
    static async request(endpoint, options = {}) {
        const url = `${CONFIG.API_BASE}${endpoint}`;
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
        return response.json();
    }

    static async login(username, password, role) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password, role })
        });
    }

    static async getProfile(username) {
        return this.request(`/auth/profile?username=${username}`);
    }

    static async updateProfile(profileData) {
        return this.request('/auth/profile', {
            method: 'POST',
            body: JSON.stringify(profileData)
        });
    }

    static async getTrains(status = 'all') {
        return this.request(`/trains?status=${status}`);
    }

    static async getTrain(trainNo) {
        return this.request(`/trains/${trainNo}`);
    }

    static async searchTrains(query) {
        return this.request(`/trains/search?q=${encodeURIComponent(query)}`);
    }

    static async sendChatMessage(message, userId, language, username = null) {
        return this.request('/chatbot/message', {
            method: 'POST',
            body: JSON.stringify({ message, user_id: userId, language, username })
        });
    }

    static async getChatHistory(userId) {
        return this.request(`/chatbot/history/${userId}`);
    }

    static async clearChatHistory(userId) {
        return this.request(`/chatbot/clear/${userId}`, { method: 'POST' });
    }

    static async getIVRSMenu(language = 'en') {
        return this.request(`/ivrs/menu?language=${language}`);
    }

    static async pressIVRSKey(key, language = 'en') {
        return this.request('/ivrs/press', {
            method: 'POST',
            body: JSON.stringify({ key, language })
        });
    }

    static async getDashboardStats() {
        return this.request('/admin/dashboard/stats');
    }

    static async getSuggestions() {
        return this.request('/admin/announcements/suggestions');
    }

    static async getQuickAnnouncements() {
        return this.request('/admin/announcements/quick');
    }

    static async executeAnnouncement(announcementData) {
        return this.request('/admin/announcements/execute', {
            method: 'POST',
            body: JSON.stringify(announcementData)
        });
    }

    static async getRecentAnnouncements() {
        return this.request('/admin/announcements');
    }

    static async getLanguages() {
        return this.request('/languages');
    }

    static async getConfigLanguages() {
        return this.request('/admin/config/languages');
    }
}