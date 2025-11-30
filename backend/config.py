import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
env_path = os.path.join(os.path.dirname(BASE_DIR), '.env')
load_dotenv(env_path)
print(f"Loading .env from: {env_path}")
AUDIO_CACHE_DIR = os.path.join(BASE_DIR, 'audio_cache')
DB_PATH = os.path.join(BASE_DIR, 'railway.db')

os.makedirs(AUDIO_CACHE_DIR, exist_ok=True)

LANGUAGES = {
    'en': {'name': 'English', 'flag': '🇬🇧', 'gtts': 'en'},
    'hi': {'name': 'हिंदी', 'flag': '🇮🇳', 'gtts': 'hi'},
    'kn': {'name': 'ಕನ್ನಡ', 'flag': '🇮🇳', 'gtts': 'kn'},
    'te': {'name': 'తెలుగు', 'flag': '🇮🇳', 'gtts': 'te'},
    'ta': {'name': 'தமிழ்', 'flag': '🇮🇳', 'gtts': 'ta'},
    'fr': {'name': 'Français', 'flag': '🇫🇷', 'gtts': 'fr'}
}

STATION = {
    'name': 'Central Railway Station',
    'code': 'CRS',
    'platforms': list(range(1, 11)),
    'default_lang': 'en'
}

TEMPLATES = {
    'arrival': 'Attention please... Train number {train_no}—{train_name}—from {origin}, to {destination}... is now arriving, at platform {platform}.',
    'departure': 'Passengers, please note... Train number {train_no}—{train_name}—to {destination}... will depart from platform {platform}... in {time} minutes. Board immediately.',
    'delay': 'Important announcement... Train number {train_no}, {train_name}... is delayed by {delay} minutes. Expected arrival time... {actual_time}. We regret the inconvenience.',
    'platform_change': 'Attention passengers! Train {train_no}—{train_name}... platform has been changed... from platform {old_platform}... to platform {new_platform}. Please proceed accordingly.',
    'cancellation': 'Attention... Train number {train_no}, {train_name}... scheduled at {time}... has been cancelled. Kindly contact the enquiry counter.',
    'safety': 'For your safety... please stand behind the yellow line... Do not, cross the tracks. Your safety is our priority.',
    'covid': 'Dear passengers... maintain social distancing... and wear face masks at all times. Stay safe, stay healthy.'
}

GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', '')
SECRET_KEY = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')

print(f"GEMINI_API_KEY: '{GEMINI_API_KEY}'")
print(f"Length: {len(GEMINI_API_KEY)}, Valid: {bool(GEMINI_API_KEY and GEMINI_API_KEY != 'GEMINI_API_KEY_PLACEHOLDER')}")