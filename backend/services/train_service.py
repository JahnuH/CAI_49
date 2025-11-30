import random
from datetime import datetime, timedelta

STATIONS = ["Mumbai Central", "Delhi Junction", "Bangalore City", "Chennai Central",
            "Kolkata Howrah", "Pune Junction", "Hyderabad Deccan", "Ahmedabad Junction"]
TRAIN_TYPES = ["Express", "Superfast", "Rajdhani", "Shatabdi"]

def generate_stops(origin, destination, scheduled_time):
    all_stations = [s for s in STATIONS if s not in [origin, destination]]
    num_stops = random.randint(3, 6)
    intermediate = random.sample(all_stations, min(num_stops, len(all_stations)))
    base_time = datetime.strptime(scheduled_time, '%H:%M')
    departed_count = random.randint(1, max(1, num_stops // 2))
    
    stops = [{'station': origin, 'arrival': None, 'departure': scheduled_time, 
              'platform': random.randint(1, 10), 'status': 'source'}]
    
    for i, station in enumerate(intermediate, 1):
        arrival_time = base_time + timedelta(minutes=30 * i)
        status = 'departed' if i <= departed_count else 'upcoming'
        stops.append({
            'station': station,
            'arrival': arrival_time.strftime('%H:%M'),
            'departure': (arrival_time + timedelta(minutes=random.randint(2, 5))).strftime('%H:%M') if status == 'departed' else None,
            'platform': random.randint(1, 10),
            'status': status
        })
    
    stops.append({
        'station': destination,
        'arrival': (base_time + timedelta(minutes=30 * (len(intermediate) + 1))).strftime('%H:%M'),
        'departure': None,
        'platform': random.randint(1, 10),
        'status': 'upcoming'
    })
    return stops

class TrainService:
    def __init__(self):
        self.trains = self._generate_trains()
    
    def _generate_trains(self):
        trains = []
        now = datetime.now()
        
        for i in range(20):
            train_no = f"{12000 + i}"
            train_type = random.choice(TRAIN_TYPES)
            origin = random.choice(STATIONS)
            dest = random.choice([s for s in STATIONS if s != origin])
            
            scheduled = now + timedelta(minutes=random.randint(-30, 180))
            delay = random.choice([0, 0, 0, 5, 10, 15, 20, 30])
            
            scheduled_time = scheduled.strftime('%H:%M')
            trains.append({
                'train_no': train_no,
                'name': f"{origin} {train_type}",
                'train_name': f"{origin} {train_type}",
                'origin': origin,
                'destination': dest,
                'scheduled_time': scheduled_time,
                'actual_time': (scheduled + timedelta(minutes=delay)).strftime('%H:%M'),
                'delay': delay,
                'platform': random.randint(1, 10),
                'status': 'Delayed' if delay > 0 else 'On Time',
                'type': 'arriving' if scheduled > now else 'departing',
                'stops': generate_stops(origin, dest, scheduled_time)
            })
        
        return sorted(trains, key=lambda x: x['scheduled_time'])
    
    def get_all_trains(self):
        return self.trains
    
    def get_train(self, train_no):
        return next((t for t in self.trains if t['train_no'] == train_no), None)
    
    def search(self, query):
        q = query.lower()
        return [t for t in self.trains if q in t['train_no'].lower() or 
                q in t['name'].lower() or q in t['origin'].lower() or 
                q in t['destination'].lower()]
    
    def get_delayed(self):
        return [t for t in self.trains if t['delay'] > 0]
