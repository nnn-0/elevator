from flask import Flask, render_template, request, jsonify, session
import random
from datetime import datetime
import json

app = Flask(__name__)
app.secret_key = 'kone-smart-elevator-2024'

# In-memory storage (replace with SQLite in production)
user_sessions = {}
elevator_state = {
    'current_floor': 1,
    'target_floor': None,
    'door_open': True,
    'moving': False,
    'emotion': 'neutral'
}

emotions_data = {
    'happy': {'color': '#FFD700', 'emoji': '😊', 'light': '#FFE55C'},
    'sad': {'color': '#4A90E2', 'emoji': '😢', 'light': '#6BA3E8'},
    'neutral': {'color': '#10B981', 'emoji': '😐', 'light': '#34D399'},
    'excited': {'color': '#F59E0B', 'emoji': '🤩', 'light': '#FBBF24'},
    'stressed': {'color': '#EF4444', 'emoji': '😰', 'light': '#F87171'}
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/start-session', methods=['POST'])
def start_session():
    session_id = f"session_{datetime.now().timestamp()}"
    user_sessions[session_id] = {
        'messages': [],
        'emotion': 'neutral',
        'music_playing': False
    }
    return jsonify({
        'success': True,
        'session_id': session_id,
        'message': "👋 Hey there! Welcome aboard! I'm KONE AI, your smart elevator assistant. Please step in!"
    })

@app.route('/api/detect-emotion', methods=['POST'])
def detect_emotion():
    # Simulate emotion detection (In production, integrate OpenCV/TensorFlow)
    emotions = ['happy', 'sad', 'neutral', 'excited', 'stressed']
    detected_emotion = random.choice(emotions)
    elevator_state['emotion'] = detected_emotion
    
    emotion_messages = {
        'happy': f"{emotions_data[detected_emotion]['emoji']} I can see you're in a great mood! That's wonderful! Which floor are you heading to?",
        'excited': f"{emotions_data[detected_emotion]['emoji']} You're radiating positive energy! Where to today?",
        'sad': f"{emotions_data[detected_emotion]['emoji']} You seem a bit down today. Don't worry, I'm here to cheer you up! Where to?",
        'stressed': f"{emotions_data[detected_emotion]['emoji']} You look stressed! Let me make this ride relaxing. Which floor?",
        'neutral': f"{emotions_data[detected_emotion]['emoji']} You're looking composed! Where would you like to go?"
    }
    
    return jsonify({
        'success': True,
        'emotion': detected_emotion,
        'emotion_data': emotions_data[detected_emotion],
        'message': emotion_messages[detected_emotion]
    })

@app.route('/api/close-doors', methods=['POST'])
def close_doors():
    elevator_state['door_open'] = False
    return jsonify({
        'success': True,
        'message': "🎥 I can see you! Looking good! Where would you like to go today?"
    })

@app.route('/api/select-floor', methods=['POST'])
def select_floor():
    data = request.json
    target_floor = data.get('floor')
    current_floor = elevator_state['current_floor']
    
    if target_floor == current_floor:
        return jsonify({
            'success': False,
            'message': "You're already on this floor!"
        })
    
    elevator_state['target_floor'] = target_floor
    elevator_state['moving'] = True
    
    return jsonify({
        'success': True,
        'message': f"🎯 Roger that! Floor {target_floor} coming right up! Let me start moving...",
        'current_floor': current_floor,
        'target_floor': target_floor
    })

@app.route('/api/move-elevator', methods=['POST'])
def move_elevator():
    if not elevator_state['moving']:
        return jsonify({'success': False, 'message': 'Elevator not moving'})
    
    current = elevator_state['current_floor']
    target = elevator_state['target_floor']
    
    if current < target:
        elevator_state['current_floor'] += 1
    elif current > target:
        elevator_state['current_floor'] -= 1
    
    arrived = elevator_state['current_floor'] == target
    if arrived:
        elevator_state['moving'] = False
        elevator_state['door_open'] = True
        
    return jsonify({
        'success': True,
        'current_floor': elevator_state['current_floor'],
        'arrived': arrived,
        'moving': elevator_state['moving']
    })

@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    user_message = data.get('message', '').lower()
    emotion = elevator_state.get('emotion', 'neutral')
    
    # AI Response Logic
    if 'floor' in user_message or any(str(i) in user_message for i in range(1, 11)):
        floor_num = next((i for i in range(1, 11) if str(i) in user_message), None)
        if floor_num:
            response = f"🎯 Going to floor {floor_num}! Let me take you there."
        else:
            response = "Which floor would you like? Just tell me the number!"
            
    elif 'music' in user_message or 'song' in user_message:
        response = "🎶 Playing some smooth tunes for you! Enjoy the ride!"
        
    elif 'girlfriend' in user_message or 'boyfriend' in user_message:
        response = "💔 Ah, relationship troubles? I'm here to listen! Sometimes talking helps. Want to share more?"
        
    elif 'happy' in user_message or 'good' in user_message:
        response = "😊 That's great to hear! Positive energy is contagious! Keep spreading it!"
        
    elif 'sad' in user_message or 'bad' in user_message:
        response = "💙 I'm sorry you're feeling down. Remember, tough times don't last, but tough people do! You've got this!"
        
    elif 'joke' in user_message:
        jokes = [
            "😄 Why did the elevator break up with the stairs? Because it had too many ups and downs! 😂",
            "🤣 What did the elevator say to its friend? I think I'm coming down with something!",
            "😆 Why don't elevators ever get tired? They're always up for anything!"
        ]
        response = random.choice(jokes)
        
    elif 'stress' in user_message or 'tired' in user_message:
        response = "🧘 Take a deep breath. This ride is your moment to relax. You're doing great!"
        
    else:
        contextual_responses = [
            "🤔 That's interesting! Tell me more! I'm all ears during our ride together!",
            "💭 I hear you! Sometimes it helps to talk things out.",
            "✨ You know, every journey is special. What's on your mind?",
            "🌟 I'm here to make your ride better! What can I do for you?"
        ]
        response = random.choice(contextual_responses)
    
    return jsonify({
        'success': True,
        'response': response,
        'emotion': emotion
    })

@app.route('/api/toggle-music', methods=['POST'])
def toggle_music():
    session_data = user_sessions.get('current', {})
    music_playing = not session_data.get('music_playing', False)
    session_data['music_playing'] = music_playing
    
    return jsonify({
        'success': True,
        'music_playing': music_playing,
        'message': "🎵 Music paused!" if not music_playing else "🎶 Playing relaxing music for you!"
    })

@app.route('/api/elevator-state', methods=['GET'])
def get_elevator_state():
    return jsonify(elevator_state)

if __name__ == '__main__':
    app.run(debug=True, port=5000)