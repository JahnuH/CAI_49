from flask import Flask, send_from_directory
from flask_cors import CORS
from config import AUDIO_CACHE_DIR
from routes.api_routes import api_bp
from routes.auth_routes import auth_bp
from routes.admin_routes import admin_bp
from routes.sos_routes import sos_bp

app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)

app.register_blueprint(api_bp, url_prefix='/api')
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(admin_bp, url_prefix='/api/admin')
app.register_blueprint(sos_bp, url_prefix='/api/sos')

@app.route('/')
def index():
    return send_from_directory('../frontend', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('../frontend', path)

@app.route('/audio/<filename>')
def serve_audio(filename):
    return send_from_directory(AUDIO_CACHE_DIR, filename)

if __name__ == '__main__':
    import os
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_ENV') != 'production'
    app.run(host='0.0.0.0', port=port, debug=debug)