let canvas = document.getElementById('gameCanvas');
let ctx = canvas.getContext('2d');
let wallY = 0;

let keys = {
    ArrowLeft: false,
    ArrowRight: false,
    a: false, d: false,
};
window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = true;
});
window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
});
window.addEventListener('touchstart', (e) => {
    let touchX = e.touches[0].clientX;

    if (touchX < GAME_WIDTH / 2) {
        keys.ArrowLeft = true;
    } else {
        keys.ArrowRight = true;
    }
});
window.addEventListener('touchend', (e) => {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
});

let startScreen = document.getElementById('start-screen');
let gameOverScreen = document.getElementById('game-over-screen');
let hud = document.getElementById('hud');
let scoreDisplay = document.getElementById('score');
let finalScoreDisplay = document.getElementById('final-score');

var startBtn = document.getElementById('start-btn');
var restartBtn = document.getElementById('restart-btn');

let coins = [];
let runCoins = 0;
let gameState = "START";
let score = 0;
let totalCoins = parseInt(localStorage.getItem('skyIslandCoins')) || 0;
let playerColor = localStorage.getItem('skyIslandSkin') || '#FF007F';
let ownsCyan = localStorage.getItem('skyIslandCyanSkin') === 'true';
let ownsDrone = localStorage.getItem('skyIslandDrone') === 'true';
let drone = { x: 0, y: 0, fireTimer: 0 };

let bestScore = sessionStorage.getItem('skyIslandBest') || 0;
let maxAltitude = 0;
let shakeTime = 0;
let particles = [];
let stars = [];
for (let i = 0; i < 60; i++) {
    stars.push({
        x: Math.random() * 2000,
        y: Math.random() * 2000,
        size: Math.random() * 2 + 1,
        speed: Math.random() * 0.4 + 1 //for 3d effect
    });
}
let powerups = [];
let lasers = [];
let birds = [];

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameState === 'PLAYING') {
        lasers.push({ x: player.x + player.width / 2 - 2, y: player.y, vy: -15 });
        playSound('laser');
    }
});

class Bird {
    constructor(y) {
        this.y = y;
        this.width = 30;
        this.height = 20;
        this.isMovingRight = Math.random() > 0.5;
        this.x = this.isMovingRight ? -50 : GAME_WIDTH + 50;
        this.vx = (this.isMovingRight ? 1 : -1) * (2 + Math.random() * 3);
        this.isDead = false;
    }
    update() {
        this.x += this.vx;
    }
    draw(ctx) {
        if (this.isDead) return;
        ctx.fillStyle = '#e67357';
        ctx.beginPath();
        if (this.isMovingRight) {
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.width, this.y + this.height / 2);
            ctx.lineTo(this.x, this.y + this.height);
        } else {
            ctx.moveTo(this.x + this.width, this.y);
            ctx.lineTo(this.x, this.y + this.height / 2);
            ctx.lineTo(this.x + this.width, this.y + this.height);
        }
        ctx.fill();
    }
}

//--sounds
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'jump') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.1);

        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.1, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);

    } else if (type === 'laser') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);

        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'coin') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    } else if (type === 'death') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
    }
}

let GAME_WIDTH = canvas.parentElement.clientWidth;
let GAME_HEIGHT = canvas.parentElement.clientHeight;

function resize() {
    GAME_WIDTH = canvas.parentElement.clientWidth;
    GAME_HEIGHT = canvas.parentElement.clientHeight;
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
}
window.addEventListener('resize', resize);
resize();

let player = {
    x: GAME_WIDTH / 2 - 20,
    y: 100,
    width: 40, height: 40, vy: 0,
    gravity: 0.8, vx: 0,
    speed: 9,
    jumpForce: -17,
    jetpackTime: 0,
    hp: 5,
    invulnerableTime: 0
};

let platforms = [];

class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.size = Math.random() * 8 + 4;
        this.life = 1.0;
        this.color = color;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.05;
    }
    draw(ctx) {
        if (this.life <= 0) return;
        ctx.fillStyle = this.color;
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}
function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

