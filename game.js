// ==========================================
// Game Configuration & Settings
// ==========================================
const CONFIG = {
    canvasWidth: 800,
    canvasHeight: 600,
    backgroundColor: '#07121c',
    gridSize: 40,
    playerSpeed: 280, // pixels per second
    playerSize: 34,
    frostParticleCount: 45,
};

// ==========================================
// Canvas, Context & UI Elements
// ==========================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const uiScore = document.getElementById('ui-score');
const uiLevel = document.getElementById('ui-level');
const uiTemp = document.getElementById('ui-temp');
const btnPause = document.getElementById('btn-pause');

// ==========================================
// Game State & Variables
// ==========================================
const gameState = {
    isRunning: true,
    isPaused: false,
    score: 0,
    level: 1,
    vaultTemp: -196.4,
    elapsedTime: 0,
    lastTime: 0,
};

const player = {
    x: CONFIG.canvasWidth / 2 - CONFIG.playerSize / 2,
    y: CONFIG.canvasHeight / 2 - CONFIG.playerSize / 2,
    width: CONFIG.playerSize,
    height: CONFIG.playerSize,
    speed: CONFIG.playerSpeed,
    facingX: 0,
    facingY: -1,
};

const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
};

// Cryogenic storage pods along the vault perimeter
const cryoPods = [
    { x: 90, y: 52, radius: 22, phase: 0.0 },
    { x: 240, y: 52, radius: 22, phase: 1.2 },
    { x: 560, y: 52, radius: 22, phase: 2.4 },
    { x: 710, y: 52, radius: 22, phase: 3.6 },
    { x: 90, y: 548, radius: 22, phase: 1.8 },
    { x: 240, y: 548, radius: 22, phase: 3.0 },
    { x: 560, y: 548, radius: 22, phase: 0.6 },
    { x: 710, y: 548, radius: 22, phase: 4.2 },
];

// Drifting frost / cryo-mist particles
const frostParticles = Array.from({ length: CONFIG.frostParticleCount }, () => ({
    x: Math.random() * CONFIG.canvasWidth,
    y: Math.random() * CONFIG.canvasHeight,
    radius: 1 + Math.random() * 2.2,
    vx: (Math.random() - 0.5) * 18,
    vy: 8 + Math.random() * 16,
    alpha: 0.2 + Math.random() * 0.45,
}));

// ==========================================
// Input Handling
// ==========================================
function togglePause() {
    gameState.isPaused = !gameState.isPaused;
    btnPause.textContent = gameState.isPaused ? 'RESUME [P]' : 'PAUSE [P]';
}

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
            togglePause();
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
btnPause.addEventListener('click', togglePause);

// ==========================================
// Update Logic
// ==========================================
function update(dt) {
    if (gameState.isPaused) return;

    gameState.elapsedTime += dt;

    // Subtle temperature fluctuation for atmosphere
    const temp = gameState.vaultTemp + Math.sin(gameState.elapsedTime * 0.8) * 0.3;
    uiTemp.textContent = `${temp.toFixed(1)} °C`;
    uiScore.textContent = gameState.score;
    uiLevel.textContent = gameState.level;

    // Player movement
    let dx = 0;
    let dy = 0;

    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;
    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;

    if (dx !== 0 || dy !== 0) {
        if (dx !== 0 && dy !== 0) {
            const inv = 1 / Math.SQRT2;
            dx *= inv;
            dy *= inv;
        }
        player.facingX = dx;
        player.facingY = dy;
    }

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;

    // Keep player inside vault walkway bounds
    const margin = 24;
    player.x = Math.max(margin, Math.min(CONFIG.canvasWidth - margin - player.width, player.x));
    player.y = Math.max(margin, Math.min(CONFIG.canvasHeight - margin - player.height, player.y));

    // Update drifting frost particles
    for (const p of frostParticles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.y > CONFIG.canvasHeight) {
            p.y = -4;
            p.x = Math.random() * CONFIG.canvasWidth;
        }
        if (p.x < 0) p.x = CONFIG.canvasWidth;
        if (p.x > CONFIG.canvasWidth) p.x = 0;
    }
}

// ==========================================
// Rendering Helpers (Cryogenic Vault)
// ==========================================
function drawVaultBackground() {
    // Deep cryo-slate gradient floor
    const bgGrad = ctx.createRadialGradient(
        CONFIG.canvasWidth / 2,
        CONFIG.canvasHeight / 2,
        60,
        CONFIG.canvasWidth / 2,
        CONFIG.canvasHeight / 2,
        520
    );
    bgGrad.addColorStop(0, '#0d2235');
    bgGrad.addColorStop(1, '#050d15');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    // Metallic floor grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= CONFIG.canvasWidth; x += CONFIG.gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CONFIG.canvasHeight);
        ctx.stroke();
    }
    for (let y = 0; y <= CONFIG.canvasHeight; y += CONFIG.gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CONFIG.canvasWidth, y);
        ctx.stroke();
    }

    // Central cryo-chamber floor ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2, 110, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2, 145, 0, Math.PI * 2);
    ctx.stroke();

    // Bimetallic thermal conduits along top & bottom
    ctx.fillStyle = '#0f2537';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, 18);
    ctx.fillRect(0, CONFIG.canvasHeight - 18, CONFIG.canvasWidth, 18);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(CONFIG.canvasWidth, 18);
    ctx.moveTo(0, CONFIG.canvasHeight - 18);
    ctx.lineTo(CONFIG.canvasWidth, CONFIG.canvasHeight - 18);
    ctx.stroke();
}

function drawCryoPods() {
    for (const pod of cryoPods) {
        const pulse = 0.65 + 0.35 * Math.sin(gameState.elapsedTime * 2.2 + pod.phase);

        // Outer metallic housing
        ctx.fillStyle = '#102638';
        ctx.beginPath();
        ctx.arc(pod.x, pod.y, pod.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#2c4d69';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Glowing cryo-core
        const coreGrad = ctx.createRadialGradient(pod.x, pod.y, 2, pod.x, pod.y, pod.radius - 5);
        coreGrad.addColorStop(0, `rgba(186, 230, 253, ${0.9 * pulse})`);
        coreGrad.addColorStop(0.55, `rgba(56, 189, 248, ${0.55 * pulse})`);
        coreGrad.addColorStop(1, 'rgba(14, 165, 233, 0.05)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(pod.x, pod.y, pod.radius - 5, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawPlayer() {
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;

    // Subtle cryo-aura
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, player.width * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Metallic chassis
    ctx.fillStyle = '#1e3a52';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.fillRect(player.x, player.y, player.width, player.height);
    ctx.strokeRect(player.x, player.y, player.width, player.height);

    // Inner glowing core
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Directional visor / indicator
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(cx + player.facingX * 9, cy + player.facingY * 9, 3, 0, Math.PI * 2);
    ctx.fill();
}

function drawFrostParticles() {
    for (const p of frostParticles) {
        ctx.fillStyle = `rgba(186, 230, 253, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

function render() {
    drawVaultBackground();
    drawCryoPods();
    drawPlayer();
    drawFrostParticles();

    if (gameState.isPaused) {
        ctx.fillStyle = 'rgba(4, 10, 18, 0.68)';
        ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SYSTEM PAUSED', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 - 6);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = '14px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('Press P or click RESUME to continue', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 + 24);
        ctx.textAlign = 'left';
    }
}

// ==========================================
// Game Loop & Initialization
// ==========================================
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

function init() {
    gameState.lastTime = 0;
    requestAnimationFrame(gameLoop);
}

init();
