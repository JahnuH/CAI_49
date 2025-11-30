from services.train_service import TrainService
from config import STATION

class IVRSService:
    def __init__(self):
        self.train_service = TrainService()
        self.menu_structure = self._build_menu()
        self.train_query_mode = False
        self.train_number_buffer = ''
    
    def _build_menu(self):
        return {
            '1': {'text': 'Press 1 for train arrivals', 'response': self._get_arrival_info},
            '2': {'text': 'Press 2 for train departures', 'response': self._get_departure_info},
            '3': {'text': 'Press 3 for platform information', 'response': self._get_platform_info},
            '4': {'text': 'Press 4 for delayed trains', 'response': self._get_delay_info},
            '5': {'text': 'Press 5 for station facilities', 'response': self._get_facilities_info},
            '6': {'text': 'Press 6 for ticket booking', 'response': self._get_booking_info},
            '7': {'text': 'Press 7 for emergency services', 'response': self._get_emergency_info},
            '8': {'text': 'Press 8 for customer support', 'response': self._get_support_info},
            '9': {'text': 'Press 9 to check train status by number', 'response': self._start_train_query},
            '0': {'text': 'Press 0 for station information', 'response': self._get_general_info},
            '*': {'text': 'Press star to repeat menu', 'response': self._get_main_menu},
            '#': {'text': 'Press hash to end call', 'response': lambda: "Thank you for calling. Have a safe journey. Goodbye!"}
        }
    
    def get_main_menu(self):
        menu_items = [item['text'] for key, item in self.menu_structure.items() if key.isdigit()]
        intro = f"Welcome to {STATION['name']}. "
        return intro + ". ".join(menu_items) + ". To repeat menu, press star."
    
    def process_input(self, key):
        if self.train_query_mode:
            return self._handle_train_query(key)
        
        if key not in self.menu_structure:
            return {'success': False, 'response': "Invalid input. Please press a valid key.", 'valid_input': False}
        try:
            return {'success': True, 'response': self.menu_structure[key]['response'](), 'valid_input': True, 'key_pressed': key, 'train_query_mode': key == '9'}
        except:
            return {'success': False, 'response': "An error occurred. Please try again.", 'valid_input': True, 'train_query_mode': False}
    
    def _handle_train_query(self, key):
        if key == '*':
            self.train_query_mode = False
            self.train_number_buffer = ''
            return {'success': True, 'response': self._get_main_menu(), 'valid_input': True, 'train_query_mode': False}
        elif key == '#':
            if len(self.train_number_buffer) >= 4:
                response = self._get_train_status(self.train_number_buffer)
                self.train_number_buffer = ''
                self.train_query_mode = False
                return {'success': True, 'response': response, 'valid_input': True, 'train_query_mode': False}
            else:
                return {'success': False, 'response': "Please enter at least 4 digits. Press hash when done.", 'valid_input': True, 'train_query_mode': True}
        elif key.isdigit():
            self.train_number_buffer += key
            return {'success': True, 'response': '', 'valid_input': True, 'train_query_mode': True, 'silent': True}
        return {'success': False, 'response': "Invalid input. Enter train number digits.", 'valid_input': False, 'train_query_mode': True}
    
    def _get_main_menu(self):
        return self.get_main_menu()
    
    def _get_arrival_info(self):
        arriving = [t for t in self.train_service.get_all_trains() if t['type'] == 'arriving'][:3]
        if not arriving:
            return "No trains arriving soon. Press star for main menu."
        return "Upcoming arrivals. " + ". ".join([f"Train {t['train_no']}, {t['name']}, platform {t['platform']}, arriving {t['scheduled_time']}" for t in arriving]) + ". Press star for main menu."
    
    def _get_departure_info(self):
        departing = [t for t in self.train_service.get_all_trains() if t['type'] == 'departing'][:3]
        if not departing:
            return "No trains departing soon. Press star for main menu."
        return "Upcoming departures. " + ". ".join([f"Train {t['train_no']}, {t['name']}, platform {t['platform']}, departing {t['scheduled_time']}" for t in departing]) + ". Press star for main menu."
    
    def _get_delay_info(self):
        delayed = self.train_service.get_delayed()
        if not delayed:
            return "All trains are on time. Press star for main menu."
        return f"{len(delayed)} trains delayed. " + ". ".join([f"Train {t['train_no']}, {t['name']}, delayed {t['delay']} minutes" for t in delayed[:3]]) + ". Press star for main menu."
    
    def _get_platform_info(self):
        platforms = STATION['platforms']
        return f"This station has {len(platforms)} platforms, numbered {platforms[0]} to {platforms[-1]}. Press star for main menu."
    
    def _get_facilities_info(self):
        return "Station facilities. Waiting rooms on platforms 1 and 5. Restrooms available on all platforms. Food court in main concourse. Medical room on platform 1. Press star for main menu."
    
    def _get_support_info(self):
        return "For assistance, visit the inquiry counter in main concourse or contact any station staff member. Press star for main menu."
    
    def _get_emergency_info(self):
        return "In case of emergency, press the red button on any platform or call security at extension 100. Press star for main menu."
    
    def _get_general_info(self):
        return f"{STATION['name']}, station code {STATION['code']}, with {len(STATION['platforms'])} platforms. Press star for main menu."
    
    def _get_booking_info(self):
        return "For ticket booking, visit the ticket counter or use the official railway website and mobile app. Press star for main menu."
    
    def _start_train_query(self):
        self.train_query_mode = True
        self.train_number_buffer = ''
        return "Please enter the train number using the keypad. Press hash when done. Press star to cancel."
    
    def _get_train_status(self, train_no):
        train = self.train_service.get_train(train_no)
        if not train:
            return f"Train {train_no} not found. Press star for main menu."
        
        status = f"Train {train['train_no']}, {train['name']}, from {train['origin']} to {train['destination']}. "
        
        if train['type'] == 'arriving':
            status += f"Arriving at platform {train['platform']}, scheduled time {train['scheduled_time']}. "
        else:
            status += f"Departing from platform {train['platform']}, scheduled time {train['scheduled_time']}. "
        
        if train['delay'] > 0:
            status += f"Delayed by {train['delay']} minutes. "
        else:
            status += "Running on time. "
        
        status += "Press star for main menu."
        return status