class Platform {
    constructor(x, y, type = 0) {
        this.x = x; this.y = y;
        this.width = 100;
        this.height = 20;
        this.type = type; //0 is normal, 1=moving, 2=fragile, 3=bouncing

        this.vx = (Math.random() > 0.5 ? 2 : -2);
        this.isBroken = false;
    }
    update() {
        if (this.type === 1) {
            this.x += this.vx;
            if (this.x < 0 || this.x + this.width > GAME_WIDTH) {
                this.vx *= -1;
            }
        }
    }
    draw(ctx) {
        if (this.isBroken) return;

        if (this.type === 0) ctx.fillStyle = '#8397a7'; //normal rock
        if (this.type === 1) ctx.fillStyle = '#e67357'; //moving
        if (this.type === 2) ctx.fillStyle = '#a6b1e1'; //fragile
        if (this.type === 3) ctx.fillStyle = '#80ed99'; //bouncing

        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + this.width, this.y + 4);
        ctx.lineTo(this.x + this.width - 8, this.y + this.height);
        ctx.lineTo(this.x + 12, this.y + this.height + 6);
        ctx.closePath();
        ctx.fill();
    }
}
function getRandomType() {
    let r = Math.random();
    if (r < 0.70) return 0;
    if (r < 0.80) return 1;
    if (r < 0.90) return 2;
    return 3;
}

function generateStartingPlatforms() {
    platforms = [];
    platforms.push(new Platform(GAME_WIDTH / 2 - 50, GAME_HEIGHT - 50));

    let currentY = GAME_HEIGHT - 150;

    while (currentY > 0) {
        let randomX = Math.random() * (GAME_WIDTH - 100);
        platforms.push(new Platform(randomX, currentY, getRandomType()));

        currentY -= Math.random() * 60 + 80;
    }
}
generateStartingPlatforms();

function startGame() {
    console.log("Game started");
    gameState = "PLAYING";
    score = 0;
    maxAltitude = 0;
    coins = [];
    runCoins = 0;
    wallY = GAME_HEIGHT + 300;
    birds = [];
    lasers = [];
    powerups = [];
    player.jetpackTime = 0;
    player.magnetTime = 0;
    player.hasShield = false;
    scoreDisplay.innerText = score;
    player.hp = 5;
    player.invulnerableTime = 0;
    player.gravity = 0.8;
    document.getElementById('hud-hp').innerText = '❤'.repeat(player.hp);
    document.getElementById('hud-coins').innerText = runCoins;

    player.x = GAME_WIDTH / 2 - 20;
    player.y = GAME_HEIGHT / 2;
    drone.x = player.x - 25;
    drone.y = player.y;
    drone.fireTimer = 0;
    player.vy = 0;

    generateStartingPlatforms();

    gameOverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
}
startBtn.addEventListener('click', () => {
    playSound('jump');
    startScreen.classList.add('zoom-in');

    setTimeout(() => {
        startScreen.classList.add('hidden');
        startGame();
    }, 800);
});
restartBtn.addEventListener('click', startGame);

