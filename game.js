// ==========================================
// Game Configuration & Settings
// ==========================================
const CONFIG = {
    canvasWidth: 800,
    canvasHeight: 600,
    backgroundColor: '#161b22',
    fpsLimit: 60,
    playerSpeed: 280, // pixels per second
    playerSize: 32,
};

// ==========================================
// Canvas & Context Setup
// ==========================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

// ==========================================
// Game State & Variables
// ==========================================
const gameState = {
    isRunning: true,
    isPaused: false,
    score: 0,
    level: 1,
    lastTime: 0,
};

const player = {
    x: CONFIG.canvasWidth / 2 - CONFIG.playerSize / 2,
    y: CONFIG.canvasHeight / 2 - CONFIG.playerSize / 2,
    width: CONFIG.playerSize,
    height: CONFIG.playerSize,
    speed: CONFIG.playerSpeed,
    color: '#58a6ff',
};

const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
};

// ==========================================
// Input Handling
// ==========================================
function handleKeyDown(e) {
    switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            keys.up = true;
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            keys.down = true;
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            keys.left = true;
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            keys.right = true;
            break;
        case 'p':
        case 'P':
            gameState.isPaused = !gameState.isPaused;
            break;
    }
}

function handleKeyUp(e) {
    switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            keys.up = false;
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            keys.down = false;
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            keys.left = false;
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            keys.right = false;
            break;
    }
}

window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);

// ==========================================
// Core Game Loop Functions
// ==========================================
function update(dt) {
    if (gameState.isPaused) return;

    let dx = 0;
    let dy = 0;

    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;
    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;

    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
        const inv = 1 / Math.SQRT2;
        dx *= inv;
        dy *= inv;
    }

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;

    // Keep player within canvas bounds
    player.x = Math.max(0, Math.min(CONFIG.canvasWidth - player.width, player.x));
    player.y = Math.max(0, Math.min(CONFIG.canvasHeight - player.height, player.y));
}

function render() {
    // Clear screen
    ctx.fillStyle = CONFIG.backgroundColor;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    // Draw player
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // Draw HUD
    ctx.fillStyle = '#e6edf3';
    ctx.font = '16px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Score: ${gameState.score}`, 16, 28);
    ctx.fillText(`Level: ${gameState.level}`, 16, 50);

    if (gameState.isPaused) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
        ctx.textAlign = 'left';
    }
}

function gameLoop(timestamp) {
    if (!gameState.lastTime) {
        gameState.lastTime = timestamp;
    }

    const dt = (timestamp - gameState.lastTime) / 1000;
    gameState.lastTime = timestamp;

    if (gameState.isRunning) {
        update(dt);
        render();
        requestAnimationFrame(gameLoop);
    }
}

// ==========================================
// Initialize & Start Game
// ==========================================
function init() {
    gameState.lastTime = 0;
    requestAnimationFrame(gameLoop);
}

init();
