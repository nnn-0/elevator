// State Management
let state = {
    sessionId: null,
    aiActive: false,
    doorOpen: true,
    currentFloor: 1,
    targetFloor: null,
    moving: false,
    emotion: 'neutral',
    musicPlaying: false,
    messages: []
};

const emotions = {
    happy: { color: '#FFD700', emoji: '😊', light: '#FFE55C' },
    sad: { color: '#4A90E2', emoji: '😢', light: '#6BA3E8' },
    neutral: { color: '#10B981', emoji: '😐', light: '#34D399' },
    excited: { color: '#F59E0B', emoji: '🤩', light: '#FBBF24' },
    stressed: { color: '#EF4444', emoji: '😰', light: '#F87171' }
};

// API Functions
async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(endpoint, options);
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        return { success: false, error: error.message };
    }
}

// Start Experience
async function startExperience() {
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');
    
    // Initialize session
    const result = await apiCall('/api/start-session', 'POST');
    if (result.success) {
        state.sessionId = result.session_id;
        addAiMessage(result.message);
        state.doorOpen = true;
        document.getElementById('doorOpenView').classList.remove('hidden');
    }
}

// Close Doors
async function closeDoors() {
    const doorLeft = document.getElementById('doorLeft');
    const doorRight = document.getElementById('doorRight');
    const doorOpenView = document.getElementById('doorOpenView');
    const closeDoorBtn = document.getElementById('closeDoorBtn');
    
    closeDoorBtn.disabled = true;
    
    // Close doors animation
    doorLeft.classList.add('open');
    doorRight.classList.add('open');
    
    setTimeout(() => {
        doorOpenView.classList.add('hidden');
        state.doorOpen = false;
    }, 1000);
    
    setTimeout(async () => {
        // Show person
        document.getElementById('personContainer').classList.remove('hidden');
        
        // Detect emotion
        const emotionResult = await apiCall('/api/detect-emotion', 'POST');
        if (emotionResult.success) {
            state.emotion = emotionResult.emotion;
            updateEmotion(emotionResult.emotion, emotionResult.emotion_data);
            addAiMessage(emotionResult.message);
            
            // Show features and floor panel
            document.getElementById('featuresCard').classList.remove('hidden');
            document.getElementById('floorPanel').classList.remove('hidden');
            generateFloorButtons();
            
            // Enable chat
            enableChat();
            updateAiStatus(true);
        }
    }, 2000);
    
    // Close API call
    await apiCall('/api/close-doors', 'POST');
}

// Update Emotion
function updateEmotion(emotion, emotionData) {
    const emotionEmoji = document.getElementById('emotionEmoji');
    const emotionText = document.getElementById('emotionText');
    const ambientLight = document.getElementById('ambientLight');
    const elevatorCard = document.getElementById('elevatorCard');
    
    emotionEmoji.textContent = emotionData.emoji;
    emotionText.textContent = emotion.toUpperCase();
    
    ambientLight.style.background = `radial-gradient(circle, ${emotionData.light} 0%, transparent 70%)`;
    elevatorCard.style.backgroundColor = `${emotionData.light}20`;
}

// Generate Floor Buttons
function generateFloorButtons() {
    const container = document.getElementById('floorButtons');
    container.innerHTML = '';
    
    for (let i = 1; i <= 10; i++) {
        const btn = document.createElement('button');
        btn.className = 'floor-btn available';
        btn.innerHTML = `${i}<div class="floor-label"></div>`;
        btn.onclick = () => selectFloor(i);
        btn.id = `floor-btn-${i}`;
        container.appendChild(btn);
    }
    
    updateFloorButtons();
}

// Update Floor Buttons
function updateFloorButtons() {
    for (let i = 1; i <= 10; i++) {
        const btn = document.getElementById(`floor-btn-${i}`);
        if (!btn) continue;
        
        const label = btn.querySelector('.floor-label');
        
        if (i === state.currentFloor) {
            btn.className = 'floor-btn current';
            label.textContent = 'Current';
        } else if (i === state.targetFloor) {
            btn.className = 'floor-btn target';
            label.textContent = 'Target';
        } else if (state.moving) {
            btn.className = 'floor-btn disabled';
            label.textContent = '';
        } else {
            btn.className = 'floor-btn available';
            label.textContent = '';
        }
    }
}

