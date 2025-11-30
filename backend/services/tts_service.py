import os
import hashlib
from gtts import gTTS
from config import AUDIO_CACHE_DIR, LANGUAGES

class TTSService:
    def text_to_speech(self, text, lang='en'):
        try:
            audio_hash = hashlib.md5(f"{text}_{lang}".encode()).hexdigest()
            filename = f"{audio_hash}.mp3"
            filepath = os.path.join(AUDIO_CACHE_DIR, filename)
            
            if os.path.exists(filepath):
                return {'success': True, 'audio_url': f'/audio/{filename}'}
            
            gtts_lang = LANGUAGES.get(lang, {}).get('gtts', 'en')
            gTTS(text=text, lang=gtts_lang, slow=False).save(filepath)
            return {'success': True, 'audio_url': f'/audio/{filename}'}
        except Exception as e:
            return {'success': False, 'error': str(e)}