function gameLoop() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.save();
    if (shakeTime > 0) {
        let dx = (Math.random() - 0.5) * 15;
        let dy = (Math.random() - 0.5) * 15;
        ctx.translate(dx, dy);
        shakeTime--;
    }

    if (gameState === "PLAYING") {

        player.vx = 0;
        if (keys.ArrowLeft || keys.a) player.vx = -player.speed;
        if (keys.ArrowRight || keys.d) player.vx = player.speed;

        player.x += player.vx;

        if (player.x > GAME_WIDTH) {
            player.x = -player.width;
        } else if (player.x + player.width < 0) {
            player.x = GAME_WIDTH;
        }

        if (player.jetpackTime > 0) {
            // player.vy = -10; // too slow
            player.vy = -25;
            player.jetpackTime--;
            shakeTime = 2;
            spawnParticles(player.x + 20, player.y + player.height, '#00f0ff', 4);
        } else {
            player.vy += player.gravity;
        }
        platforms.forEach(plat => plat.update());

        player.y += player.vy;

        if (player.vy > 0) {
            platforms.forEach(plat => {
                if (!plat.isBroken && player.x < plat.x + plat.width &&
                    player.x + player.width > plat.x &&
                    player.y + player.height > plat.y &&
                    player.y + player.height < plat.y + plat.height + player.vy) {

                    player.y = plat.y - player.height;

                    if (plat.type === 3) {
                        player.vy = player.jumpForce * 1.5;
                        shakeTime = 8;
                        spawnParticles(player.x, player.y + player.height, '#80ed99', 15);
                        playSound('jump');
                    } else {
                        player.vy = player.jumpForce;
                        spawnParticles(plat.x + plat.width / 2, plat.y, '#8387a7', 5);
                        playSound('jump');
                    }
                    if (plat.type === 2) {
                        plat.isBroken = true;
                        spawnParticles(plat.x + plat.width / 2, plat.y, '#a6b1e1', 20);
                    }
                }
            });
        }

        if (player.y < GAME_HEIGHT / 2) {
            let diff = (GAME_HEIGHT / 2) - player.y;
            player.y += diff;

            maxAltitude += diff;

            wallY += diff * 0.8;

            stars.forEach(star => {
                star.y += diff * star.speed;
                if (star.y > GAME_HEIGHT) {
                    star.y = 0;
                    star.x = Math.random() * GAME_WIDTH;
                }
            });
            let bg = document.getElementById('sky-background');
            if (score < 400) {
                player.gravity = 0.8;
                bg.style.background = 'linear-gradient(to bottom, #4facfe, #00f2fe)';
            } else if (score < 1000) {
                player.gravity = 0.8;
                if (Math.random() < 0.005) {
                    bg.style.background = '#ffffff';
                    shakeTime = 6;
                } else {
                    bg.style.background = 'linear-gradient(to bottom, #141e30, #243b55)';
                }
            } else {
                player.gravity = 0.55;
                bg.style.background = 'linear-gradient(to bottom, #050510, #1a0826)';
            }

            let calculatedScore = Math.floor(maxAltitude / 10);
            if (calculatedScore > score) {
                score = calculatedScore;
                scoreDisplay.innerText = score;
                if (score > bestScore) {
                    bestScore = score;
                    sessionStorage.setItem('skyIslandBest', bestScore);
                }
            }

            powerups.forEach(p => { p.y += diff; });
            coins.forEach(c => { c.y += diff; });
            platforms.forEach(plat => {
                plat.y += diff;
            });
            birds.forEach(bird => {
                bird.y += diff;
            });

            let highestPlatform = platforms[platforms.length - 1];
            if (highestPlatform.y > 0) {
                let randomX = Math.random() * (GAME_WIDTH - 100);
                platforms.push(new Platform(randomX, highestPlatform.y - 120, getRandomType()));

                if (Math.random() < 0.05) {
                    let pType = Math.floor(Math.random() * 3);
                    powerups.push({ x: randomX + 40, y: highestPlatform.y - 180, active: true, type: pType });
                }
                if (Math.random() < 0.30) {
                    let count = Math.random() < 0.25 ? 5 : 1;
                    for (let i = 0; i < count; i++) {
                        coins.push({
                            x: randomX + 40,
                            y: highestPlatform.y - 155 - (i * 35),
                            active: true,
                            angle: 1 * 0.3
                        });
                    }
                }

                let birdChance = 0.02 + Math.min(score / 500, 1) * 0.38;
                if (Math.random() < birdChance) {
                    birds.push(new Bird(Math.random() * (GAME_HEIGHT / 2)));
                }
            }
        }
        // --- enemies entry
        lasers.forEach(laser => {
            laser.x += laser.vx || 0;
            laser.y += laser.vy;
        });
        if (ownsDrone) {
            let targetX = player.x + (player.vx < 0 ? 50 : -26);
            let targetY = player.y - 8 + Math.sin(Date.now() / 180) * 6;
            drone.x += (targetX - drone.x) * 0.15;
            drone.y += (targetY - drone.y) * 0.15;

            if (drone.fireTimer > 0) drone.fireTimer--;
            if (drone.fireTimer <= 0) {
                let targetBird = birds.find(b => !b.isDead && b.y > -20 && b.y < GAME_HEIGHT);
                if (targetBird) {
                    let dx = (targetBird.x + targetBird.width / 2) - (drone.x + 9);
                    let dy = (targetBird.y + targetBird.height / 2) - (drone.y + 7);
                    let dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist > 0) {
                        lasers.push({
                            x: drone.x + 6,
                            y: drone.y,
                            vx: (dx / dist) * 12,
                            vy: (dy / dist) * 12,
                            isDrone: true
                        });
                        playSound('laser');
                        drone.fireTimer = 65;
                    }
                }

            }
        }

        birds.forEach(bird => {
            bird.update();

            lasers.forEach(laser => {
                if (!bird.isDead && laser.x > bird.x && laser.x < bird.x + bird.width &&
                    laser.y < bird.y + bird.height && laser.y > bird.y) {

                    bird.isDead = true;
                    laser.y = -999;
                    spawnParticles(bird.x + bird.width / 2, bird.y, '#e67357', 20);
                    shakeTime = 5;
                    score += 50; // Bonus bonus bonus
                    scoreDisplay.innerText = score;
                }
            });
            let hitMargin = 8;
            if (!bird.isDead && player.x + hitMargin < bird.x + bird.width &&
                player.x + player.width - hitMargin > bird.x &&
                player.y + hitMargin < bird.y + bird.height &&
                player.y + player.height - hitMargin > bird.y) {

                if (player.jetpackTime > 0) {
                    bird.isDead = true;
                    spawnParticles(bird.x + bird.width / 2, bird.y, '#e67357', 20);
                } else if (player.hasShield) {
                    bird.isDead = true;
                    player.hasShield = false;
                    shakeTime = 10;
                    playSound('laser');
                    spawnParticles(player.x, player.y, '#4169E1', 40);
                } else if (player.invulnerableTime <= 0) {
                    player.hp--;
                    player.invulnerableTime = 60;
                    shakeTime = 15;
                    playSound('death');
                    spawnParticles(player.x, player.y, '#FF007F', 20);

                    document.getElementById('hud-hp').innerText = '❤'.repeat(Math.max(0, player.hp)) + '🖤'.repeat(Math.max(0, 5 - player.hp));
                    if (player.hp <= 0) {
                        gameState = "GAMEOVER";
                        hud.classList.add('hidden');
                        gameOverScreen.classList.remove('hidden');
                        finalScoreDisplay.innerText = score;
                        document.getElementById('best-score').innerText = bestScore;
                        shakeTime = 20;
                        spawnParticles(player.x, player.y, '#FF007F', 50);
                    }
                }
            }
        });
        wallY -= 0.5;
        if (player.y + player.height > wallY) {
            player.y = GAME_HEIGHT + 100;
        }

        // --- d by fallin
        if (player.y > GAME_HEIGHT) {
            gameState = "GAMEOVER";
            hud.classList.add('hidden');
            gameOverScreen.classList.remove('hidden');
            finalScoreDisplay.innerText = score;
            document.getElementById('best-score').innerText = bestScore;
            shakeTime = 20;
            spawnParticles(player.x, player.y, '#FF007F', 40);
            playSound('death');
        }
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    stars.forEach(star => {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    });

    platforms = platforms.filter(plat => plat.y < GAME_HEIGHT + 100);
    platforms.forEach(plat => plat.draw(ctx));

    // our pixl birdie
    if (player.invulnerableTime > 0) {
        player.invulnerableTime--;
    }
    if (player.invulnerableTime === 0 || Math.floor(player.invulnerableTime / 4) % 2 !== 0) {
        let px = player.x;
        let py = player.y;
        let isMovingLeft = player.vx < 0;

        ctx.fillStyle = playerColor;
        ctx.fillRect(px + 8, py + 8, 24, 24);

        ctx.fillStyle = '#333';
        ctx.fillRect(isMovingLeft ? px + 32 : px + 4, py + 16, 4, 8);

        ctx.fillStyle = player.vy < 0 ? '#fff' : '#ddd';
        ctx.fillRect(px + 12, player.vy < 0 ? py + 12 : py + 16, 16, 8)

        ctx.fillStyle = '#FFD700';
        ctx.fillRect(isMovingLeft ? px : px + 32, py + 12, 8, 6);

        ctx.fillStyle = '#000';
        ctx.fillRect(isMovingLeft ? px + 12 : px + 24, py + 10, 4, 4);

        if (player.hasShield) {
            ctx.beginPath();
            ctx.arc(px + 20, py + 20, 30, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(65, 105, 225, 0.8)';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.fillStyle = 'rgba(65, 105, 225, 0.3)'
        }
    } if (ownsDrone) {
        ctx.fillStyle = '#2b3a42';
        ctx.fillRect(drone.x, drone.y, 18, 14);
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(drone.x + 4, drone.y + 4, 10, 4);
        ctx.fillRect(drone.x + 8, drone.y - 4, 2, 4);
        if (Math.random() > 0.3) {
            ctx.fillStyle = '#FFD700';
            ctx.fillRect(drone.x + 6, drone.y + 14, 6, 4);
        }
    }


    ctx.fillStyle = 'rgba(255, 0, 50, 0.4)';
    ctx.fillRect(0, wallY, GAME_WIDTH, GAME_HEIGHT);
    ctx.fillStyle = '#ff0032';
    ctx.fillRect(0, wallY, GAME_WIDTH, 5);

    powerups.forEach(p => {
        if (!p.active) return;

        if (p.type === 0 || p.type === undefined) ctx.fillStyle = '#00f0ff';
        else if (p.type === 1) ctx.fillStyle = '#FFD700';
        else ctx.fillStyle = '#4169E1';

        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 15;

        ctx.beginPath();
        ctx.arc(p.x + 10, p.y + 10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (player.x < p.x + 20 && player.x + player.width > p.x &&
            player.y < p.y + 20 && player.y + player.height > p.y) {
            p.active = false;
            playSound('jump');

            if (p.type === 0 || p.type === undefined) player.jetpackTime = 120;
            if (p.type === 1) player.magnetTime = 300;
            if (p.type === 2) player.hasShield = true;
        }
    });


    birds.forEach(b => b.draw(ctx));
    lasers.forEach(l => {
        ctx.fillStyle = l.isDrone ? '#00f0ff' : '#80ed99';
        ctx.fillRect(l.x, l.y, l.isDrone ? 7 : 4, l.isDrone ? 7 : 15);
    });

    particles.forEach(p => p.update());
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => p.draw(ctx));

    //--coins collectibiles
    if (player.magnetTime > 0) player.magnetTime--;
    coins.forEach(c => {
        if (!c.active) return;

        if (player.magnetTime > 0) {
            let dx = (player.x + 20) - c.x;
            let dy = (player.y + 20) - c.y;
            let dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > 0 && dist < 250) {
                c.x += (dx / dist) * 12;
                c.y += (dy / dist) * 12;
            }
        }
        c.angle += 0.1;

        ctx.fillStyle = '#FFD700';
        ctx.shadowColor = '#FFA500';
        ctx.shadowBlur = 10;
        ctx.beginPath();

        ctx.ellipse(c.x, c.y, Math.max(1, 10 * Math.abs(Math.cos(c.angle))), 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (player.x < c.x + 10 && player.x + player.width > c.x - 10 &&
            player.y < c.y + 15 && player.y + player.height > c.y - 15) {
            c.active = false;
            runCoins++;
            totalCoins++;
            localStorage.setItem('skyIslandCoins', totalCoins);
            document.getElementById('hud-coins').innerText = runCoins;
            playSound('coin');
        }
    });
    coins = coins.filter(c => c.active && c.y < GAME_HEIGHT + 100);
    birds = birds.filter(b => b.y < GAME_HEIGHT + 100 && !b.isDead);
    lasers = lasers.filter(l => l.y > -100 && l.y < GAME_HEIGHT + 100 && l.x > -50 && l.x < GAME_WIDTH + 50);
    powerups = powerups.filter(p => p.y < GAME_HEIGHT + 120);

    ctx.restore();

    requestAnimationFrame(gameLoop);
}
gameLoop();

