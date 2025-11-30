class AudioPlayer {
    constructor() {
        this.currentAudio = null;
        this.audioQueue = [];
        this.isPlaying = false;
        this.isProcessing = false;
        this.currentButtonId = null;
        this.originalButtonText = null;
        this.stopRequested = false;
    }

    initializePlayback(buttonId, originalText) {
        console.log('[AudioPlayer] Initializing playback', { buttonId, originalText });
        
        // Stop any existing playback first
        this.forceStop();
        
        this.currentButtonId = buttonId;
        this.originalButtonText = originalText;
        this.isProcessing = true;
        this.stopRequested = false;
        
        this.updateButtonState('⏳ Processing...');
    }

    async startQueue(audioUrls) {
        if (!audioUrls || audioUrls.length === 0) {
            console.warn('[AudioPlayer] No audio URLs provided');
            this.reset();
            return;
        }

        console.log('[AudioPlayer] Starting queue with', audioUrls.length, 'files');
        
        this.audioQueue = [...audioUrls];
        this.isProcessing = false;
        this.isPlaying = true;
        
        this.updateButtonState('⏸️ Stop');
        
        // Play queue sequentially
        await this.playQueueSequentially();
        
        // Reset after completion
        if (!this.stopRequested) {
            this.reset();
        }
    }

    async playQueueSequentially() {
        for (let i = 0; i < this.audioQueue.length; i++) {
            if (this.stopRequested) {
                console.log('[AudioPlayer] Stop requested, aborting queue');
                break;
            }

            const audioUrl = this.audioQueue[i];
            console.log(`[AudioPlayer] Playing ${i + 1}/${this.audioQueue.length}:`, audioUrl);
            
            await this.playAudioFile(audioUrl);
            
            // Small delay between tracks
            if (i < this.audioQueue.length - 1 && !this.stopRequested) {
                await this.delay(500);
            }
        }
    }

    playAudioFile(audioUrl) {
        return new Promise((resolve) => {
            if (this.stopRequested) {
                resolve();
                return;
            }

            const fullUrl = audioUrl.startsWith('http') ? audioUrl : `${CONFIG.AUDIO_BASE}${audioUrl}`;
            const audio = new Audio(fullUrl);
            
            audio.onended = () => {
                console.log('[AudioPlayer] Audio ended');
                this.currentAudio = null;
                resolve();
            };
            
            audio.onerror = (err) => {
                console.error('[AudioPlayer] Audio error:', err);
                this.currentAudio = null;
                resolve();
            };
            
            audio.play().catch(err => {
                console.error('[AudioPlayer] Playback error:', err);
                resolve();
            });
            
            this.currentAudio = audio;
        });
    }

    forceStop() {
        console.log('[AudioPlayer] Force stopping');
        
        this.stopRequested = true;
        this.isPlaying = false;
        this.isProcessing = false;
        
        if (this.currentAudio) {
            try {
                this.currentAudio.pause();
                this.currentAudio.currentTime = 0;
            } catch (e) {
                console.error('[AudioPlayer] Error stopping audio:', e);
            }
            this.currentAudio = null;
        }
        
        this.audioQueue = [];
    }

    stop() {
        console.log('[AudioPlayer] User stop requested');
        this.forceStop();
        this.reset();
    }

    reset() {
        console.log('[AudioPlayer] Resetting state');
        
        this.forceStop();
        
        if (this.currentButtonId && this.originalButtonText) {
            this.updateButtonState(this.originalButtonText);
        }
        
        this.currentButtonId = null;
        this.originalButtonText = null;
        this.stopRequested = false;
    }

    updateButtonState(text) {
        if (this.currentButtonId) {
            const button = document.getElementById(this.currentButtonId);
            if (button) {
                button.innerHTML = text;
                
                // Update onclick handler and disabled state based on text
                if (text.includes('Stop')) {
                    button.onclick = () => {
                        // When stopping from modal, we want to trigger the same function
                        // that will handle cleanup properly
                        if (this.currentButtonId === 'playAnnouncementBtn') {
                            window.playModalAnnouncement();
                        } else {
                            this.stop();
                        }
                    };
                    button.disabled = false;
                } else if (text.includes('Processing')) {
                    button.disabled = true;
                } else {
                    button.disabled = button.innerHTML.includes('Play') && 
                                    this.currentButtonId === 'playAnnouncementBtn';
                }
            }
        }
    }

    isBusy() {
        return this.isPlaying || this.isProcessing;
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    play(audioUrl) {
        this.forceStop();
        const fullUrl = audioUrl.startsWith('http') ? audioUrl : `${CONFIG.AUDIO_BASE}${audioUrl}`;
        this.currentAudio = new Audio(fullUrl);
        
        return this.currentAudio.play().catch(err => {
            console.error('[AudioPlayer] Playback error:', err);
        });
    }
}

const Utils = {
    formatTime(dateString) {
        const date = new Date(dateString);
        return date.toLocaleTimeString();
    },

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString();
    },

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    showNotification(message, type = 'info') {
        console.log(`[${type.toUpperCase()}] ${message}`);
    },

    handleError(error, userMessage = 'An error occurred') {
        console.error('Error:', error);
        alert(userMessage);
    },

    generateId() {
        return 'btn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
};

const audioPlayer = new AudioPlayer();