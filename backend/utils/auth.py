import jwt
from datetime import datetime, timedelta
from config import SECRET_KEY
from models.database import verify_user_credentials

def generate_token(username, role):
    payload = {
        'username': username,
        'role': role,
        'exp': datetime.utcnow() + timedelta(hours=24)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

def get_user_role(username, password):
    user = verify_user_credentials(username, password)
    return user['role'] if user else None