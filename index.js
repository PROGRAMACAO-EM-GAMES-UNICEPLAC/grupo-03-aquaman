const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");

// Inicialização do tamanho do Canvas
canvas.width = window.innerWidth;
canvas.height = window.innerHeight - 20;

let isGameOver = false;
let isGameStarted = false;
let isPaused = false;
let score = 0;
let level = 1;
let enemySpeed = 4;
let enemyBulletSpeed = 4;

// Sistema de vidas do jogador
let playerLives = 3;
const maxPlayerLives = 3;

// --- Sons ---
const sounds = {
    shootPlayer: new Audio("efeitos/som/projetil_jogador.wav"),
    shootEnemy: new Audio("efeitos/som/projetil_inimigo.wav"),
    hit: new Audio("efeitos/som/hit.wav"),
    gameOver: new Audio("efeitos/som/game_over.wav"),
    gameStart: new Audio("efeitos/som/game_start.wav")
};

// --- Carregamento das Imagens ---
const barrierImageMeio = new Image();
barrierImageMeio.src = "efeitos/Imagens/pedralateral.png";

const barrierImageCanto = new Image();
barrierImageCanto.src = "efeitos/Imagens/pedrameio.png";

const playerImage = new Image();
playerImage.src = "efeitos/Imagens/aquaman.png";

const playerBulletImage = new Image();
playerBulletImage.src = "efeitos/Imagens/Projetil_jogador.png";

const enemySprites = [new Image(), new Image(), new Image()];
enemySprites[0].src = "efeitos/Imagens/Arraia_RoxaSprite1.png";
enemySprites[1].src = "efeitos/Imagens/Arraia_RoxaSprite2.png";
enemySprites[2].src = "efeitos/Imagens/Arraia_RoxaSprite3.png";

const bossImage = new Image();
bossImage.src = "efeitos/Imagens/Arraia_cinza(img).png";

const enemyBulletImage = new Image();
enemyBulletImage.src = "efeitos/Imagens/Projetil_inimigo.png";

// --- Barreiras (Pedras) ---
const barriers = [
    { x: canvas.width / 4 - 75, y: canvas.height - 280, width: 150, height: 20, type: 'meio' },
    { x: (canvas.width * 3) / 4 - 75, y: canvas.height - 280, width: 150, height: 20, type: 'meio' },
    { x: (canvas.width / 2) - 35, y: canvas.height - 170, width: 70, height: 20, type: 'canto' }
];

// --- Jogador ---
const player = {
    x: canvas.width / 2 - 35,
    y: canvas.height - 110,
    width: 70,
    height: 70,
    speed: 5,
    bullets: [],
    rotation: 0,
    targetRotation: 0
};

// --- Estado dos Controles ---
const keys = { left: false, right: false };

// --- EASTER EGGS: ATLANTIS inicia batalha exclusiva com Kraken e libera o tridente. ---
// As palavras nao usam P, evitando conflito com a tecla de pausa.
let secretInput = "";
let activatedSecrets = new Set();
let secretMessage = "";
let secretMessageUntil = 0;
let tridentUntil = 0;
let kraken = null;
let secretBossPhase = false;
let treasure = null;
let treasureWon = false;
let frameTick = 0;

function showSecretMessage(message, duration = 3500) {
    secretMessage = message;
    secretMessageUntil = Date.now() + duration;
}

function activateSecret(code) {
    if (activatedSecrets.has(code) || !isGameStarted || isGameOver || isPaused) return;
    if (code === "ATLANTIS") {
        // A batalha secreta substitui a rodada normal: sem arraias nem tiros antigos.
        secretBossPhase = true;
        enemies.length = 0;
        enemyBullets.length = 0;
        player.bullets.length = 0;
        tridentUntil = Date.now() + 15000;
        kraken = {
            x: Math.max(10, canvas.width / 2 - 90), y: 100,
            width: 180, height: 120,
            hp: 30, maxHp: 30, direction: 3, shotCooldown: 65
        };
        showSecretMessage("ATLANTIS! TRIDENTE LENDARIO VS KRAKEN!", 4500);
    } else if (code === "OCEANO") {
        playerLives = Math.min(maxPlayerLives, playerLives + 1);
        showSecretMessage("BENCAO DO OCEANO! +1 VIDA");
    } else {
        return;
    }
    activatedSecrets.add(code);
    secretInput = "";
}

