const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI элементы
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const scoreDisplay = document.getElementById('score');
const finalScoreDisplay = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// Настройки игры
let gameRunning = false;
let score = 0;
let baseSpeed = 5;
let speed = baseSpeed;
let frameCount = 0;
let animationId;

// Частицы
let particles = [];

// Игрок с улучшенной анимацией
const player = {
    x: 120, 
    y: 0, 
    w: 50, 
    h: 75,
    vy: 0, 
    targetY: 0, 
    roadY: 0, 
    roadH: 0,
    runFrame: 0,
    legAngle: 0,
    armAngle: 0,
    bounce: 0
};

// Препятствия
let obstacles = [];
const obstacleTypes = [
    { emoji: '🗑️', size: 45, color: '#2d3748' },
    { emoji: '📦', size: 40, color: '#8b4513' },
    { emoji: '🛢️', size: 42, color: '#4a5568' },
    { emoji: '🚧', size: 48, color: '#ed8936' }
];

// Фон
let bgOffset = 0;
let bgOffset2 = 0;
const buildings = [];
const stars = [];
const windows = [];
const clouds = [];

// Инициализация размеров
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    // Дорога занимает нижние 40% экрана
    player.roadY = canvas.height * 0.6;
    player.roadH = canvas.height - player.roadY;
    player.y = player.roadY + player.roadH / 2 - player.h / 2;
    player.targetY = player.y;
    
    // Генерация звёзд
    stars.length = 0;
    for (let i = 0; i < 100; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * (player.roadY - 50),
            size: Math.random() * 2 + 1,
            twinkle: Math.random() * Math.PI * 2
        });
    }
    
    // Генерация облаков
    clouds.length = 0;
    for (let i = 0; i < 5; i++) {
        clouds.push({
            x: Math.random() * canvas.width,
            y: Math.random() * (player.roadY * 0.6),
            size: 40 + Math.random() * 40,
            speed: 0.2 + Math.random() * 0.3
        });
    }
    
    // Генерация зданий
    buildings.length = 0;
    let x = 0;
    while (x < canvas.width * 2) {
        const w = 70 + Math.random() * 100;
        const h = 120 + Math.random() * 200;
        buildings.push({ 
            x, 
            w, 
            h,
            windows: [],
            color: `hsl(${220 + Math.random() * 20}, ${20 + Math.random() * 10}%, ${15 + Math.random() * 5}%)`
        });
        
        // Окна в зданиях
        const rows = Math.floor(h / 35);
        const cols = Math.floor(w / 25);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (Math.random() > 0.5) {
                    buildings[buildings.length - 1].windows.push({
                        col: c,
                        row: r,
                        on: Math.random() > 0.4,
                        flicker: Math.random() * 0.1
                    });
                }
            }
        }
        x += w + 20 + Math.random() * 20;
    }
}

window.addEventListener('resize', resize);

// Управление
let keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

// Мышь / Тач
canvas.addEventListener('mousemove', e => {
    if (!gameRunning) return;
    const rect = canvas.getBoundingClientRect();
    const mouseY = e.clientY - rect.top;
    player.targetY = Math.max(
        player.roadY + 20, 
        Math.min(mouseY - player.h / 2, player.roadY + player.roadH - player.h - 20)
    );
});

canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (!gameRunning) return;
    const touchY = e.touches[0].clientY;
    player.targetY = Math.max(
        player.roadY + 20, 
        Math.min(touchY - player.h / 2, player.roadY + player.roadH - player.h - 20)
    );
}, { passive: false });

// Частицы
function createParticle(x, y, type) {
    const particle = {
        x, y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 1,
        type,
        size: 3 + Math.random() * 5
    };
    particles.push(particle);
}

function updateParticles() {
    particles = particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.02;
        p.size *= 0.98;
        return p.life > 0;
    });
}

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        if (p.type === 'spark') {
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.type === 'dust') {
            ctx.fillStyle = '#a0aec0';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.globalAlpha = 1;
}

// Генерация энергии и звука
let audioCtx;
let musicInterval;

