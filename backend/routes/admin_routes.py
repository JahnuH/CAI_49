from flask import Blueprint, request, jsonify
from services import TranslationService, TTSService, TrainService, AnnouncementService
from models.database import save_announcement, get_recent_announcements, get_stats, log_event

admin_bp = Blueprint('admin', __name__)

translation_service = TranslationService()
tts_service = TTSService()
train_service = TrainService()
announcement_service = AnnouncementService()

@admin_bp.route('/announcements')
def admin_announcements():
    announcements = get_recent_announcements()
    return jsonify({'success': True, 'announcements': announcements})

@admin_bp.route('/announcements/suggestions')
def suggestions():
    sugs = announcement_service.get_suggestions()
    return jsonify({'success': True, 'suggestions': sugs})

@admin_bp.route('/announcements/quick')
def quick_announcements():
    quick = announcement_service.get_quick_announcements()
    return jsonify({'success': True, 'announcements': quick})

@admin_bp.route('/announcements/execute', methods=['POST'])
def execute_announcement():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'error': 'No data'}), 400
    
    targets = data.get('targets', ['en', 'hi'])
    
    if 'train_no' in data and 'type' in data:
        text = announcement_service.generate(data['train_no'], data['type'])
        if not text:
            return jsonify({'success': False, 'error': 'Could not generate announcement'}), 400
        source_lang = 'en'
    elif 'text' in data:
        text = data['text']
        source_lang = data.get('source_lang', 'en')
    else:
        return jsonify({'success': False, 'error': 'Either text or (train_no + type) required'}), 400
    
    translations = translation_service.translate(text, source_lang, targets)
    results = {}
    
    for lang, translated_text in translations.items():
        tts_result = tts_service.text_to_speech(translated_text, lang)
        results[lang] = {'text': translated_text, 'audio_url': tts_result.get('audio_url') if tts_result['success'] else None}
    
    aid = save_announcement(text, source_lang, targets)
    log_event('announcement', 'Admin announcement', {'id': aid})
    
    return jsonify({'success': True, 'announcement_id': aid, 'source_text': text, 'translations': results})

@admin_bp.route('/dashboard/stats')
def dashboard_stats():
    return jsonify({'success': True, 'stats': {
        'total_trains': len(train_service.get_all_trains()),
        'delayed_trains': len(train_service.get_delayed()),
        'total_announcements': get_stats()['total_announcements'],
        'system_status': 'operational'
    }})

@admin_bp.route('/config/languages')
def config_languages():
    from config import LANGUAGES
    return jsonify({'success': True, 'enabled_languages': LANGUAGES})

@admin_bp.route('/notices', methods=['GET'])
def get_notices():
    from models.database import get_active_notices
    notices = get_active_notices()
    return jsonify({'success': True, 'notices': notices})

@admin_bp.route('/notices', methods=['POST'])
def add_notice():
    from models.database import add_notice
    data = request.get_json()
    if not data or not data.get('text'):
        return jsonify({'success': False, 'error': 'Text required'}), 400
    notice_id = add_notice(data['text'], data.get('type', 'notice'))
    return jsonify({'success': True, 'notice_id': notice_id})

@admin_bp.route('/notices/<int:notice_id>', methods=['DELETE'])
def remove_notice(notice_id):
    from models.database import delete_notice
    delete_notice(notice_id)
    return jsonify({'success': True})