function drawSecretMessage() {
    if (Date.now() >= secretMessageUntil) return;
    ctx.save();
    const boxWidth = Math.max(230, Math.min(canvas.width - 24, 620));
    const x = (canvas.width - boxWidth) / 2;
    const y = canvas.height * 0.32;
    ctx.fillStyle = "rgba(1, 28, 49, 0.91)";
    ctx.fillRect(x, y, boxWidth, 64);
    ctx.strokeStyle = "#ffd65c";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, boxWidth, 64);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe194";
    ctx.font = "bold 17px Arial";
    ctx.fillText(secretMessage, canvas.width / 2, y + 38);
    ctx.restore();
}

function firePlayerProjectiles() {
    if (player.bullets.length >= 12) return;
    const active = Date.now() < tridentUntil;
    const positions = active ? [-19, 0, 19] : [0];
    for (const offset of positions) {
        player.bullets.push({
            x: player.x + player.width / 2 - 4 + offset,
            y: player.y, width: 8, height: 21,
            speed: 9, vx: active ? offset / 22 : 0,
            legendary: active
        });
    }
    sounds.shootPlayer.currentTime = 0;
    sounds.shootPlayer.play().catch(() => {});
}

function defeatKraken() {
    kraken = null;
    enemyBullets.length = 0;
    treasure = {
        x: canvas.width / 2 - 27,
        y: Math.max(150, Math.min(canvas.height - 180, canvas.height * .58)),
        width: 54, height: 47, shimmer: 0
    };
    showSecretMessage("KRAKEN DERROTADO! PEGUE O TESOURO!", 6000);
}

function updateKraken() {
    if (!kraken) return;
    kraken.x += kraken.direction;
    if (kraken.x <= 10 || kraken.x + kraken.width >= canvas.width - 10) {
        kraken.direction *= -1;
        kraken.x = Math.max(10, Math.min(kraken.x, canvas.width - kraken.width - 10));
    }
    kraken.shotCooldown--;
    if (kraken.shotCooldown <= 0) {
        kraken.shotCooldown = Math.max(22, 65 - level * 3);
        for (const vx of [-2, 0, 2]) {
            enemyBullets.push({x: kraken.x + kraken.width / 2, y: kraken.y + kraken.height,
                width: 9, height: 16, speed: 4.5, vx: vx});
        }
    }
    if (checkCollision(kraken, player)) damagePlayer();
}

function updateTreasure() {
    if (!treasure) return;
    treasure.shimmer += .07;
    // O tesouro desce lentamente, para permitir a coleta sem saltar.
    treasure.y = Math.min(player.y + 8, treasure.y + .55);
    if (checkCollision(treasure, player)) {
        treasure = null;
        treasureWon = true;
        score += 300;
        playerLives = Math.min(maxPlayerLives, playerLives + 1);
        showSecretMessage("TESOURO DE ATLANTIDA! +300 E +1 VIDA", 6000);
        // Somente depois de pegar o tesouro o jogo volta às ondas normais.
        secretBossPhase = false;
        nextLevel();
    }
}