function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    clearInterval(musicInterval);
    musicInterval = setInterval(() => playBeat(), 125);
}

function playBeat() {
    if (!gameRunning || !audioCtx) return;
    const t = audioCtx.currentTime;
    
    // Kick
    const kick = audioCtx.createOscillator();
    const kickGain = audioCtx.createGain();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(150, t);
    kick.frequency.exponentialRampToValueAtTime(0.01, t + 0.15);
    kickGain.gain.setValueAtTime(0.6, t);
    kickGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    kick.connect(kickGain).connect(audioCtx.destination);
    kick.start(t); 
    kick.stop(t + 0.15);
    
    // Hi-hat
    if (frameCount % 2 === 0) {
        const noise = audioCtx.createOscillator();
        const nGain = audioCtx.createGain();
        noise.type = 'square';
        noise.frequency.value = 8000;
        nGain.gain.setValueAtTime(0.03, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        noise.connect(nGain).connect(audioCtx.destination);
        noise.start(t); 
        noise.stop(t + 0.05);
    }
}

// Отрисовка фона
function drawBackground() {
    // Градиентное небо (закат/вечер)
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#1a1a2e');
    grad.addColorStop(0.3, '#2d1b4e');
    grad.addColorStop(0.6, '#4a1c6e');
    grad.addColorStop(1, '#1a1c2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Звёзды с мерцанием
    stars.forEach(star => {
        const twinkle = Math.sin(frameCount * 0.05 + star.twinkle) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Луна
    ctx.fillStyle = '#fef3c7';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(canvas.width * 0.85, canvas.height * 0.15, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    
    // Облака
    clouds.forEach(cloud => {
        cloud.x -= cloud.speed;
        if (cloud.x + cloud.size * 3 < 0) cloud.x = canvas.width + cloud.size;
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
        ctx.arc(cloud.x + cloud.size * 0.5, cloud.y - cloud.size * 0.2, cloud.size * 0.8, 0, Math.PI * 2);
        ctx.arc(cloud.x + cloud.size, cloud.y, cloud.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Здания (параллакс)
    bgOffset += speed * 0.2;
    if (bgOffset > canvas.width) bgOffset = 0;
    
    buildings.forEach(b => {
        let drawX = b.x - bgOffset;
        while (drawX < canvas.width) {
            // Здание
            ctx.fillStyle = b.color;
            ctx.fillRect(drawX, canvas.height - player.roadH - b.h, b.w, b.h);
            
            // Окна
            b.windows.forEach(win => {
                const flicker = Math.random() < win.flicker ? Math.random() : 1;
                if (win.on && flicker > 0.5) {
                    ctx.fillStyle = `rgba(255, 234, 167, ${0.6 + Math.random() * 0.4})`;
                    const winX = drawX + 10 + win.col * 25;
                    const winY = canvas.height - player.roadH - b.h + 15 + win.row * 35;
                    ctx.fillRect(winX, winY, 15, 20);
                }
            });
            
            drawX += canvas.width * 2;
        }
    });
    
    // Дорога
    ctx.fillStyle = '#1a1d26';
    ctx.fillRect(0, player.roadY, canvas.width, player.roadH);
    
    // Бордюр
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(0, player.roadY, canvas.width, 8);
    
    // Разметка дороги с анимацией
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.setLineDash([50, 50]);
    ctx.lineDashOffset = -bgOffset * 2;
    ctx.beginPath();
    ctx.moveTo(0, player.roadY + player.roadH / 2);
    ctx.lineTo(canvas.width, player.roadY + player.roadH / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Полосы по краям
    ctx.fillStyle = '#e53e3e';
    ctx.fillRect(0, player.roadY, canvas.width, 4);
    ctx.fillRect(0, player.roadY + player.roadH - 4, canvas.width, 4);
}

// Отрисовка улучшенного игрока
function drawPlayer() {
    const { x, y, w, h, runFrame, legAngle, armAngle, bounce } = player;
    
    // Анимация бега
    const runCycle = Math.sin(runFrame * 0.3) * 0.5;
    const legSwing = Math.sin(runFrame * 0.4) * 0.6;
    const armSwing = Math.cos(runFrame * 0.4) * 0.5;
    const bounceY = Math.abs(Math.sin(runFrame * 0.4)) * 5;
    
    // Тень
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x + w/2, y + h + 8, w/2.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Пыль от ног (частицы)
    if (frameCount % 8 === 0 && gameRunning) {
        createParticle(x + w/2, y + h, 'dust');
    }
    
    // Ноги (анимированные)
    ctx.strokeStyle = '#fbd38d'; // цвет кожи
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    
    // Левая нога
    ctx.save();
    ctx.translate(x + w/2 - 8, y + h - 30);
    ctx.rotate(legSwing - 0.3);
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(-5, 0, 10, 25);
    // Кроссовок
    ctx.fillStyle = '#3182ce';
    ctx.beginPath();
    ctx.roundRect(-8, 20, 16, 10, 5);
    ctx.fill();
    ctx.restore();
    
    // Правая нога
    ctx.save();
    ctx.translate(x + w/2 + 8, y + h - 30);
    ctx.rotate(-legSwing + 0.3);
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(-5, 0, 10, 25);
    // Кроссовок
    ctx.fillStyle = '#3182ce';
    ctx.beginPath();
    ctx.roundRect(-8, 20, 16, 10, 5);
    ctx.fill();
    ctx.restore();
    
    // Тело (торс)
    ctx.fillStyle = '#e53e3e'; // красная футболка
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 25 + bounceY, w - 10, 35, 8);
    ctx.fill();
    
    // Полоски на футболке
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 35 + i * 10 + bounceY);
        ctx.lineTo(x + w - 8, y + 35 + i * 10 + bounceY);
        ctx.stroke();
    }
    
    // Руки (анимированные)
    ctx.strokeStyle = '#fbd38d';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    
    // Левая рука
    ctx.save();
    ctx.translate(x + 12, y + 30 + bounceY);
    ctx.rotate(armSwing - 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 25);
    ctx.stroke();
    // Кулак
    ctx.fillStyle = '#fbd38d';
    ctx.beginPath();
    ctx.arc(0, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    
    // Правая рука
    ctx.save();
    ctx.translate(x + w - 12, y + 30 + bounceY);
    ctx.rotate(-armSwing + 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 25);
    ctx.stroke();
    // Кулак
    ctx.fillStyle = '#fbd38d';
    ctx.beginPath();
    ctx.arc(0, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    
    // Голова
    ctx.fillStyle = '#fbd38d'; // цвет кожи
    ctx.beginPath();
    ctx.arc(x + w/2, y + 18 + bounceY, 16, 0, Math.PI * 2);
    ctx.fill();
    
    // Волосы (торчащие)
    ctx.fillStyle = '#f6e05e'; // жёлтые
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI + Math.PI;
        const spikeLength = 8 + Math.random() * 4;
        const x1 = x + w/2 + Math.cos(angle) * 14;
        const y1 = y + 18 + bounceY + Math.sin(angle) * 14;
        const x2 = x + w/2 + Math.cos(angle) * (14 + spikeLength);
        const y2 = y + 18 + bounceY + Math.sin(angle) * (14 + spikeLength);
        if (i === 0) ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x + w/2 + Math.cos(angle + 0.2) * 14, y + 18 + bounceY + Math.sin(angle + 0.2) * 14);
    }
    ctx.closePath();
    ctx.fill();
    
    // Кепка
    ctx.fillStyle = '#2b6cb0'; // синяя
    ctx.beginPath();
    ctx.arc(x + w/2, y + 14 + bounceY, 17, Math.PI, Math.PI * 2.2);
    ctx.fill();
    // Козырёк
    ctx.beginPath();
    ctx.ellipse(x + w/2 + 12, y + 12 + bounceY, 10, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    
    // Лицо
    // Глаза
    ctx.fillStyle = '#1a202c';
    ctx.beginPath();
    ctx.arc(x + w/2 - 5, y + 16 + bounceY, 2.5, 0, Math.PI * 2);
    ctx.arc(x + w/2 + 5, y + 16 + bounceY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Улыбка
    ctx.strokeStyle = '#1a202c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + w/2, y + 20 + bounceY, 6, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    
    // Эффект скорости (линии)
    if (speed > 8 && frameCount % 3 === 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
            const lineY = y + Math.random() * h;
            ctx.beginPath();
            ctx.moveTo(x - 20 - Math.random() * 30, lineY);
            ctx.lineTo(x - 5, lineY);
            ctx.stroke();
        }
    }
}

// Препятствия
function spawnObstacle() {
    if (Math.random() > 0.025) return;
    
    const type = obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)];
    obstacles.push({
        x: canvas.width + 50,
        y: player.roadY + 30 + Math.random() * (player.roadH - type.size - 60),
        w: type.size, 
        h: type.size,
        type: type.emoji,
        color: type.color,
        rotation: 0,
        wobble: Math.random() * Math.PI * 2
    });
}

function drawObstacles() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    obstacles.forEach(ob => {
        ob.wobble += 0.1;
        const wobbleY = Math.sin(ob.wobble) * 3;
        
        // Тень
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(ob.x + ob.w/2, ob.y + ob.h + 5, ob.w/2.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Свечение вокруг препятствия
        ctx.shadowColor = ob.color;
        ctx.shadowBlur = 15;
        
        // Эмодзи
        ctx.font = `bold ${ob.w}px Arial`;
        ctx.fillText(ob.type, ob.x + ob.w/2, ob.y + ob.h/2 + wobbleY);
        
        ctx.shadowBlur = 0;
    });
}

// Логика
function update() {
    if (!gameRunning) return;
    
    frameCount++;
    score++;
    speed = baseSpeed + (score / 600); // Плавное ускорение
    
    // Управление игроком
    if (keys['ArrowUp'] || keys['KeyW']) player.targetY -= 5;
    if (keys['ArrowDown'] || keys['KeyS']) player.targetY += 5;
    
    player.targetY = Math.max(
        player.roadY + 20, 
        Math.min(player.roadY + player.roadH - player.h - 20, player.targetY)
    );
    
    // Плавное движение
    player.y += (player.targetY - player.y) * 0.12;
    player.runFrame++;
    
    // Спавн препятствий
    spawnObstacle();
    
    // Движение препятствий
    obstacles.forEach(ob => {
        ob.x -= speed;
    });
    
    // Удаление ушедших препятствий
    obstacles = obstacles.filter(ob => ob.x + ob.w > -50);
    
    // Коллизии (с небольшим допуском)
    for (const ob of obstacles) {
        const padding = 12; // Уменьшаем хитбокс для более честной игры
        if (
            player.x + padding < ob.x + ob.w - padding &&
            player.x + player.w - padding > ob.x + padding &&
            player.y + padding < ob.y + ob.h - padding &&
            player.y + player.h - padding > ob.y + padding
        ) {
            // Создаём эффект взрыва частиц
            for (let i = 0; i < 20; i++) {
                createParticle(player.x + player.w/2, player.y + player.h/2, 'spark');
            }
            gameOver();
            return;
        }
    }
    
    // Обновление частиц
    updateParticles();
    
    // Обновление счёта
    scoreDisplay.textContent = `Очки: ${Math.floor(score / 10)}`;
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    
    if (gameRunning) {
        drawObstacles();
        drawPlayer();
        drawParticles();
    }
}

function gameLoop() {
    update();
    draw();
    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    resize();
    gameRunning = true;
    score = 0;
    speed = baseSpeed;
    frameCount = 0;
    obstacles = [];
    particles = [];
    player.targetY = player.y;
    player.runFrame = 0;
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    initAudio();
    if (!animationId) gameLoop();
}

function gameOver() {
    gameRunning = false;
    finalScoreDisplay.textContent = `Очки: ${Math.floor(score / 10)}`;
    gameOverScreen.classList.remove('hidden');
    clearInterval(musicInterval);
}

// События
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
window.addEventListener('resize', () => { 
    if(gameRunning) resize(); 
});

// Первый запуск
resize();
draw(); // Отрисовать начальный экран