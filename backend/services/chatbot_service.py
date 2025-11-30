import google.generativeai as genai
from datetime import datetime
from config import GEMINI_API_KEY
from services.train_service import TrainService
from models.database import get_active_notices

class ChatbotService:
    def __init__(self):
        self.train_service = TrainService()
        self.conversation_history = {}
        self.model = None
        if GEMINI_API_KEY and GEMINI_API_KEY != "GEMINI_API_KEY_PLACEHOLDER":
            try:
                genai.configure(api_key=GEMINI_API_KEY)
                self.model = genai.GenerativeModel('gemini-2.5-flash')
                print("✓ Gemini AI initialized successfully with model: gemini-2.5-flash")
            except Exception as e:
                print(f"✗ Failed to initialize Gemini AI: {e}")
                self.model = None
        else:
            print("✗ Gemini API key not configured - using fallback responses")
    
    def _get_system_instruction(self):
        return """You are a helpful railway station assistant at Central Railway Station (CRS).

Your role:
- Provide accurate information about trains, schedules, platforms, delays, and station facilities
- Answer questions about specific trains, routes, timings, and platforms
- Help with station navigation, amenities, and services
- Provide real-time delay and status updates
- Be friendly, professional, and efficient

Response style:
- Keep responses brief (2-3 sentences) unless detailed info is requested
- Use bullet points for lists
- Always include train numbers, platforms, and times when relevant
- Proactively suggest related information
- Answer directly without unnecessary pleasantries

Station info:
- Platforms: 1-10
- Facilities: Waiting rooms, restrooms, food court, ticket counters, ATMs, medical room
- Languages supported: English, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi
- Emergency: Dial 139 or use SOS button in app"""
    
    def _get_context_prompt(self, user_message=""):
        trains = self.train_service.get_all_trains()
        delayed = self.train_service.get_delayed()
        notices = get_active_notices()
        
        context = f"""CURRENT STATUS:
- Total trains: {len(trains)}
- Delayed trains: {len(delayed)}
- Active notices: {len(notices)}
"""
        
        if delayed:
            context += "\nDELAYED TRAINS:\n"
            for t in delayed[:5]:
                context += f"- Train {t['train_no']} ({t['name']}): {t['delay']}min delay, Platform {t['platform']}\n"
        
        if notices:
            context += "\nIMPORTANT NOTICES:\n"
            for n in notices[:3]:
                context += f"- {n['text']}\n"
        
        # Add relevant train details if query mentions train number or station
        msg_lower = user_message.lower()
        relevant_trains = []
        
        for t in trains:
            if (t['train_no'] in user_message or 
                t['origin'].lower() in msg_lower or 
                t['destination'].lower() in msg_lower or
                any(word in msg_lower for word in ['all trains', 'train list', 'schedule'])):
                relevant_trains.append(t)
        
        if relevant_trains:
            context += "\nRELEVANT TRAINS:\n"
            for t in relevant_trains[:8]:
                context += f"- Train {t['train_no']} ({t['name']}): {t['origin']} → {t['destination']}, "
                context += f"Scheduled: {t['scheduled_time']}, Platform: {t['platform']}, Status: {t['status']}"
                if t['delay'] > 0:
                    context += f", Delayed by {t['delay']}min"
                context += "\n"
        
        return context
    
    def _fallback_response(self, message):
        msg = message.lower().strip()
        if any(w in msg for w in ['hello', 'hi', 'hey', 'start']):
            return "Hi! I can help with:\n• Train schedules & delays\n• Platform information\n• Station facilities\n\nWhat do you need?"
        if 'delay' in msg or 'late' in msg:
            delayed = self.train_service.get_delayed()
            if delayed:
                delay_list = "\n".join([f"• Train {t['train_number']}: {t['delay_minutes']}min" for t in delayed[:5]])
                return f"{len(delayed)} trains delayed:\n{delay_list}"
            return "All trains on time! ✓"
        if 'platform' in msg:
            return "Please share your train number (e.g., 12345) to check platform info."
        if any(w in msg for w in ['thank', 'thanks', 'bye']):
            return "Safe travels! 🚆"
        return "I can help with train info, delays, platforms, and facilities. What would you like to know?"
    
    def get_response(self, user_message, user_id="default", language="en", user_info=None):
        if user_id not in self.conversation_history:
            self.conversation_history[user_id] = []
        
        timestamp = datetime.now().isoformat()
        self.conversation_history[user_id].append({'role': 'user', 'message': user_message, 'timestamp': timestamp})
        
        try:
            if self.model:
                print(f"[Gemini] Processing message: {user_message[:50]}...")
                context = self._get_context_prompt(user_message)
                
                # Add user context if available
                if user_info:
                    context += f"\nUSER INFO: {user_info.get('full_name', 'Guest')}"
                    if user_info.get('tracked_trains'):
                        context += f", Tracking trains: {user_info.get('tracked_trains')}"
                
                # Include recent conversation history
                recent_history = self.conversation_history[user_id][-6:] if len(self.conversation_history[user_id]) > 1 else []
                history_text = "\n".join([f"{h['role'].title()}: {h['message']}" for h in recent_history[:-1]]) if recent_history else ""
                
                system_prompt = self._get_system_instruction()
                prompt = f"{system_prompt}\n\n{context}\n\n{history_text}\n\nUser: {user_message}\n\nAssistant:"
                response = self.model.generate_content(prompt)
                bot_response = response.text.strip()
                print(f"[Gemini] Response generated successfully ({len(bot_response)} chars)")
            else:
                print(f"[Fallback] Using fallback response for: {user_message[:50]}...")
                bot_response = self._fallback_response(user_message)
        except Exception as e:
            print(f"[Error] Gemini API error: {e} - Using fallback")
            bot_response = self._fallback_response(user_message)
        
        self.conversation_history[user_id].append({'role': 'bot', 'message': bot_response, 'timestamp': timestamp})
        return {'success': True, 'response': bot_response, 'language': language, 'timestamp': timestamp}
    
    def get_conversation_history(self, user_id):
        return self.conversation_history.get(user_id, [])
    
    def clear_history(self, user_id):
        if user_id in self.conversation_history:
            del self.conversation_history[user_id]