function drawKraken() {
    if (!kraken) return;
    const k = kraken;
    const cx = k.x + k.width / 2;
    const cy = k.y + 47;
    ctx.save();
    // Tentaculos animados em Canvas: nao precisa de nova imagem externa.
    for (let i = 0; i < 8; i++) {
        const startX = cx + (i - 3.5) * 17;
        const waviness = Math.sin(frameTick * .055 + i) * 20;
        ctx.beginPath();
        ctx.moveTo(startX, cy + 25);
        ctx.bezierCurveTo(startX + waviness, cy + 90,
            startX + (i - 3.5) * 13 - waviness, cy + 85,
            startX + (i - 3.5) * 17 + waviness, cy + 135);
        ctx.strokeStyle = i % 2 ? "#a046b5" : "#7634a8";
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.strokeStyle = "#cc8fe0";
        ctx.lineWidth = 3;
        ctx.stroke();
    }
    ctx.fillStyle = "#622b8e";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 69, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d891ef";
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const dx of [-24, 24]) {
        ctx.fillStyle = "#fff1a3";
        ctx.beginPath(); ctx.arc(cx + dx, cy - 7, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#200c30";
        ctx.beginPath(); ctx.arc(cx + dx, cy - 7, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(20,13,42,.9)";
    ctx.fillRect(cx - 83, k.y - 24, 166, 15);
    ctx.fillStyle = "#eb4d68";
    ctx.fillRect(cx - 80, k.y - 21, 160 * k.hp / k.maxHp, 9);
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    ctx.fillText("KRAKEN", cx, k.y - 30);
    ctx.restore();
}

function drawTreasure() {
    if (!treasure) return;
    const t = treasure;
    ctx.save();
    ctx.shadowColor = "#ffda50";
    ctx.shadowBlur = 16 + Math.sin(t.shimmer) * 10;
    ctx.fillStyle = "#71451d";
    ctx.fillRect(t.x, t.y + 14, t.width, t.height - 14);
    ctx.fillStyle = "#e7a42c";
    ctx.fillRect(t.x + 2, t.y + 3, t.width - 4, 20);
    ctx.strokeStyle = "#ffec89";
    ctx.lineWidth = 4;
    ctx.strokeRect(t.x + 2, t.y + 3, t.width - 4, t.height - 5);
    ctx.fillStyle = "#fff2ad";
    ctx.fillRect(t.x + t.width / 2 - 5, t.y + 20, 10, 13);
    ctx.restore();
}
// --- Função de Colisão (AABB) ---
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// --- Eventos do Teclado ---
document.addEventListener("keydown", (e) => {
    // Captura somente letras para os segredos; P continua sendo pausa.
    if (isGameStarted && !isGameOver && !isPaused && !e.repeat && /^[a-z]$/i.test(e.key)) {
        secretInput = (secretInput + e.key.toUpperCase()).slice(-12);
        for (const code of ["ATLANTIS", "OCEANO"]) {
            if (secretInput.endsWith(code)) { activateSecret(code); break; }
        }
    }
    if (!isGameStarted) {
        if (e.key === "Enter" || e.key === " ") {
            isGameStarted = true;
            sounds.gameStart.play().catch(() => {});
        }
        return;
    }

    if (e.key === "ArrowLeft") {
        keys.left = true;
        player.targetRotation = -0.3;
    }

    if (e.key === "ArrowRight") {
        keys.right = true;
        player.targetRotation = 0.3;
    }

    if (e.key === "ArrowUp" && !isGameOver && !isPaused && !e.repeat) {
        firePlayerProjectiles();
    }

    if (e.key.toLowerCase() === "p" && !e.repeat) {
        isPaused = !isPaused;
    }

    if (isGameOver && (e.key === " " || e.key === "Enter")) {
        restartGame();
    }
});

document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft") {
        keys.left = false;
        if (!keys.right) player.targetRotation = 0;
    }
    if (e.key === "ArrowRight") {
        keys.right = false;
        if (!keys.left) player.targetRotation = 0;
    }
});

// --- Configuração dos Inimigos ---
const enemies = [];
const enemyRows = 4;
const enemyCols = 6;
const enemyWidth = 50;
const enemyHeight = 50;
const enemyPadding = 15;
const enemyOffsetTop = 60;
const enemyOffsetLeft = 50;

let enemyDirection = enemySpeed;
let currentEnemyFrame = 0;
let frameCounter = 0;
const framesPerSprite = 20;
const enemyBullets = [];

