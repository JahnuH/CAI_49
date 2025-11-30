from flask import Blueprint, request, jsonify
from utils.auth import generate_token, get_user_role
from models.database import save_user, get_user

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'success': False, 'error': 'Missing credentials'}), 400
    
    role = get_user_role(username, password)
    if role:
        return jsonify({'success': True, 'token': generate_token(username, role), 'username': username, 'role': role})
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@auth_bp.route('/register', methods=['POST'])
def register():
    from models.database import create_user
    
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'success': False, 'error': 'Username and password required'}), 400
    if username.lower() == 'admin':
        return jsonify({'success': False, 'error': 'Username not available'}), 400
    if get_user(username):
        return jsonify({'success': False, 'error': 'Username already exists'}), 400
    
    if create_user(username, password, 'user', data.get('full_name'), data.get('email'), data.get('phone')):
        return jsonify({'success': True, 'token': generate_token(username, 'user'), 'username': username, 'role': 'user'})
    return jsonify({'success': False, 'error': 'Registration failed'}), 500

@auth_bp.route('/users', methods=['GET'])
def get_users():
    from models.database import get_all_users
    
    users = get_all_users()
    return jsonify({'success': True, 'users': users})

@auth_bp.route('/user/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    from models.database import get_conn
    
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT username FROM users WHERE id = ?', (user_id,))
    user = c.fetchone()
    
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404
    if user['username'] == 'admin':
        return jsonify({'success': False, 'error': 'Cannot delete admin'}), 403
    
    c.execute('DELETE FROM users WHERE id = ?', (user_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'User deleted'})

@auth_bp.route('/profile', methods=['GET'])
def get_profile():
    username = request.args.get('username')
    if not username:
        return jsonify({'success': False, 'error': 'Username required'}), 400
    user = get_user(username)
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404
    return jsonify({'success': True, 'profile': user})

@auth_bp.route('/profile', methods=['POST'])
def update_profile():
    data = request.get_json()
    username = data.get('username')
    if not username:
        return jsonify({'success': False, 'error': 'Username required'}), 400
    
    if save_user(username, data.get('role', 'user'), data.get('full_name'), data.get('email'), data.get('phone'), data.get('language', 'en')):
        return jsonify({'success': True, 'message': 'Profile updated'})
    return jsonify({'success': False, 'error': 'Update failed'}), 500

@auth_bp.route('/trains', methods=['POST'])
def save_trains():
    from models.database import save_tracked_trains
    data = request.get_json()
    username = data.get('username')
    trains = data.get('trains', [])
    if not username:
        return jsonify({'success': False, 'error': 'Username required'}), 400
    save_tracked_trains(username, trains)
    return jsonify({'success': True})