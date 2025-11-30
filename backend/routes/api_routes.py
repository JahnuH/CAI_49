from flask import Blueprint, request, jsonify
from services import TranslationService, TTSService, TrainService, ChatbotService, IVRSService
from models.database import get_user
from config import LANGUAGES

api_bp = Blueprint('api', __name__)

translation_service = TranslationService()
tts_service = TTSService()
train_service = TrainService()
chatbot_service = ChatbotService()
ivrs_service = IVRSService()

@api_bp.route('/health')
def health():
    return jsonify({'status': 'ok', 'languages': list(LANGUAGES.keys())})

@api_bp.route('/languages')
def languages():
    return jsonify({'success': True, 'languages': LANGUAGES})

@api_bp.route('/tts', methods=['POST'])
def text_to_speech():
    data = request.get_json()
    text = data.get('text')
    if not text:
        return jsonify({'success': False, 'error': 'No text provided'}), 400
    return jsonify(tts_service.text_to_speech(text, data.get('language', 'en')))

@api_bp.route('/trains')
def trains():
    status = request.args.get('status', 'all')
    trains = train_service.get_all_trains()
    
    if status == 'delayed':
        trains = train_service.get_delayed()
    elif status == 'arriving':
        trains = [t for t in trains if t['type'] == 'arriving']
    elif status == 'departing':
        trains = [t for t in trains if t['type'] == 'departing']
    
    return jsonify({'success': True, 'trains': trains})

@api_bp.route('/trains/<train_no>')
def train_detail(train_no):
    train = train_service.get_train(train_no)
    if not train:
        return jsonify({'success': False, 'error': 'Train not found'}), 404
    return jsonify({'success': True, 'train': train})

@api_bp.route('/trains/search')
def search_trains():
    query = request.args.get('q', '')
    if not query:
        return jsonify({'success': False, 'error': 'Query required'}), 400
    results = train_service.search(query)
    return jsonify({'success': True, 'results': results})

@api_bp.route('/chatbot/message', methods=['POST'])
def chatbot_message():
    data = request.get_json()
    message = data.get('message')
    if not message:
        return jsonify({'success': False, 'error': 'No message provided'}), 400
    
    user_id = data.get('user_id', 'default')
    language = data.get('language', 'en')
    
    # Get user info if username provided
    user_info = None
    username = data.get('username')
    if username:
        user_info = get_user(username)
    
    response_data = chatbot_service.get_response(message, user_id, language, user_info)
    
    if language != 'en':
        translated = translation_service.translate(response_data['response'], 'en', [language])
        response_data['response'] = translated.get(language, response_data['response'])
    
    tts_result = tts_service.text_to_speech(response_data['response'], language)
    response_data['audio_url'] = tts_result.get('audio_url') if tts_result['success'] else None
    return jsonify(response_data)

@api_bp.route('/chatbot/history/<user_id>')
def chatbot_history(user_id):
    history = chatbot_service.get_conversation_history(user_id)
    return jsonify({'success': True, 'history': history})

@api_bp.route('/chatbot/clear/<user_id>', methods=['POST'])
def chatbot_clear(user_id):
    chatbot_service.clear_history(user_id)
    return jsonify({'success': True, 'message': 'History cleared'})

@api_bp.route('/ivrs/menu')
def ivrs_menu():
    menu = ivrs_service.get_main_menu()
    language = request.args.get('language', 'en')
    
    if language != 'en':
        translated = translation_service.translate(menu, 'en', [language])
        menu = translated.get(language, menu)
    
    tts_result = tts_service.text_to_speech(menu, language)
    
    return jsonify({
        'success': True,
        'menu': menu,
        'audio_url': tts_result.get('audio_url') if tts_result['success'] else None
    })

@api_bp.route('/ivrs/press', methods=['POST'])
def ivrs_press():
    data = request.get_json()
    key = data.get('key')
    if not key:
        return jsonify({'success': False, 'error': 'No key provided'}), 400
    
    language = data.get('language', 'en')
    result = ivrs_service.process_input(key)
    
    if result['success']:
        response_text = result['response']
        if language != 'en':
            translated = translation_service.translate(response_text, 'en', [language])
            response_text = translated.get(language, response_text)
        tts_result = tts_service.text_to_speech(response_text, language)
        result['response'] = response_text
        result['audio_url'] = tts_result.get('audio_url') if tts_result['success'] else None
    return jsonify(result)