function initEnemies() {
    enemies.length = 0;
    for (let row = 0; row < enemyRows; row++) {
        for (let col = 0; col < enemyCols; col++) {
            enemies.push({
                x: enemyOffsetLeft + col * (enemyWidth + enemyPadding),
                y: enemyOffsetTop + row * (enemyHeight + enemyPadding),
                width: enemyWidth,
                height: enemyHeight,
                isAlive: true
            });
        }
    }
}
initEnemies();

// --- FUNÇÕES DE ATUALIZAÇÃO LÓGICA ---

function updatePlayer() {
    if (keys.left && player.x > 0) player.x -= player.speed;
    if (keys.right && player.x + player.width < canvas.width) player.x += player.speed;

    player.rotation += (player.targetRotation - player.rotation) * 0.1;

    // Atualiza balas do jogador e checa colisões
    for (let i = player.bullets.length - 1; i >= 0; i--) {
        const bullet = player.bullets[i];
        bullet.y -= bullet.speed;
        bullet.x += bullet.vx || 0;

        let bulletRemoved = false;

        // Colisão da sua bala com as pedras (barreiras)
        for (let b = 0; b < barriers.length; b++) {
            if (checkCollision(bullet, barriers[b])) {
                player.bullets.splice(i, 1);
                bulletRemoved = true;
                break;
            }
        }
        if (bulletRemoved) continue;

        // Colisão da sua bala com as arraias
        for (let j = 0; j < enemies.length; j++) {
            const enemy = enemies[j];
            if (enemy.isAlive && checkCollision(bullet, enemy)) {
                enemy.isAlive = false;
                score += 10;
                sounds.hit.currentTime = 0;
                sounds.hit.play().catch(() => {});
                player.bullets.splice(i, 1);
                bulletRemoved = true;
                break;
            }
        }

        // Bala contra o chefe secreto: cada acerto reduz a vida do Kraken.
        if (!bulletRemoved && kraken && checkCollision(bullet, kraken)) {
            kraken.hp--;
            player.bullets.splice(i, 1);
            bulletRemoved = true;
            if (kraken.hp <= 0) defeatKraken();
        }

        if (!bulletRemoved && bullet.y + bullet.height < 0) {
            player.bullets.splice(i, 1);
        }
    }
}

// Inclui projéteis disparados pelo Kraken durante a batalha exclusiva.
function updateHostileProjectiles() {
    // Atualiza balas das arraias e checa colisões
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const bullet = enemyBullets[i];
        bullet.y += bullet.speed;
        bullet.x += bullet.vx || 0;

        let bulletRemoved = false;

        // Colisão do tiro inimigo com as pedras
        for (let b = 0; b < barriers.length; b++) {
            if (checkCollision(bullet, barriers[b])) {
                enemyBullets.splice(i, 1);
                bulletRemoved = true;
                break;
            }
        }
        if (bulletRemoved) continue;

     // Colisão do tiro inimigo com o jogador

        if (checkCollision(bullet, player)) {

        damagePlayer();

         enemyBullets.splice(i, 1);

        continue;
}
    }

}

