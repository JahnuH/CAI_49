from config import TEMPLATES
from services.train_service import TrainService

class AnnouncementService:
    def __init__(self):
        self.train_service = TrainService()
    
    def generate(self, train_no, ann_type, **kwargs):
        train = self.train_service.get_train(train_no)
        if not train or ann_type not in TEMPLATES:
            return None
        try:
            data = {**train, **kwargs}
            if ann_type == 'departure' and 'time' not in data:
                data['time'] = 5
            return TEMPLATES[ann_type].format(**data)
        except KeyError:
            return None
    
    def get_suggestions(self):
        suggestions = []
        for train in self.train_service.get_all_trains()[:10]:
            if train['delay'] > 15:
                suggestions.append({
                    'type': 'delay', 'priority': 'high',
                    'train_no': train['train_no'], 'train_name': train['name'],
                    'text': self.generate(train['train_no'], 'delay'),
                    'reason': f"Delayed by {train['delay']} minutes"
                })
            elif train['type'] == 'arriving':
                suggestions.append({
                    'type': 'arrival', 'priority': 'medium',
                    'train_no': train['train_no'], 'train_name': train['name'],
                    'text': self.generate(train['train_no'], 'arrival'),
                    'reason': f"Arriving at {train['scheduled_time']}"
                })
        return suggestions[:10]
    
    def get_quick_announcements(self):
        return [
            {'id': 'safety', 'name': 'General Safety', 'icon': '🛡️', 'text': TEMPLATES['safety']},
            {'id': 'covid', 'name': 'COVID Safety', 'icon': '😷', 'text': TEMPLATES['covid']}
        ]