for (let i = 0; i < 40; i++) {
    let r = document.createElement('div');
    r.className = 'rock-shape';

    r.style.left = (Math.random() * 120 - 10) + '%';
    r.style.top = (Math.random() * 120 - 10) + '%';
    r.style.width = (Math.random() * 80 + 40) + 'px';
    r.style.height = (Math.random() * 80 + 40) + 'px';

    let colors = ['#8397a7', '#e67357', '#a6b1e1', '#80ed99'];
    r.style.background = colors[Math.floor(Math.random() * colors.length)];
    r.style.transform = `rotate(${Math.random() * 360}deg)`;
    startScreen.appendChild(r);
}
//shop
let shopBtn = document.getElementById('shop-btn');
let gameOverShopBtn = document.getElementById('gameover-shop-btn');
let closeShopBtn = document.getElementById('close-shop-btn');
let shopScreen = document.getElementById('shop-screen')
let bankDisplay = document.getElementById('bank-coins');
let fromGameOver = false;

shopBtn.addEventListener('click', () => {
    fromGameOver = false;
    startScreen.classList.add('hidden');
    shopScreen.classList.remove('hidden');
    bankDisplay.innerText = totalCoins;

    if (ownsCyan) {
        document.getElementById('skin-cyan').querySelector('p').innerHTML = "Shine in GRR<br>Owned!";
    }
    if (ownsDrone) {
        document.getElementById('buy-drone').querySelector('p').innerHTML = "Wingman Drone<br><strong>Active!</strong>";
    }
});
gameOverShopBtn.addEventListener('click', () => {
    fromGameOver = true;
    gameOverScreen.classList.add('hidden');
    shopScreen.classList.remove('hidden');
    bankDisplay.innerText = totalCoins;

    if (ownsCyan) {
        document.getElementById('skin-cyan').querySelector('p').innerHTML = "Shine in GRR<br>Owned!";
    }
    if (ownsDrone) {
        document.getElementById('buy-drone').querySelector('p').innerHTML = "Wingman Drone<br><strong>Active!</strong>";
    }
});

