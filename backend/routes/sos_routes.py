from flask import Blueprint, request, jsonify
from models.database import get_conn

sos_bp = Blueprint('sos', __name__)

@sos_bp.route('/alert', methods=['POST'])
def create_sos_alert():
    data = request.get_json()
    user_id = data.get('user_id')
    user_name = data.get('user_name', '')
    user_email = data.get('user_email', '')
    user_phone = data.get('user_phone', '')
    emergency_type = data.get('type')
    train_no = data.get('train_no')
    location = data.get('location')
    message = data.get('message', '')
    
    if not emergency_type:
        return jsonify({'success': False, 'error': 'Emergency type required'}), 400
    
    conn = get_conn()
    c = conn.cursor()
    c.execute('''INSERT INTO sos_alerts 
                 (user_id, user_name, user_email, user_phone, type, train_no, location, message, status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
              (user_id, user_name, user_email, user_phone, emergency_type, train_no, location, message, 'active'))
    alert_id = c.lastrowid
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True,
        'alert_id': alert_id,
        'message': 'Emergency alert sent to railway staff'
    })

@sos_bp.route('/alerts')
def get_alerts():
    status = request.args.get('status', 'active')
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT * FROM sos_alerts WHERE status = ? ORDER BY created_at DESC', (status,))
    alerts = [dict(row) for row in c.fetchall()]
    conn.close()
    return jsonify({'success': True, 'alerts': alerts})

@sos_bp.route('/alert/<int:alert_id>/resolve', methods=['POST'])
def resolve_alert(alert_id):
    conn = get_conn()
    conn.execute('UPDATE sos_alerts SET status = ? WHERE id = ?', ('resolved', alert_id))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Alert resolved'})
