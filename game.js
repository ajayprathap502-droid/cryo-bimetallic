// ==========================================
// Game Configuration & Settings
// ==========================================
const CONFIG = {
    canvasWidth: 800,
    canvasHeight: 600,
    backgroundColor: '#07121c',
    gridSize: 40,
    playerSpeed: 280,       // max movement speed (px/s)
    playerAccel: 1800,      // acceleration (px/s^2)
    playerFriction: 10,     // damping factor
    playerSize: 34,
    dashSpeed: 680,
    dashDuration: 0.16,     // seconds
    dashCooldown: 0.9,      // seconds
    frostParticleCount: 45,
    nominalTemp: -196,      // °C
    activationThresholdTemp: -80, // °C exact threshold for valve activation
    criticalTemp: 20,       // °C critical overheat threshold
    maxHeatTemp: 60,        // °C
    stripHeatRate: 14,      // °C per second ambient heat drift
    pulseCoolAmount: 65,    // °C cooled per cryo-pulse hit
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
const uiHeatLevel = document.getElementById('ui-heat-level');
const uiThreshold = document.getElementById('ui-threshold');
const uiStatus = document.getElementById('ui-status');
const uiMoves = document.getElementById('ui-moves');
const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');
const btnSkip = document.getElementById('btn-skip');

// ==========================================
// Game State & Variables
// ==========================================
const gameState = {
    isRunning: true,
    isPaused: false,
    mode: 'tutorial', // 'tutorial' -> 'vault'
    tutorialStep: 1,  // 1: align strip, 2: latch switch, 3: cryo-pulse
    levelComplete: false,
    gameResult: null,   // 'win' | 'lose' | null
    resultReason: '',
    movesRemaining: 25, // generous beginner move allowance
    levelTimer: 45,     // tighter timing for Level 2+
    latchedCount: 0,
    feedbackText: 'Welcome to Cryo-Vault! Align strips & latch circuits.',
    feedbackColor: '#7dd3fc',
    feedbackTimer: 4.0,
    score: 0,
    level: 0,
    vaultTemp: -196.4,
    heatLevelPercent: 0,
    activeValves: 0,
    elapsedTime: 0,
    lastTime: 0,
};

const player = {
    x: CONFIG.canvasWidth / 2 - CONFIG.playerSize / 2,
    y: CONFIG.canvasHeight / 2 - CONFIG.playerSize / 2,
    vx: 0,
    vy: 0,
    width: CONFIG.playerSize,
    height: CONFIG.playerSize,
    angle: -Math.PI / 2,
    isDashing: false,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 0,
    dashDirY: 0,
};

const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
};

const mouse = {
    x: CONFIG.canvasWidth / 2,
    y: CONFIG.canvasHeight / 2 - 80,
    isDown: false,
    active: false,
};

// Visual cryo-pulses triggered by mouse click
const cryoPulses = [];

// Frost valve bimetallic strip components
const bimetallicValves = [
    { x: 180, y: 190, width: 64, temp: -196, bend: 0, valveOpen: 0, isActivated: false, heatRate: 12 },
    { x: 620, y: 190, width: 64, temp: -140, bend: 0.22, valveOpen: 0.22, isActivated: false, heatRate: 16 },
    { x: 180, y: 410, width: 64, temp: -196, bend: 0, valveOpen: 0, isActivated: false, heatRate: 15 },
    { x: 620, y: 410, width: 64, temp: -110, bend: 0.34, valveOpen: 0.34, isActivated: false, heatRate: 13 },
];

// Circuit latches & target switches paired with each bimetallic strip
const circuitLatches = [
    { valveIndex: 0, switchX: 110, switchY: 120, radius: 16, isLatched: false, exactOnly: false },
    { valveIndex: 1, switchX: 690, switchY: 120, radius: 16, isLatched: false, exactOnly: true },
    { valveIndex: 2, switchX: 110, switchY: 480, radius: 16, isLatched: false, exactOnly: false },
    { valveIndex: 3, switchX: 690, switchY: 480, radius: 16, isLatched: false, exactOnly: true },
];

// Dangerous thermal/cryo-vent areas the player is prevented from touching
const hazardZones = [
    { x: 400, y: 300, radius: 42, label: 'CORE VENT' },
    { x: 400, y: 125, radius: 28, label: 'HIGH VOLT' },
    { x: 400, y: 475, radius: 28, label: 'HIGH VOLT' },
];

// Restricted containment barriers (solid AABB obstacles)
const restrictedAreas = [
    { x: 280, y: 245, width: 32, height: 110, label: 'RESTRICTED' },
    { x: 488, y: 245, width: 32, height: 110, label: 'RESTRICTED' },
];

// Split-lane dividers introduced in Level 2+
const splitLaneBarriers = [
    { x: 140, y: 292, width: 120, height: 16, label: 'LANE DIVIDER' },
    { x: 540, y: 292, width: 120, height: 16, label: 'LANE DIVIDER' },
];