closeShopBtn.addEventListener('click', () => {
    shopScreen.classList.add('hidden');
    if (fromGameOver) {
        gameOverScreen.classList.remove('hidden');
    } else {
        startScreen.classList.remove('hidden');
    }
});

//equipping skin
document.getElementById('skin-pink').addEventListener('click', () => {
    playerColor = '#FF007F';
    localStorage.setItem('skyIslandSkin', playerColor);
    playSound('jump');
});

document.getElementById('skin-cyan').addEventListener('click', () => {
    if (ownsCyan) {
        playerColor = '#079c1b';
        localStorage.setItem('skyIslandSkin', playerColor);
        playSound('jump');
    } else if (totalCoins >= 10) {
        totalCoins -= 10;
        localStorage.setItem('skyIslandCoins', totalCoins);
        ownsCyan = true;
        localStorage.setItem('skyIslandCyanSkin', 'true');

        playerColor = '#079c1b';
        localStorage.setItem('skyIslandSkin', playerColor);

        bankDisplay.innerText = totalCoins;
        document.getElementById('skin-cyan').querySelector('p').innerHTML = "Shine in GRR<br>Owned!";
        playSound('coin');
    }
});
document.getElementById('buy-drone').addEventListener('click', () => {
    if (!ownsDrone && totalCoins >= 25) {
        totalCoins -= 25;
        localStorage.setItem('skyIslandCoins', totalCoins);
        ownsDrone = true;
        localStorage.setItem('skyIslandDrone', 'true');
        bankDisplay.innerText = totalCoins;
        document.getElementById('buy-drone').querySelector('p').innerHTML = "Wingman Drone<br><strong>Active!</strong>";
        playSound('coin');
    }
})