function updateEnemies() {
    if (secretBossPhase) {
        updateHostileProjectiles();
        return;
    }
    let moveDown = false;
    let anyEnemyAlive = false;

    enemies.forEach(enemy => {
        if (enemy.isAlive) {
            anyEnemyAlive = true;
            enemy.x += enemyDirection;
            if (enemy.x + enemy.width >= canvas.width || enemy.x <= 0) {
                moveDown = true;
            }
        if (checkCollision(enemy, player)) {
            damagePlayer();
}
        }
    });

    if (!anyEnemyAlive && isGameStarted && !isGameOver && !kraken && !treasure) {
        nextLevel();
        return;
    }

    if (moveDown) {
    enemyDirection = -enemyDirection;

    enemies.forEach(enemy => {

        if (enemy.isAlive) {
            enemy.y += 15;
        }

        if (enemy.y + enemy.height >= player.y) {
            gameOver();
}
        });
    }

    // Ataque das Arraias (Atirar)
   if (
    Math.random() < (0.015 + level * 0.005) &&
    enemies.length > 0 &&
    !isGameOver &&
    !isPaused
) {
        const aliveEnemies = enemies.filter(e => e.isAlive);
        if (aliveEnemies.length > 0) {
            const randomEnemy = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
            enemyBullets.push({
                x: randomEnemy.x + randomEnemy.width / 2 - 2.5,
                y: randomEnemy.y + randomEnemy.height,
                width: 5,
                height: 15,
                speed: enemyBulletSpeed
            });
            sounds.shootEnemy.currentTime = 0;
            sounds.shootEnemy.play().catch(() => {});
        }
    }

    updateHostileProjectiles();

    // Animação de sprite
    frameCounter++;
    if (frameCounter >= framesPerSprite) {
        frameCounter = 0;
        currentEnemyFrame = (currentEnemyFrame + 1) % enemySprites.length;
    }
}

// --- FUNÇÕES DE RENDERIZAÇÃO GRÁFICA ---

function drawPlayer() {
    ctx.save();
    ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
    ctx.rotate(player.rotation);
    ctx.drawImage(playerImage, -player.width / 2, -player.height / 2, player.width, player.height);
    ctx.restore();

    player.bullets.forEach(bullet => {
        if (bullet.legendary) {
            ctx.save();
            ctx.shadowBlur = 15;
            ctx.shadowColor = "#ffde61";
            ctx.fillStyle = "#ffe06a";
            ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
            ctx.restore();
        } else {
            ctx.drawImage(playerBulletImage, bullet.x, bullet.y, bullet.width, bullet.height);
        }
    });
}

function drawEnemies() {
    if (!secretBossPhase) enemies.forEach(enemy => {
        if (enemy.isAlive) {
            ctx.drawImage(enemySprites[currentEnemyFrame], enemy.x, enemy.y, enemy.width, enemy.height);
        }
    });

    enemyBullets.forEach(bullet => {
        ctx.drawImage(enemyBulletImage, bullet.x, bullet.y, bullet.width, bullet.height);
    });
}

function drawBarriers() {
    barriers.forEach(barrier => {
        const img = barrier.type === 'meio' ? barrierImageMeio : barrierImageCanto;
        ctx.drawImage(img, barrier.x, barrier.y, barrier.width, 50);
    });
}
// --- BARRA DE VIDA DO JOGADOR ---

function drawHealthBar() {

    const barWidth = 180;
    const barHeight = 18;

    const x = 20;
    const y = 65;

    // Fundo da barra
    ctx.fillStyle = "gray";
    ctx.fillRect(x, y, barWidth, barHeight);

    // Calcula a vida restante
    const healthWidth =
        (playerLives / maxPlayerLives) * barWidth;

    // Define a cor
    if (playerLives === 3) {
        ctx.fillStyle = "green";
    } else if (playerLives === 2) {
        ctx.fillStyle = "yellow";
    } else {
        ctx.fillStyle = "red";
    }

    // Desenha a vida
    ctx.fillRect(x, y, healthWidth, barHeight);

    // Contorno
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barWidth, barHeight);

    // Texto
    ctx.fillStyle = "white";
    ctx.font = "12px 'Press Start 2P'";
    ctx.textAlign = "left";

    ctx.fillText(
        "VIDAS: " + playerLives,
        x,
        y + 40
    );
}