// Select Floor
async function selectFloor(floor) {
    if (state.moving || floor === state.currentFloor) return;
    
    state.targetFloor = floor;
    addUserMessage(`Going to Floor ${floor}`);
    
    const result = await apiCall('/api/select-floor', 'POST', { floor: floor });
    if (result.success) {
        addAiMessage(result.message);
        updateFloorButtons();
        
        setTimeout(() => {
            state.moving = true;
            startMoving(floor);
        }, 1500);
    }
}

// Start Moving
function startMoving(targetFloor) {
    const movementIndicator = document.getElementById('movementIndicator');
    movementIndicator.classList.remove('hidden');
    
    const direction = state.currentFloor < targetFloor ? 'up' : 'down';
    movementIndicator.textContent = direction === 'up' ? '⬆️ GOING UP' : '⬇️ GOING DOWN';
    
    // Conversation during ride
    setTimeout(() => {
        const conversationStarters = {
            'sad': "💭 Hey, I noticed you seem a bit off. Want to talk about it? Or should I play some relaxing music?",
            'stressed': "🧘 Take a deep breath. This ride is your moment to relax. You're doing great!",
            'happy': "🎵 You're radiating positive energy! Want me to play some upbeat music to match your vibe?",
            'excited': "✨ Your energy is contagious! What's making you so happy today?",
            'neutral': "💬 We have a few seconds together! Want to chat, listen to music, or just enjoy the ride?"
        };
        
        addAiMessage(conversationStarters[state.emotion] || conversationStarters['neutral']);
    }, 1000);
    
    // Move floor by floor
    const interval = setInterval(async () => {
        const result = await apiCall('/api/move-elevator', 'POST');
        
        if (result.success) {
            state.currentFloor = result.current_floor;
            updateFloorDisplay(state.currentFloor);
            updateFloorButtons();
            
            if (result.arrived) {
                clearInterval(interval);
                arriveAtFloor();
            }
        }
    }, 2000);
}

// Arrive at Floor
function arriveAtFloor() {
    state.moving = false;
    const movementIndicator = document.getElementById('movementIndicator');
    movementIndicator.classList.add('hidden');
    
    addAiMessage(`✅ We've arrived at Floor ${state.targetFloor}! Hope you enjoyed the ride!`);
    
    setTimeout(() => {
        const farewellMessages = {
            'sad': "🌟 Remember, every day is a new opportunity! Have a great one!",
            'stressed': "💆 Take care of yourself! Remember to breathe and relax.",
            'happy': "😊 Have a wonderful day ahead! Keep smiling!",
            'excited': "🎉 Keep that amazing energy! Have a fantastic day!",
            'neutral': "😊 Have a wonderful day ahead! See you next time!"
        };
        
        addAiMessage(farewellMessages[state.emotion] || farewellMessages['neutral']);
        
        // Open doors
        setTimeout(() => {
            openDoors();
        }, 1500);
    }, 1500);
}

// Open Doors
function openDoors() {
    const doorLeft = document.getElementById('doorLeft');
    const doorRight = document.getElementById('doorRight');
    const doorOpenView = document.getElementById('doorOpenView');
    
    doorLeft.classList.remove('open');
    doorRight.classList.remove('open');
    doorOpenView.classList.remove('hidden');
    
    state.doorOpen = true;
    state.targetFloor = null;
    updateFloorButtons();
    
    // Hide person
    document.getElementById('personContainer').classList.add('hidden');
}

// Update Floor Display
function updateFloorDisplay(floor) {
    document.getElementById('floorNumber').textContent = floor;
    document.getElementById('headerFloorDisplay').textContent = floor;
}

// Chat Functions
function enableChat() {
    document.getElementById('userInput').disabled = false;
    document.getElementById('sendBtn').disabled = false;
}