// Smoothly moving cryo-patrol objects
const movingObjects = [
    { baseX: 330, baseY: 190, rangeX: 70, rangeY: 0, speed: 1.4, radius: 12, x: 330, y: 190 },
    { baseX: 470, baseY: 410, rangeX: 70, rangeY: 0, speed: 1.4, speed: 1.4, radius: 12, x: 470, y: 410 },
];

// Brittle frost fracture obstacles that activate during gameplay
const frostFractures = [
    { x: 220, y: 300, radius: 26, state: 'intact', timer: 3.0, crackProgress: 0 },
    { x: 580, y: 300, radius: 26, state: 'intact', timer: 6.0, crackProgress: 0 },
    { x: 400, y: 215, radius: 24, state: 'intact', timer: 9.0, crackProgress: 0 },
];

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
// Web Audio API Sound & Ambient Music System
// ==========================================
const soundSystem = {
    ctx: null,
    musicStarted: false,
    muted: false,

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.ctx && !this.musicStarted) {
            this.startAmbientMusic();
        }
    },

    startAmbientMusic() {
        if (!this.ctx || this.musicStarted) return;
        this.musicStarted = true;

        const now = this.ctx.currentTime;
        const masterGain = this.ctx.createGain();
        masterGain.gain.setValueAtTime(0.04, now);
        masterGain.connect(this.ctx.destination);

        // Subtle cryogenic ambient pad (two detuned oscillators)
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(110, now);
        osc2.frequency.setValueAtTime(164.81, now);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, now);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(masterGain);

        osc1.start();
        osc2.start();
    },

    playTone(freq, duration, type = 'sine', volume = 0.12, slideTo = null) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
        }

        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    },

    playDash() {
        this.playTone(260, 0.14, 'triangle', 0.1, 110);
    },

    playPulse() {
        this.playTone(520, 0.18, 'sine', 0.1, 880);
    },

    playLatch(isExact = false) {
        this.playTone(440, 0.14, 'sine', 0.12, 660);
        if (isExact) {
            setTimeout(() => this.playTone(880, 0.22, 'triangle', 0.12), 90);
        }
    },

    playWin() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => {
            setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.12), i * 90);
        });
    },

    playLose() {
        this.playTone(300, 0.25, 'sawtooth', 0.09, 140);
        setTimeout(() => this.playTone(180, 0.3, 'sawtooth', 0.09, 95), 160);
    },
};

// ==========================================
// Input Handling (Keyboard & Mouse)
// ==========================================
function showFeedback(text, color = '#7dd3fc', duration = 2.5) {
    gameState.feedbackText = text;
    gameState.feedbackColor = color;
    gameState.feedbackTimer = duration;
}

function togglePause() {
    gameState.isPaused = !gameState.isPaused;
    btnPause.textContent = gameState.isPaused ? 'RESUME [P]' : 'PAUSE [P]';
}

function restartGame() {
    gameState.isPaused = false;
    gameState.mode = 'tutorial';
    gameState.tutorialStep = 1;
    gameState.levelComplete = false;
    gameState.gameResult = null;
    gameState.resultReason = '';
    gameState.movesRemaining = 25;
    gameState.levelTimer = 45;
    gameState.score = 0;
    gameState.level = 0;
    btnPause.textContent = 'PAUSE [P]';

    player.x = CONFIG.canvasWidth / 2 - CONFIG.playerSize / 2;
    player.y = CONFIG.canvasHeight / 2 - CONFIG.playerSize / 2;
    player.vx = 0;
    player.vy = 0;
    player.isDashing = false;

    for (const latch of circuitLatches) {
        latch.isLatched = false;
    }
    for (const frac of frostFractures) {
        frac.state = 'intact';
        frac.crackProgress = 0;
        frac.timer = 4.0;
    }
}

function skipTutorial() {
    if (gameState.mode === 'tutorial') {
        gameState.mode = 'vault';
        gameState.level = 1;
        gameState.movesRemaining = 25;
        for (const latch of circuitLatches) {
            latch.isLatched = false;
        }
    }
}

function triggerDash() {
    if (gameState.isPaused || gameState.levelComplete || player.isDashing || player.dashCooldownTimer > 0) return;
    if (gameState.mode === 'vault') {
        if (gameState.movesRemaining <= 0) return;
        gameState.movesRemaining -= 1;
    }

    let dx = 0;
    let dy = 0;
    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;
    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;

    if (dx === 0 && dy === 0) {
        dx = Math.cos(player.angle);
        dy = Math.sin(player.angle);
    } else {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
    }

    player.isDashing = true;
    player.dashTimer = CONFIG.dashDuration;
    player.dashCooldownTimer = CONFIG.dashCooldown;
    player.dashDirX = dx;
    player.dashDirY = dy;
    soundSystem.playDash();
}