function drawUI() {
    ctx.font = "20px 'Press Start 2P'";
    ctx.fillStyle = "black"; 
    
    // Contorno branco para legibilidade
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;

    ctx.strokeText("Pontuação: " + score, 20, 40);
    ctx.fillText("Pontuação: " + score, 20, 40);

    ctx.strokeText("Nível: " + level, canvas.width - 250, 40);
    ctx.fillText("Nível: " + level, canvas.width - 250, 40);
    if (Date.now() < tridentUntil) {
        ctx.font = "bold 16px Arial";
        ctx.fillStyle = "#ffe181";
        ctx.fillText("TRIDENTE: " + Math.ceil((tridentUntil - Date.now()) / 1000) + "s", 20, 142);
    }
    if (treasureWon) {
        ctx.font = "bold 14px Arial";
        ctx.fillStyle = "#ffe181";
        ctx.fillText("TESOURO DE ATLANTIDA CONQUISTADO", 20, 164);
    }

// Desenha a barra de vida
drawHealthBar();
drawSecretMessage();

if (!isGameStarted) {
ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "white";
ctx.textAlign = "center";
ctx.font = "26px 'Press Start 2P'";
ctx.fillText("AQUAMAN WAR 2.0", canvas.width / 2, canvas.height / 2 - 20);
ctx.font = "14px 'Press Start 2P'";
ctx.fillText("Pressione ESPAÇO ou ENTER para Iniciar", canvas.width / 2, canvas.height / 2 + 30);
ctx.textAlign = "left";
}
if (isGameOver) {
ctx.fillStyle = "rgba(139, 0, 0, 0.7)";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "white";
ctx.textAlign = "center";
ctx.font = "30px 'Press Start 2P'";
ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 10);
ctx.font = "14px 'Press Start 2P'";
ctx.fillText("Pressione ESPAÇO ou ENTER para Reiniciar", canvas.width / 2, canvas.height / 2 + 40);
ctx.textAlign = "left";
}
}
// --- SISTEMA DE CONTROLE DE ESTADO ---
function nextLevel() {
level++;
// Arraias se movem mais rápido
    enemySpeed += 0.5;

    // Tiros ficam mais rápidos
    enemyBulletSpeed += 1;

    enemyDirection = enemyDirection > 0
        ? enemySpeed
        : -enemySpeed;

    player.bullets = [];
    enemyBullets.length = 0;

    initEnemies();
}

// --- SISTEMA DE DANO DO JOGADOR ---

let playerInvulnerableUntil = 0;

function damagePlayer() {

    // Evita perder várias vidas em sequência
    if (Date.now() < playerInvulnerableUntil) {
        return;
    }

    playerLives--;

    // Um segundo de proteção após o impacto
    playerInvulnerableUntil = Date.now() + 1000;

    if (playerLives <= 0) {
        playerLives = 0;
        gameOver();
    }
}
function gameOver() {
    if (isGameOver) return;

    isGameOver = true;
    sounds.gameOver.play().catch(() => {});
}

// Reiniciar variáveis
function restartGame() {
    score = 0;
    level = 1;
    enemySpeed = 1.578;
    enemyBulletSpeed = 4;
    enemyDirection = enemySpeed;
    playerLives = maxPlayerLives;
    playerInvulnerableUntil = 0;
    secretInput = "";
    activatedSecrets.clear();
    secretMessage = "";
    secretMessageUntil = 0;
    tridentUntil = 0;
    kraken = null;
    secretBossPhase = false;
    treasure = null;
    treasureWon = false;
    frameTick = 0;

    isGameOver = false;
    isPaused = false;
    isGameStarted = true;

    player.x = canvas.width / 2 - 35;
    player.rotation = 0;
    player.targetRotation = 0;
    player.bullets = [];

    keys.left = false;
    keys.right = false;

    enemyBullets.length = 0;

    initEnemies();
}

// --- LOOP PRINCIPAL DO JOGO (GAME LOOP) ---
function gameLoop() {
ctx.clearRect(0, 0, canvas.width, canvas.height);
if (isGameStarted && !isPaused && !isGameOver) {
updatePlayer();
updateEnemies();
updateKraken();
updateTreasure();
frameTick++;
}
drawBarriers();
drawPlayer();
drawEnemies();
drawKraken();
drawTreasure();
drawUI();
requestAnimationFrame(gameLoop);
}
// Inicializa o motor gráfico
gameLoop();