function addAiMessage(text) {
    addMessage('ai', text);
    showAiSpeaking();
}

function addUserMessage(text) {
    addMessage('user', text);
}

function addMessage(type, text) {
    const container = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    
    const time = new Date().toLocaleTimeString();
    
    messageDiv.innerHTML = `
        <div class="message-content">
            <div class="message-text">${text}</div>
            <div class="message-time">${time}</div>
        </div>
    `;
    
    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
    
    state.messages.push({ type, text, time });
}

function showAiSpeaking() {
    const aiSpeaking = document.getElementById('aiSpeaking');
    aiSpeaking.classList.remove('hidden');
    
    setTimeout(() => {
        aiSpeaking.classList.add('hidden');
    }, 2000);
}

async function sendMessage() {
    const input = document.getElementById('userInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    addUserMessage(message);
    input.value = '';
    
    // Send to API
    const result = await apiCall('/api/chat', 'POST', { message: message });
    
    if (result.success) {
        setTimeout(() => {
            addAiMessage(result.response);
            
            // Check if message contains floor number
            const floorMatch = message.match(/\d+/);
            if (floorMatch && (message.toLowerCase().includes('floor') || message.toLowerCase().includes('go'))) {
                const floor = parseInt(floorMatch[0]);
                if (floor >= 1 && floor <= 10) {
                    setTimeout(() => {
                        selectFloor(floor);
                    }, 1000);
                }
            }
        }, 500);
    }
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

// Feature Functions
async function toggleMusic() {
    const result = await apiCall('/api/toggle-music', 'POST');
    
    if (result.success) {
        state.musicPlaying = result.music_playing;
        const visualizer = document.getElementById('musicVisualizer');
        const musicBtn = document.getElementById('musicBtn');
        
        if (state.musicPlaying) {
            visualizer.classList.remove('hidden');
            musicBtn.classList.add('active');
            musicBtn.querySelector('p').textContent = 'Stop Music';
            addAiMessage(result.message);
        } else {
            visualizer.classList.add('hidden');
            musicBtn.classList.remove('active');
            musicBtn.querySelector('p').textContent = 'Play Music';
            addAiMessage(result.message);
        }
    }
}

function tellJoke() {
    const jokes = [
        "😄 Why did the elevator break up with the stairs? Because it had too many ups and downs! 😂",
        "🤣 What did the elevator say to its friend? I think I'm coming down with something!",
        "😆 Why don't elevators ever get tired? They're always up for anything!",
        "😅 What's an elevator's favorite type of music? Lift music!",
        "🤪 Why was the elevator feeling down? It had been pushed around all day!"
    ];
    
    const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
    addAiMessage(randomJoke);
}

function emergency() {
    addAiMessage("🚨 Emergency protocol activated! Help is on the way. Please stay calm. Is there anything specific you need?");
    
    // In production, this would trigger real emergency systems
    setTimeout(() => {
        addAiMessage("📞 Emergency services have been notified. Elevator is stopping at the nearest floor.");
    }, 2000);
}

function comfortMode() {
    addAiMessage("💆 Comfort mode activated! Adjusting lighting, temperature, and playing soothing sounds. Take a deep breath and relax.");
    
    // Change ambient light to calming color
    const ambientLight = document.getElementById('ambientLight');
    ambientLight.style.background = 'radial-gradient(circle, #a78bfa 0%, transparent 70%)';
    
    // Auto-play music
    if (!state.musicPlaying) {
        toggleMusic();
    }
}

// Update AI Status
function updateAiStatus(active) {
    state.aiActive = active;
    const statusBadge = document.getElementById('aiStatus');
    
    if (active) {
        statusBadge.className = 'status-badge ai-active';
        statusBadge.textContent = '🟢 AI Active';
    } else {
        statusBadge.className = 'status-badge ai-standby';
        statusBadge.textContent = '⚪ AI Standby';
    }
}

// Initialize
window.onload = function() {
    console.log('KONE Smart Elevator System Initialized');
};