function triggerCryoPulse() {
    if (gameState.isPaused || gameState.levelComplete) return;
    if (gameState.mode === 'vault') {
        if (gameState.movesRemaining <= 0) return;
        gameState.movesRemaining -= 1;
    }
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;
    cryoPulses.push({
        x: cx,
        y: cy,
        radius: 14,
        maxRadius: 95,
        alpha: 0.9,
    });
    soundSystem.playPulse();

    // Cool nearby bimetallic frost valves
    for (const valve of bimetallicValves) {
        const dist = Math.hypot(valve.x - cx, valve.y - cy);
        if (dist <= 115) {
            const wasHot = valve.temp > -120;
            valve.temp = Math.max(CONFIG.nominalTemp, valve.temp - CONFIG.pulseCoolAmount);
            if (wasHot && valve.temp <= -120) {
                gameState.score += 25;
            }
        }
    }

    // Refreeze cracking or fractured frost obstacles
    for (const frac of frostFractures) {
        const dist = Math.hypot(frac.x - cx, frac.y - cy);
        if (dist <= 115 && frac.state !== 'intact') {
            frac.state = 'intact';
            frac.crackProgress = 0;
            frac.timer = 6.0;
            gameState.score += 30;
            showFeedback('Frost fracture refrozen! +30', '#7dd3fc');
        }
    }

    // Complete Tutorial Step 3 on Cryo-Pulse
    if (gameState.mode === 'tutorial' && gameState.tutorialStep === 3) {
        gameState.mode = 'vault';
        gameState.level = 1;
        gameState.score += 100;
        for (const latch of circuitLatches) {
            latch.isLatched = false;
        }
    }
}

function handleKeyDown(e) {
    soundSystem.init();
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
        case 'Shift':
        case ' ':
            e.preventDefault();
            triggerDash();
            break;
        case 'p':
        case 'P':
        case 'Escape':
            togglePause();
            break;
        case 'r':
        case 'R':
            restartGame();
            break;
        case 't':
        case 'T':
            skipTutorial();
            break;
        case 'Enter':
            if (gameState.levelComplete) {
                gameState.levelComplete = false;
                gameState.level += 1;
                gameState.movesRemaining = 12; // tighter limited movement budget for Level 2+
                gameState.levelTimer = 45;
                for (const latch of circuitLatches) {
                    latch.isLatched = false;
                }
            }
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

function updateMousePosition(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * CONFIG.canvasWidth;
    mouse.y = ((e.clientY - rect.top) / rect.height) * CONFIG.canvasHeight;
    mouse.active = true;
}

window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
btnPause.addEventListener('click', togglePause);
btnRestart.addEventListener('click', restartGame);
btnSkip.addEventListener('click', skipTutorial);

canvas.addEventListener('mousemove', updateMousePosition);
canvas.addEventListener('mousedown', (e) => {
    soundSystem.init();
    updateMousePosition(e);
    if (e.button === 0) {
        mouse.isDown = true;
        triggerCryoPulse();
    } else if (e.button === 2) {
        triggerDash();
    }
});
window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.isDown = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ==========================================
// Collision Detection Helpers
// ==========================================
function resolveCircleCircle(cx, cy, r, ox, oy, or) {
    const dx = cx - ox;
    const dy = cy - oy;
    const dist = Math.hypot(dx, dy);
    const minDist = r + or;
    if (dist >= minDist) return { hit: false, x: cx, y: cy, nx: 0, ny: 0 };

    const nx = dist > 0.001 ? dx / dist : 1;
    const ny = dist > 0.001 ? dy / dist : 0;
    return {
        hit: true,
        x: ox + nx * minDist,
        y: oy + ny * minDist,
        nx,
        ny,
    };
}

function resolveCircleAABB(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
    const dx = cx - closestX;
    const dy = cy - closestY;
    const dist = Math.hypot(dx, dy);

    if (dist >= r) return { hit: false, x: cx, y: cy, nx: 0, ny: 0 };

    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : -1;
    return {
        hit: true,
        x: closestX + nx * r,
        y: closestY + ny * r,
        nx,
        ny,
    };
}

// ==========================================
// Update Logic
// ==========================================
function updatePlayer(dt) {
    if (player.dashCooldownTimer > 0) {
        player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);
    }

    if (player.isDashing) {
        player.dashTimer -= dt;
        player.vx = player.dashDirX * CONFIG.dashSpeed;
        player.vy = player.dashDirY * CONFIG.dashSpeed;
        if (player.dashTimer <= 0) {
            player.isDashing = false;
        }
    } else {
        let inputX = 0;
        let inputY = 0;
        if (keys.up) inputY -= 1;
        if (keys.down) inputY += 1;
        if (keys.left) inputX -= 1;
        if (keys.right) inputX += 1;

        if (inputX !== 0 || inputY !== 0) {
            const len = Math.hypot(inputX, inputY);
            inputX /= len;
            inputY /= len;

            player.vx += inputX * CONFIG.playerAccel * dt;
            player.vy += inputY * CONFIG.playerAccel * dt;

            const speed = Math.hypot(player.vx, player.vy);
            if (speed > CONFIG.playerSpeed) {
                player.vx = (player.vx / speed) * CONFIG.playerSpeed;
                player.vy = (player.vy / speed) * CONFIG.playerSpeed;
            }
        } else {
            const damping = Math.exp(-CONFIG.playerFriction * dt);
            player.vx *= damping;
            player.vy *= damping;
        }
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Keep player inside vault walkway bounds
    const margin = 24;
    player.x = Math.max(margin, Math.min(CONFIG.canvasWidth - margin - player.width, player.x));
    player.y = Math.max(margin, Math.min(CONFIG.canvasHeight - margin - player.height, player.y));

    // Prevent player from touching dangerous hazard zones & restricted areas
    const playerRadius = player.width / 2;
    let pCx = player.x + playerRadius;
    let pCy = player.y + playerRadius;

    for (const hazard of hazardZones) {
        const res = resolveCircleCircle(pCx, pCy, playerRadius, hazard.x, hazard.y, hazard.radius + 4);
        if (res.hit) {
            pCx = res.x;
            pCy = res.y;
            player.vx *= -0.25;
            player.vy *= -0.25;
            player.isDashing = false;
        }
    }

    // Prevent player from touching active fractured frost obstacles
    for (const frac of frostFractures) {
        if (frac.state === 'fractured') {
            const res = resolveCircleCircle(pCx, pCy, playerRadius, frac.x, frac.y, frac.radius + 3);
            if (res.hit) {
                pCx = res.x;
                pCy = res.y;
                player.vx *= -0.25;
                player.vy *= -0.25;
                player.isDashing = false;
            }
        }
    }

    for (const area of restrictedAreas) {
        const res = resolveCircleAABB(pCx, pCy, playerRadius, area);
        if (res.hit) {
            pCx = res.x;
            pCy = res.y;
            // Slide smoothly along restricted barrier by removing inward velocity
            const dot = player.vx * res.nx + player.vy * res.ny;
            if (dot < 0) {
                player.vx -= dot * res.nx;
                player.vy -= dot * res.ny;
            }
            player.isDashing = false;
        }
    }

    // Split-lane barriers active in Level 2+
    if (gameState.level >= 2) {
        for (const lane of splitLaneBarriers) {
            const res = resolveCircleAABB(pCx, pCy, playerRadius, lane);
            if (res.hit) {
                pCx = res.x;
                pCy = res.y;
                const dot = player.vx * res.nx + player.vy * res.ny;
                if (dot < 0) {
                    player.vx -= dot * res.nx;
                    player.vy -= dot * res.ny;
                }
                player.isDashing = false;
            }
        }
    }

    player.x = pCx - playerRadius;
    player.y = pCy - playerRadius;

    // Aim player toward mouse cursor
    if (mouse.active) {
        const cx = player.x + player.width / 2;
        const cy = player.y + player.height / 2;
        player.angle = Math.atan2(mouse.y - cy, mouse.x - cx);
    }
}

function update(dt) {
    if (gameState.isPaused || gameState.levelComplete || gameState.gameResult) return;

    gameState.elapsedTime += dt;

    const temp = gameState.vaultTemp + Math.sin(gameState.elapsedTime * 0.8) * 0.3;
    uiTemp.textContent = `${temp.toFixed(1)} °C`;
    uiScore.textContent = gameState.score;
    uiLevel.textContent = gameState.level;
    uiMoves.textContent = gameState.movesRemaining;

    updatePlayer(dt);

    // Smoothly update moving cryo-patrol objects (faster in Level 2+)
    const speedMult = gameState.level >= 2 ? 1.65 : 1.0;
    for (const obj of movingObjects) {
        obj.x = obj.baseX + Math.sin(gameState.elapsedTime * obj.speed * speedMult) * obj.rangeX;
        obj.y = obj.baseY + Math.cos(gameState.elapsedTime * obj.speed * speedMult) * obj.rangeY;
    }

    // Update brittle frost fracture obstacles (activate during gameplay)
    for (const frac of frostFractures) {
        if (frac.state === 'intact') {
            frac.timer -= dt;
            if (frac.timer <= 0) {
                frac.state = 'cracking';
            }
        } else if (frac.state === 'cracking') {
            frac.crackProgress = Math.min(1, frac.crackProgress + dt * 0.45);
            if (frac.crackProgress >= 1) {
                frac.state = 'fractured';
            }
        }
    }

    // Check collision between player and target switches to activate circuit latches
    const pCx = player.x + player.width / 2;
    const pCy = player.y + player.height / 2;
    const pRadius = player.width / 2;

    let latchedCount = 0;
    for (const latch of circuitLatches) {
        const valve = bimetallicValves[latch.valveIndex];
        const canActivate =
            gameState.level >= 2 && latch.exactOnly
                ? valve.temp >= -85 && valve.temp <= -65
                : valve.isActivated;

        if (!latch.isLatched && canActivate) {
            const dist = Math.hypot(pCx - latch.switchX, pCy - latch.switchY);
            if (dist <= pRadius + latch.radius) {
                latch.isLatched = true;
                const isExactMatch = latch.exactOnly && gameState.level >= 2;
                gameState.score += isExactMatch ? 150 : 100;
                if (isExactMatch) {
                    gameState.movesRemaining += 3; // refund moves only on exact matches
                    showFeedback('EXACT MATCH! +150 Score & +3 Moves', '#34d399');
                } else {
                    showFeedback('Circuit Latched! +100 Score', '#34d399');
                }
                soundSystem.playLatch(isExactMatch);
            }
        }
        if (latch.isLatched) latchedCount++;
    }
    gameState.latchedCount = latchedCount;

    if (gameState.feedbackTimer > 0) {
        gameState.feedbackTimer = Math.max(0, gameState.feedbackTimer - dt);
    }

    // Tighter timing countdown & lose conditions in Level 2+
    if (gameState.mode === 'vault' && !gameState.levelComplete && !gameState.gameResult) {
        if (gameState.movesRemaining <= 0 && latchedCount < circuitLatches.length) {
            gameState.gameResult = 'lose';
            gameState.resultReason = 'OUT OF MOVES — CONTAINMENT FAILED';
            soundSystem.playLose();
        } else if (gameState.level >= 2) {
            gameState.levelTimer = Math.max(0, gameState.levelTimer - dt);
            if (gameState.levelTimer <= 0) {
                gameState.gameResult = 'lose';
                gameState.resultReason = 'THERMAL TIMER EXPIRED — VAULT OVERHEATED';
                soundSystem.playLose();
            }
        }
    }

    // Tutorial Room progression
    if (gameState.mode === 'tutorial') {
        const tutValve = bimetallicValves[0];
        const tutLatch = circuitLatches[0];

        if (gameState.tutorialStep === 1 && tutValve.isActivated) {
            gameState.tutorialStep = 2;
        } else if (gameState.tutorialStep === 2 && tutLatch.isLatched) {
            gameState.tutorialStep = 3;
        }
    }

    // Advance level when all circuit latches are activated (main vault)
    if (gameState.mode === 'vault' && latchedCount === circuitLatches.length && !gameState.levelComplete && !gameState.gameResult) {
        gameState.score += 250;
        soundSystem.playWin();
        if (gameState.level === 1) {
            gameState.levelComplete = true;
        } else {
            gameState.gameResult = 'win';
            gameState.resultReason = 'ALL DUAL-TARGET CIRCUITS STABILIZED!';
        }
    }

    // Update bimetallic frost valves (heat response & bend-driven aperture)
    let avgValveTemp = 0;
    let activeCount = 0;
    for (const valve of bimetallicValves) {
        valve.temp = Math.min(CONFIG.maxHeatTemp, valve.temp + valve.heatRate * dt);
        const normalizedHeat = (valve.temp - CONFIG.nominalTemp) / (CONFIG.maxHeatTemp - CONFIG.nominalTemp);
        const targetBend = Math.max(0, Math.min(1, normalizedHeat));
        valve.bend += (targetBend - valve.bend) * Math.min(1, 6 * dt);
        valve.isActivated = valve.temp >= CONFIG.activationThresholdTemp;
        valve.valveOpen = valve.isActivated ? valve.bend : 0;
        if (valve.isActivated) activeCount++;
        avgValveTemp += valve.temp;
    }

    gameState.vaultTemp = avgValveTemp / bimetallicValves.length;
    gameState.activeValves = activeCount;
    gameState.heatLevelPercent = Math.max(
        0,
        Math.min(100, ((gameState.vaultTemp - CONFIG.nominalTemp) / (CONFIG.maxHeatTemp - CONFIG.nominalTemp)) * 100)
    );

    // Update HUD readouts
    uiTemp.textContent = `${gameState.vaultTemp.toFixed(1)} °C`;
    uiHeatLevel.textContent = `${Math.round(gameState.heatLevelPercent)}%`;
    uiThreshold.textContent = `${CONFIG.activationThresholdTemp.toFixed(1)} °C`;
    uiScore.textContent = gameState.score;
    uiLevel.textContent = gameState.level;
    uiMoves.textContent = gameState.movesRemaining;

    if (gameState.vaultTemp >= CONFIG.criticalTemp) {
        uiStatus.textContent = 'CRITICAL';
        uiStatus.style.color = '#f87171';
    } else if (activeCount > 0) {
        uiStatus.textContent = `ACTIVE (${activeCount})`;
        uiStatus.style.color = '#fbbf24';
    } else {
        uiStatus.textContent = 'NOMINAL';
        uiStatus.style.color = '#34d399';
    }

    // Update cryo-pulses
    for (let i = cryoPulses.length - 1; i >= 0; i--) {
        const pulse = cryoPulses[i];
        pulse.radius += 260 * dt;
        pulse.alpha = Math.max(0, 1 - pulse.radius / pulse.maxRadius);
        if (pulse.radius >= pulse.maxRadius) {
            cryoPulses.splice(i, 1);
        }
    }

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

        ctx.fillStyle = '#102638';
        ctx.beginPath();
        ctx.arc(pod.x, pod.y, pod.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#2c4d69';
        ctx.lineWidth = 3;
        ctx.stroke();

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

function drawFrostFractures() {
    for (const frac of frostFractures) {
        if (frac.state === 'intact') {
            ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(frac.x, frac.y, frac.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else if (frac.state === 'cracking') {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.15)';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(frac.x, frac.y, frac.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Jagged crack lines
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI) / 2 + 0.3;
                ctx.beginPath();
                ctx.moveTo(frac.x, frac.y);
                ctx.lineTo(
                    frac.x + Math.cos(a) * frac.radius * frac.crackProgress,
                    frac.y + Math.sin(a) * frac.radius * frac.crackProgress
                );
                ctx.stroke();
            }
        } else {
            // Active fractured danger zone
            const pulse = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 5);
            ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + pulse * 0.12})`;
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(frac.x, frac.y, frac.radius + pulse * 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Rotating crystalline fracture shards
            ctx.strokeStyle = 'rgba(254, 202, 202, 0.75)';
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 6; i++) {
                const a = gameState.elapsedTime * 0.8 + (i * Math.PI) / 3;
                ctx.beginPath();
                ctx.moveTo(frac.x + Math.cos(a) * 6, frac.y + Math.sin(a) * 6);
                ctx.lineTo(frac.x + Math.cos(a) * (frac.radius - 3), frac.y + Math.sin(a) * (frac.radius - 3));
                ctx.stroke();
            }

            ctx.fillStyle = '#fca5a5';
            ctx.font = 'bold 8px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('FRACTURE', frac.x, frac.y + 3);
            ctx.textAlign = 'left';
        }
    }
}

function drawRestrictedAreas() {
    for (const area of restrictedAreas) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(area.x, area.y, area.width, area.height);

        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(area.x, area.y, area.width, area.height);

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 8px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LOCK', area.x + area.width / 2, area.y + area.height / 2 + 3);
        ctx.textAlign = 'left';
    }

    if (gameState.level >= 2) {
        for (const lane of splitLaneBarriers) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(lane.x, lane.y, lane.width, lane.height);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.strokeRect(lane.x, lane.y, lane.width, lane.height);
        }
    }
}

function drawMovingObjects() {
    for (const obj of movingObjects) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.radius + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
}

function drawHazardZones() {
    for (const hazard of hazardZones) {
        const pulse = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 4);

        // Outer warning ring
        ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + pulse * 0.1})`;
        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(248, 113, 113, ${0.65 + pulse * 0.3})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(hazard.label, hazard.x, hazard.y + 3);
        ctx.textAlign = 'left';
    }
}

function drawCircuitLatches() {
    for (const latch of circuitLatches) {
        const valve = bimetallicValves[latch.valveIndex];
        const ready =
            gameState.level >= 2 && latch.exactOnly
                ? valve.temp >= -85 && valve.temp <= -65 && !latch.isLatched
                : valve.isActivated && !latch.isLatched;

        // Circuit trace connecting thermal strip to target switch
        ctx.strokeStyle = latch.isLatched
            ? '#34d399'
            : ready
            ? '#fbbf24'
            : 'rgba(100, 116, 139, 0.45)';
        ctx.lineWidth = latch.isLatched ? 3 : 2;
        if (!latch.isLatched) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(valve.x, valve.y);
        ctx.lineTo(latch.switchX, latch.switchY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated traveling energy pulse along active/latched circuit trace
        if (ready || latch.isLatched) {
            const t = (gameState.elapsedTime * (latch.isLatched ? 1.8 : 1.0)) % 1;
            const px = valve.x + (latch.switchX - valve.x) * t;
            const py = valve.y + (latch.switchY - valve.y) * t;
            ctx.fillStyle = latch.isLatched ? '#6ee7b7' : '#fde68a';
            ctx.beginPath();
            ctx.arc(px, py, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Target switch pad
        ctx.fillStyle = latch.isLatched
            ? 'rgba(52, 211, 153, 0.25)'
            : ready
            ? 'rgba(251, 191, 36, 0.22)'
            : 'rgba(15, 37, 55, 0.85)';
        ctx.beginPath();
        ctx.arc(latch.switchX, latch.switchY, latch.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = latch.isLatched ? '#34d399' : ready ? '#fbbf24' : '#475569';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Inner latch indicator
        ctx.fillStyle = latch.isLatched ? '#34d399' : ready ? '#fde68a' : '#64748b';
        ctx.beginPath();
        ctx.arc(latch.switchX, latch.switchY, 5, 0, Math.PI * 2);
        ctx.fill();

        if (gameState.level >= 2 && latch.exactOnly) {
            ctx.fillStyle = '#bae6fd';
            ctx.font = 'bold 8px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('EXACT -80°C', latch.switchX, latch.switchY + latch.radius + 11);
            ctx.textAlign = 'left';
        }
    }

    // Dual-target pair link lines in Level 2+
    if (gameState.level >= 2) {
        const pairs = [
            [circuitLatches[0], circuitLatches[2]],
            [circuitLatches[1], circuitLatches[3]],
        ];
        for (const [a, b] of pairs) {
            const bothLatched = a.isLatched && b.isLatched;
            ctx.strokeStyle = bothLatched ? '#34d399' : 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = bothLatched ? 2.5 : 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(a.switchX, a.switchY);
            ctx.lineTo(b.switchX, b.switchY);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }
}

function drawBimetallicValves() {
    for (const valve of bimetallicValves) {
        const halfW = valve.width / 2;
        const deflect = valve.bend * 26; // bend deflection in pixels

        // Valve housing base
        ctx.fillStyle = '#0d1f30';
        ctx.strokeStyle = valve.bend > 0.55 ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(valve.x - halfW - 10, valve.y - 22, valve.width + 20, 44);
        ctx.strokeRect(valve.x - halfW - 10, valve.y - 22, valve.width + 20, 44);

        // Subtle thermal shimmer aura when heated
        if (valve.bend > 0.25) {
            const shimmer = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 4 + valve.x);
            ctx.fillStyle = `rgba(251, 146, 60, ${0.08 + shimmer * 0.08})`;
            ctx.fillRect(valve.x - halfW - 14, valve.y - 26, valve.width + 28, 52);
        }

        // Valve aperture / frost vent indicator
        ctx.fillStyle = `rgba(56, 189, 248, ${0.15 + valve.valveOpen * 0.45})`;
        ctx.beginPath();
        ctx.arc(valve.x, valve.y, 6 + valve.valveOpen * 10, 0, Math.PI * 2);
        ctx.fill();

        // Layer 1: Low-expansion Steel/Invar strip (cool blue)
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(valve.x - halfW, valve.y - 2);
        ctx.quadraticCurveTo(valve.x, valve.y - 2 - deflect, valve.x + halfW, valve.y - 2);
        ctx.stroke();

        // Layer 2: High-expansion Brass strip (warm amber)
        ctx.strokeStyle = valve.bend > 0.55 ? '#fb923c' : '#d97706';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(valve.x - halfW, valve.y + 2);
        ctx.quadraticCurveTo(valve.x, valve.y + 2 - deflect, valve.x + halfW, valve.y + 2);
        ctx.stroke();

        // Anchor clamps
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(valve.x - halfW - 4, valve.y - 7, 6, 14);
        ctx.fillRect(valve.x + halfW - 2, valve.y - 7, 6, 14);

        // Temperature label
        ctx.fillStyle = valve.bend > 0.55 ? '#fdba74' : '#bae6fd';
        ctx.font = '11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(valve.temp)}°C`, valve.x, valve.y + 36);
        ctx.textAlign = 'left';
    }
}

function drawCryoPulses() {
    for (const pulse of cryoPulses) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${pulse.alpha})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawPlayer() {
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;

    // Cryo-aura (brighter when dashing)
    ctx.fillStyle = player.isDashing ? 'rgba(125, 211, 252, 0.28)' : 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, player.width * 0.75, 0, Math.PI * 2);
    ctx.fill();

    // Rotated metallic cryo-unit chassis
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(player.angle);

    const halfW = player.width / 2;
    const halfH = player.height / 2;

    ctx.fillStyle = player.isDashing ? '#295273' : '#1e3a52';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.fillRect(-halfW, -halfH, player.width, player.height);
    ctx.strokeRect(-halfW, -halfH, player.width, player.height);

    // Inner glowing core
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();

    // Forward directional visor
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(halfW - 5, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawCrosshair() {
    if (!mouse.active || gameState.isPaused) return;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 2, 0, Math.PI * 2);
    ctx.fill();
}

function drawEndStateOverlay() {
    if (!gameState.gameResult) return;

    const isWin = gameState.gameResult === 'win';
    const accent = isWin ? '#34d399' : '#f87171';
    const title = isWin ? 'VICTORY — VAULT STABILIZED!' : 'DEFEAT — SYSTEM FAILURE';

    ctx.fillStyle = 'rgba(4, 10, 18, 0.82)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    ctx.fillStyle = 'rgba(6, 20, 34, 0.96)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.fillRect(170, 205, 460, 185);
    ctx.strokeRect(170, 205, 460, 185);

    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, CONFIG.canvasWidth / 2, 258);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(gameState.resultReason, CONFIG.canvasWidth / 2, 294);
    ctx.fillText(`Final Score: ${gameState.score}  |  Moves Left: ${gameState.movesRemaining}`, CONFIG.canvasWidth / 2, 322);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press R or click RESTART to play again', CONFIG.canvasWidth / 2, 360);
    ctx.textAlign = 'left';
}

function drawLevelCompleteOverlay() {
    if (!gameState.levelComplete) return;

    ctx.fillStyle = 'rgba(4, 12, 22, 0.78)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

    ctx.fillStyle = 'rgba(6, 20, 34, 0.95)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.fillRect(190, 210, 420, 170);
    ctx.strokeRect(190, 210, 420, 170);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL 1 COMPLETE — SUCCESS!', CONFIG.canvasWidth / 2, 265);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Score: ${gameState.score}  |  Moves Left: ${gameState.movesRemaining}`, CONFIG.canvasWidth / 2, 305);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press ENTER to continue to Level 2', CONFIG.canvasWidth / 2, 345);
    ctx.textAlign = 'left';
}

function drawTutorialOverlay() {
    if (gameState.mode !== 'tutorial') return;

    const messages = {
        1: 'TUTORIAL 1/3: Wait for the bimetallic strip to heat past -80°C and align.',
        2: 'TUTORIAL 2/3: Move onto the glowing amber Target Switch to activate the Circuit Latch!',
        3: 'TUTORIAL 3/3: Left-Click to fire a Cryo-Pulse and cool the strip!',
    };

    const msg = messages[gameState.tutorialStep] || '';
    ctx.fillStyle = 'rgba(6, 15, 24, 0.88)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(160, 540, 480, 34);
    ctx.strokeRect(160, 540, 480, 34);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(msg, CONFIG.canvasWidth / 2, 561);
    ctx.textAlign = 'left';
}

function drawHeatGauge() {
    const gaugeX = 24;
    const gaugeY = 26;
    const gaugeW = 210;
    const gaugeH = 14;

    const fillRatio = gameState.heatLevelPercent / 100;
    const thresholdRatio =
        (CONFIG.activationThresholdTemp - CONFIG.nominalTemp) /
        (CONFIG.maxHeatTemp - CONFIG.nominalTemp);

    // Panel background
    ctx.fillStyle = 'rgba(6, 15, 24, 0.82)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1;
    ctx.fillRect(gaugeX - 8, gaugeY - 18, gaugeW + 16, 44);
    ctx.strokeRect(gaugeX - 8, gaugeY - 18, gaugeW + 16, 44);

    // Label
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`HEAT: ${Math.round(gameState.heatLevelPercent)}% (${gameState.vaultTemp.toFixed(1)}°C)`, gaugeX, gaugeY - 5);

    // Gauge track
    ctx.fillStyle = '#0f2537';
    ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);

    // Heat fill bar
    let barColor = '#38bdf8';
    if (gameState.vaultTemp >= CONFIG.criticalTemp) {
        barColor = '#ef4444';
    } else if (gameState.vaultTemp >= CONFIG.activationThresholdTemp) {
        barColor = '#f59e0b';
    }
    ctx.fillStyle = barColor;
    ctx.fillRect(gaugeX, gaugeY, gaugeW * fillRatio, gaugeH);

    // Exact activation threshold marker
    const threshX = gaugeX + gaugeW * thresholdRatio;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(threshX, gaugeY - 3);
    ctx.lineTo(threshX, gaugeY + gaugeH + 3);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '9px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${CONFIG.activationThresholdTemp}°C`, threshX - 12, gaugeY + gaugeH + 11);

    // Clear Remaining Moves display badge
    const movesX = gaugeX + gaugeW + 20;
    const lowMoves = gameState.movesRemaining <= 4;
    ctx.fillStyle = 'rgba(6, 15, 24, 0.82)';
    ctx.strokeStyle = lowMoves ? '#f87171' : 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1;
    ctx.fillRect(movesX, gaugeY - 18, 108, 44);
    ctx.strokeRect(movesX, gaugeY - 18, 108, 44);

    ctx.fillStyle = lowMoves ? '#fca5a5' : '#bae6fd';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`MOVES: ${gameState.movesRemaining}`, movesX + 12, gaugeY + 9);

    // Circuit status badge
    const circX = movesX + 120;
    ctx.fillStyle = 'rgba(6, 15, 24, 0.82)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1;
    ctx.fillRect(circX, gaugeY - 18, 130, 44);
    ctx.strokeRect(circX, gaugeY - 18, 130, 44);

    ctx.fillStyle = gameState.latchedCount === circuitLatches.length ? '#34d399' : '#bae6fd';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`CIRCUITS: ${gameState.latchedCount}/${circuitLatches.length}`, circX + 12, gaugeY + 9);

    // Live feedback message banner
    if (gameState.feedbackTimer > 0 && gameState.feedbackText) {
        ctx.fillStyle = 'rgba(6, 15, 24, 0.85)';
        ctx.strokeStyle = gameState.feedbackColor;
        ctx.lineWidth = 1.5;
        ctx.fillRect(200, 66, 400, 26);
        ctx.strokeRect(200, 66, 400, 26);

        ctx.fillStyle = gameState.feedbackColor;
        ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(gameState.feedbackText, CONFIG.canvasWidth / 2, 83);
        ctx.textAlign = 'left';
    }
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
    if (gameState.mode === 'vault') {
        drawRestrictedAreas();
        drawFrostFractures();
        drawHazardZones();
        drawMovingObjects();
    }
    drawCryoPods();
    drawCircuitLatches();
    drawBimetallicValves();
    drawCryoPulses();
    drawPlayer();
    drawFrostParticles();
    drawHeatGauge();
    drawTutorialOverlay();
    drawLevelCompleteOverlay();
    drawEndStateOverlay();
    drawCrosshair();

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

    const dt = Math.min(0.05, (timestamp - gameState.lastTime) / 1000);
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
