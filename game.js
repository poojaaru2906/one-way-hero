"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const statusElement = document.getElementById("status");
const startScreen = document.getElementById("startScreen");
const playButton = document.getElementById("playButton");
const scoreValue = document.getElementById("scoreValue");
const timerDisplay = document.getElementById("timerDisplay");
const timerValue = document.getElementById("timerValue");
const level2EnergyDisplay = document.getElementById("level2Energy");
const energyValue = document.getElementById("energyValue");
const objective = document.getElementById("objective");
const pauseOverlay = document.getElementById("pauseOverlay");
const resumeButton = document.getElementById("resumeButton");
const restartButton = document.getElementById("restartButton");
const soundToggle = document.getElementById("soundToggle");
const hudRestartButton = document.getElementById("hudRestartButton");
const touchLeft = document.getElementById("touchLeft");
const touchRight = document.getElementById("touchRight");
const touchJump = document.getElementById("touchJump");

const world = {
  width: 3200,
  height: canvas.height,
};

const keys = {
  left: false,
  right: false,
  jump: false,
};

const player = {
  startX: 80,
  startY: 378,
  x: 80,
  y: 378,
  width: 42,
  height: 58,
  velocityX: 0,
  velocityY: 0,
  speed: 4.8,
  jumpForce: -13,
  grounded: false,
  facing: 1,
  walkCycle: 0,
  animationState: "standing",
};

let platforms = [
  // Level 1: short, forgiving ground gaps and progressively higher steps.
  { x: 0, y: 466, width: 520, height: 74 },
  { x: 610, y: 466, width: 430, height: 74 },
  { x: 1120, y: 466, width: 510, height: 74 },
  { x: 1710, y: 466, width: 480, height: 74 },
  { x: 2280, y: 466, width: 920, height: 74 },

  // Early one-way platforms teach upward passage and top-down landing.
  { x: 260, y: 380, width: 170, height: 18 },
  { x: 540, y: 330, width: 185, height: 18 },
  { x: 820, y: 385, width: 150, height: 18 },
  { x: 1000, y: 335, width: 155, height: 18 },

  // Later platforms remain easy while introducing varied heights.
  { x: 1260, y: 375, width: 180, height: 18 },
  { x: 1520, y: 325, width: 150, height: 18 },
  { x: 1810, y: 375, width: 170, height: 18 },
  { x: 2050, y: 315, width: 155, height: 18 },
  { x: 2420, y: 375, width: 190, height: 18 },
  { x: 2700, y: 315, width: 165, height: 18 },
];

let hazards = [
  // The gaps themselves are the simple hazards in Level 1.
  { x: 520, y: 456, width: 90, height: 84 },
  { x: 1040, y: 456, width: 80, height: 84 },
  { x: 1630, y: 456, width: 80, height: 84 },
  { x: 2190, y: 456, width: 90, height: 84 },
];

let dangerousObjects = [
  { x: 470, y: 426, width: 24, height: 40, type: "spikes" },
  { x: 930, y: 438, width: 46, height: 28, type: "fire" },
  { x: 1570, y: 420, width: 30, height: 46, type: "spikes" },
  { x: 2140, y: 438, width: 46, height: 28, type: "fire" },
  { x: 2640, y: 420, width: 30, height: 46, type: "spikes" },
];

let beacon = { x: 3060, y: 360, width: 28, height: 106 };
let environmentSwitches = [
  { x: 910, y: 436, width: 28, height: 30, active: false, targetPlatform: 7 },
  { x: 2260, y: 436, width: 28, height: 30, active: false, targetPlatform: 10 },
];

let guideSigns = [
  { x: 120, y: 430, text: "MOVE RIGHT", subtext: "Arrow keys or A / D" },
  { x: 300, y: 305, text: "JUMP OVER GAPS", subtext: "Press Space" },
  { x: 540, y: 255, text: "JUMP THROUGH BELOW", subtext: "Then land on top" },
  { x: 1000, y: 260, text: "LAND FROM ABOVE", subtext: "One-way platforms" },
  { x: 910, y: 365, text: "ACTIVATE SWITCH", subtext: "Stand on it to reveal a platform" },
  { x: 2860, y: 430, text: "FOLLOW THE BEACON", subtext: "Level 1 complete" },
];
let cameraX = 0;
let state = "ready";
let animationFrame = 0;
let score = 0;
let highestProgressScore = 0;
let remainingTime = 60;
let timerStartedAt = 0;
let level2Energy = 3;
let currentLevel = 1;
let pausedAt = 0;
let pausedDuration = 0;
let soundEnabled = true;
let audioContext;

function playSound(type) {
  if (!soundEnabled) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext ||= new AudioContextClass();
  if (audioContext.state === "suspended") audioContext.resume();

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  const settings = {
    jump: [420, 720, 0.12, "sine"],
    landing: [180, 90, 0.09, "triangle"],
    switch: [520, 1040, 0.18, "square"],
    win: [440, 880, 0.45, "triangle"],
    lose: [220, 55, 0.45, "sawtooth"],
  };
  const [startFrequency, endFrequency, duration, waveType] = settings[type];

  oscillator.type = waveType;
  oscillator.frequency.setValueAtTime(startFrequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

const progressScoreStep = 10;
const beaconBonus = 500;
const levelTimeLimit = 60;

function updateScore(points) {
  score += points;
  scoreValue.textContent = score.toString();
}

function loadLevel2() {
  currentLevel = 2;
  world.width = 3500;
  player.startX = 70;
  player.startY = 378;
  player.speed = 4.8;
  player.jumpForce = -13;

  platforms = [
    { x: 0, y: 466, width: 430, height: 74 },
    { x: 520, y: 466, width: 360, height: 74 },
    { x: 980, y: 466, width: 410, height: 74 },
    { x: 1490, y: 466, width: 380, height: 74 },
    { x: 1970, y: 466, width: 430, height: 74 },
    { x: 2500, y: 466, width: 1000, height: 74 },
    { x: 230, y: 365, width: 135, height: 18 },
    { x: 455, y: 300, width: 115, height: 18 },
    { x: 760, y: 340, width: 120, height: 18 },
    { x: 980, y: 270, width: 110, height: 18 },
    { x: 1190, y: 325, width: 135, height: 18 },
    { x: 1460, y: 250, width: 105, height: 18 },
    { x: 1740, y: 340, width: 125, height: 18 },
    { x: 1990, y: 275, width: 115, height: 18 },
    { x: 2270, y: 340, width: 130, height: 18 },
    { x: 2640, y: 290, width: 115, height: 18 },
    { x: 2910, y: 225, width: 125, height: 18 },
  ];

  hazards = [
    { x: 430, y: 456, width: 90, height: 84 },
    { x: 880, y: 456, width: 100, height: 84 },
    { x: 1390, y: 456, width: 100, height: 84 },
    { x: 1870, y: 456, width: 100, height: 84 },
    { x: 2400, y: 456, width: 100, height: 84 },
  ];

  dangerousObjects = [
    { x: 340, y: 426, width: 28, height: 40, type: "spikes" },
    { x: 810, y: 438, width: 52, height: 28, type: "fire" },
    { x: 1210, y: 426, width: 28, height: 40, type: "spikes" },
    { x: 1550, y: 438, width: 52, height: 28, type: "fire" },
    { x: 2080, y: 426, width: 28, height: 40, type: "spikes" },
    { x: 2360, y: 438, width: 52, height: 28, type: "fire" },
    { x: 2710, y: 426, width: 28, height: 40, type: "spikes" },
    { x: 3010, y: 438, width: 52, height: 28, type: "fire" },
  ];

  beacon = { x: 3360, y: 360, width: 28, height: 106 };
  environmentSwitches = [
    { x: 720, y: 436, width: 28, height: 30, active: false, targetPlatform: 8 },
    { x: 1880, y: 436, width: 28, height: 30, active: false, targetPlatform: 13 },
    { x: 2800, y: 436, width: 28, height: 30, active: false, targetPlatform: 15 },
  ];
  guideSigns = [
    { x: 150, y: 430, text: "LEVEL 2", subtext: "Tighter jumps - limited energy" },
    { x: 720, y: 365, text: "SWITCH ONE", subtext: "Uses 1 energy" },
    { x: 1880, y: 365, text: "SWITCH TWO", subtext: "Reveals the next route" },
    { x: 2800, y: 365, text: "FINAL SWITCH", subtext: "One route remains" },
  ];

  objective.innerHTML =
    "<span>LEVEL 2 OBJECTIVE</span>Reach the beacon using 3 switch activations";
  level2EnergyDisplay.classList.remove("hidden");
  level2Energy = 3;
  energyValue.textContent = "3";
  level2EnergyDisplay.classList.remove("empty");
  remainingTime = 45;
  timerStartedAt = performance.now();
  timerValue.textContent = "45";
  timerDisplay.classList.remove("warning");
}

function resetGame() {
  player.x = player.startX;
  player.y = player.startY;
  player.velocityX = 0;
  player.velocityY = 0;
  player.grounded = false;
  player.facing = 1;
  player.walkCycle = 0;
  player.animationState = "standing";
  cameraX = 0;
  score = 0;
  highestProgressScore = 0;
  scoreValue.textContent = "0";
  const activeTimeLimit = currentLevel === 2 ? 45 : levelTimeLimit;
  remainingTime = activeTimeLimit;
  timerStartedAt = performance.now();
  pausedDuration = 0;
  timerValue.textContent = activeTimeLimit.toString();
  timerDisplay.classList.remove("warning");
  level2Energy = 3;
  energyValue.textContent = level2Energy.toString();
  level2EnergyDisplay.classList.remove("empty");
  if (currentLevel === 1) level2EnergyDisplay.classList.add("hidden");
  environmentSwitches.forEach((environmentSwitch) => {
    environmentSwitch.active = false;
  });
  if (currentLevel === 1) {
    dangerousObjects = [
      { x: 470, y: 426, width: 24, height: 40, type: "spikes" },
      { x: 930, y: 438, width: 46, height: 28, type: "fire" },
      { x: 1570, y: 420, width: 30, height: 46, type: "spikes" },
      { x: 2140, y: 438, width: 46, height: 28, type: "fire" },
      { x: 2640, y: 420, width: 30, height: 46, type: "spikes" },
    ];
  }
  state = "playing";
  startScreen.classList.add("hidden");
  statusElement.classList.add("hidden");
  statusElement.classList.remove("completed");
  statusElement.classList.remove("game-over");
  pauseOverlay.classList.add("hidden");
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function update() {
  if (state !== "playing") return;

  const activeTimeLimit = currentLevel === 2 ? 45 : levelTimeLimit;
  const elapsedSeconds = (performance.now() - timerStartedAt - pausedDuration) / 1000;
  remainingTime = Math.max(0, Math.ceil(activeTimeLimit - elapsedSeconds));
  timerValue.textContent = remainingTime.toString();
  timerDisplay.classList.toggle("warning", remainingTime <= 10);

  if (remainingTime === 0) {
    endGame("GAME OVER - TIME EXPIRED");
    return;
  }

  player.velocityX =
    (keys.right ? player.speed : 0) - (keys.left ? player.speed : 0);
  if (player.velocityX < 0) player.facing = -1;
  if (player.velocityX > 0) player.facing = 1;

  if (keys.jump && player.grounded) {
    player.velocityY = player.jumpForce;
    player.grounded = false;
    playSound("jump");
  }

  player.velocityY = Math.min(player.velocityY + 0.65, 18);
  player.x += player.velocityX;
  player.x = Math.max(0, Math.min(player.x, world.width - player.width));

  if (Math.abs(player.velocityX) > 0 && player.grounded) {
    player.walkCycle += Math.abs(player.velocityX) * 0.16;
  } else {
    player.walkCycle = 0;
  }

  if (!player.grounded) {
    player.animationState = player.velocityY < 0 ? "jumping" : "falling";
  } else if (Math.abs(player.velocityX) > 0) {
    player.animationState = "walking";
  } else {
    player.animationState = "standing";
  }

  const previousY = player.y;
  const wasGrounded = player.grounded;
  player.y += player.velocityY;
  player.grounded = false;

  for (const environmentSwitch of environmentSwitches) {
    if (
      !environmentSwitch.active &&
      player.x + player.width > environmentSwitch.x &&
      player.x < environmentSwitch.x + environmentSwitch.width &&
      player.y + player.height >= environmentSwitch.y &&
      player.y < environmentSwitch.y + environmentSwitch.height
    ) {
      if (currentLevel === 2 && level2Energy === 0) {
        endGame("GAME OVER - NO ENERGY REMAINING");
        return;
      }

      environmentSwitch.active = true;
      playSound("switch");
      if (currentLevel === 2) {
        level2EnergyDisplay.classList.remove("hidden");
        level2Energy = Math.max(0, level2Energy - 1);
        energyValue.textContent = level2Energy.toString();
        level2EnergyDisplay.classList.toggle("empty", level2Energy === 0);
      }
      updateScore(100);
    }
  }

  for (const platform of platforms) {
    const platformIndex = platforms.indexOf(platform);
    const controllingSwitch = environmentSwitches.find(
      (environmentSwitch) =>
        environmentSwitch.targetPlatform === platformIndex,
    );
    if (controllingSwitch && !controllingSwitch.active) continue;

    const previousBottom = previousY + player.height;
    const currentBottom = player.y + player.height;
    const horizontalOverlap =
      player.x + player.width > platform.x &&
      player.x < platform.x + platform.width;
    const crossedPlatformTop =
      previousBottom <= platform.y &&
      currentBottom >= platform.y;

    // A platform is solid only when the hero crosses its top while falling.
    // Rising heroes pass through from below, and sides/bottoms are never solid.
    if (horizontalOverlap && crossedPlatformTop && player.velocityY >= 0) {
      player.y = platform.y - player.height;
      player.velocityY = 0;
      if (!wasGrounded) playSound("landing");
      player.grounded = true;
    }
  }

  // Recheck support after collision resolution so walking off an edge makes
  // the hero fall instead of remaining grounded on the previous platform.
  if (player.grounded) {
    const isSupported = platforms.some(
      (platform) =>
        player.x + player.width > platform.x &&
        player.x < platform.x + platform.width &&
        Math.abs(player.y + player.height - platform.y) < 1,
    );

    if (!isSupported) player.grounded = false;
  }

  if (player.y > world.height + 100) {
    endGame("Fall ended your journey — press R to retry");
  }

  if (hazards.some((hazard) => intersects(player, hazard))) {
    endGame("You hit the void — press R to retry");
  }

  if (dangerousObjects.some((dangerousObject) => intersects(player, dangerousObject))) {
    endGame("You touched a dangerous object — press R to retry");
  }

  if (intersects(player, beacon)) completeLevel();

  cameraX = Math.max(0, Math.min(player.x - canvas.width * 0.35, world.width - canvas.width));

  const progressScore = Math.floor(
    (player.x / (beacon.x - player.width)) * 100,
  );
  if (progressScore > highestProgressScore) {
    const earnedPoints = (progressScore - highestProgressScore) * progressScoreStep;
    highestProgressScore = progressScore;
    updateScore(earnedPoints);
  }
}

function endGame(message) {
  state = "ended";
  playSound("lose");
  statusElement.textContent = message;
  statusElement.classList.remove("hidden");
  statusElement.classList.remove("completed");
  statusElement.classList.add("game-over");
}

function completeLevel() {
  updateScore(beaconBonus);
  playSound("win");
  statusElement.classList.remove("hidden");
  statusElement.classList.remove("game-over");
  statusElement.classList.add("completed");

  if (currentLevel === 1) {
    state = "level1Complete";
    statusElement.textContent = "LEVEL 1 COMPLETED! Press Enter for Level 2";
  } else {
    state = "ended";
    statusElement.textContent = "CONGRATULATIONS! YOU COMPLETED THE GAME!";
  }
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#12264a");
  gradient.addColorStop(1, "#07111f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(94, 234, 212, 0.12)";
  ctx.beginPath();
  ctx.arc(760, 115, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(94, 234, 212, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(760, 115, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(94, 234, 212, 0.08)";
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 137 - cameraX * 0.12) % (canvas.width + 120);
    const y = 80 + (i % 4) * 65;
    ctx.fillRect(x, y, 70, 3);
  }

  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(220, 270);
  ctx.lineTo(430, 470);
  ctx.lineTo(690, 230);
  ctx.lineTo(960, 470);
  ctx.closePath();
  ctx.fill();
}

function drawPlatforms() {
  for (const platform of platforms) {
    const x = platform.x - cameraX;
    const platformIndex = platforms.indexOf(platform);
    const controllingSwitch = environmentSwitches.find(
      (environmentSwitch) =>
        environmentSwitch.targetPlatform === platformIndex,
    );
    const inactive =
      controllingSwitch && !controllingSwitch.active;

    ctx.fillStyle = inactive ? "#1e293b" : "#334155";
    ctx.globalAlpha = inactive ? 0.38 : 1;
    ctx.fillRect(x, platform.y, platform.width, platform.height);
    ctx.fillStyle = inactive ? "#64748b" : "#5eead4";
    ctx.fillRect(x, platform.y, platform.width, 5);
    ctx.globalAlpha = 1;
  }

  for (const hazard of hazards) {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(hazard.x - cameraX, hazard.y, hazard.width, hazard.height);
  }
}

function drawDangerousObjects() {
  for (const dangerousObject of dangerousObjects) {
    const x = dangerousObject.x - cameraX;

    if (dangerousObject.type === "spikes") {
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.moveTo(x, dangerousObject.y + dangerousObject.height);
      ctx.lineTo(x + dangerousObject.width / 2, dangerousObject.y);
      ctx.lineTo(x + dangerousObject.width, dangerousObject.y + dangerousObject.height);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#fecdd3";
      ctx.stroke();
      continue;
    }

    const glow = ctx.createRadialGradient(
      x + dangerousObject.width / 2,
      dangerousObject.y + dangerousObject.height / 2,
      2,
      x + dangerousObject.width / 2,
      dangerousObject.y + dangerousObject.height / 2,
      dangerousObject.width,
    );
    glow.addColorStop(0, "#fef08a");
    glow.addColorStop(0.45, "#fb923c");
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(
      x - 10,
      dangerousObject.y - 10,
      dangerousObject.width + 20,
      dangerousObject.height + 20,
    );
  }
}

function drawEnvironmentSwitches() {
  for (const environmentSwitch of environmentSwitches) {
    const x = environmentSwitch.x - cameraX;
    ctx.fillStyle = "#334155";
    ctx.fillRect(x, environmentSwitch.y + 19, environmentSwitch.width, 11);
    ctx.fillStyle = environmentSwitch.active ? "#5eead4" : "#fbbf24";
    ctx.fillRect(
      x + (environmentSwitch.active ? 11 : 3),
      environmentSwitch.y,
      14,
      22,
    );
  }
}

function drawGuideSigns() {
  ctx.font = "700 15px Segoe UI";
  ctx.textAlign = "center";

  for (const sign of guideSigns) {
    const x = sign.x - cameraX;
    const labelWidth = Math.max(150, ctx.measureText(sign.text).width + 28);

    ctx.fillStyle = "rgba(7, 17, 31, 0.78)";
    ctx.strokeStyle = "rgba(94, 234, 212, 0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - labelWidth / 2, sign.y - 28, labelWidth, 58, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#5eead4";
    ctx.fillText(sign.text, x, sign.y);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px Segoe UI";
    ctx.fillText(sign.subtext, x, sign.y + 19);
    ctx.font = "700 15px Segoe UI";
  }

  ctx.textAlign = "left";
}

function drawBeacon() {
  const x = beacon.x - cameraX;
  const glow = ctx.createRadialGradient(
    x + beacon.width / 2,
    beacon.y + 45,
    4,
    x + beacon.width / 2,
    beacon.y + 45,
    70,
  );
  glow.addColorStop(0, "rgba(94, 234, 212, 0.9)");
  glow.addColorStop(1, "rgba(94, 234, 212, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 55, beacon.y - 25, 140, 160);
  ctx.fillStyle = "#5eead4";
  ctx.fillRect(x + 10, beacon.y, 8, beacon.height);
}

function drawPlayer() {
  const x = player.x - cameraX;
  const y = player.y;
  const walkBob =
    player.animationState === "walking"
      ? Math.round(Math.sin(player.walkCycle) * 2)
      : 0;
  const armSwing =
    player.animationState === "walking"
      ? Math.round(Math.sin(player.walkCycle) * 4)
      : 0;
  const airborneTilt =
    player.animationState === "jumping"
      ? -2
      : player.animationState === "falling"
        ? 2
        : 0;

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(x + 12, y + 2 + walkBob, 18, 12);

  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(x + 7, y + 14 + walkBob, 28, 24);

  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(x + 11, y + 18 + walkBob, 20, 8);
  ctx.fillStyle = "#07111f";
  ctx.fillRect(
    x + (player.facing === 1 ? 24 : 14),
    y + 20 + walkBob,
    4,
    4,
  );

  ctx.fillStyle = "#2563eb";
  ctx.fillRect(x + 4, y + 38 + walkBob, 34, 8);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x + 8 + armSwing, y + 46 + walkBob, 10, 12);
  ctx.fillRect(x + 24 - armSwing, y + 46 - walkBob, 10, 12);

  ctx.fillStyle = "#5eead4";
  ctx.fillRect(x + 15, y + 27 + walkBob + airborneTilt, 12, 5);
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawDangerousObjects();
  drawEnvironmentSwitches();
  drawGuideSigns();
  drawBeacon();
  drawPlayer();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 18px Segoe UI";
  ctx.fillText(`Distance: ${Math.floor((player.x / (world.width - 120)) * 100)}%`, 24, 34);
}

function gameLoop() {
  update();
  draw();
  animationFrame = requestAnimationFrame(gameLoop);
}

function setKey(event, pressed) {
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "KeyA", "KeyD", "Space", "Enter", "KeyR", "KeyP"].includes(
      event.code,
    )
  ) {
    event.preventDefault();
  }

  if (event.code === "ArrowLeft" || event.code === "KeyA") keys.left = pressed;
  if (event.code === "ArrowRight" || event.code === "KeyD") keys.right = pressed;
  if (event.code === "ArrowUp" || event.code === "Space") keys.jump = pressed;

  if (event.repeat) return;

  if (pressed && event.code === "Enter" && state === "ready") resetGame();
  if (pressed && event.code === "Enter" && state === "level1Complete") {
    loadLevel2();
    resetGame();
  }
  if (pressed && event.code === "KeyR") resetGame();
  if (pressed && event.code === "KeyP") togglePause();
}

function togglePause() {
  if (state === "playing") {
    pausedAt = performance.now();
    state = "paused";
    keys.left = false;
    keys.right = false;
    keys.jump = false;
    pauseOverlay.classList.remove("hidden");
  } else if (state === "paused") {
    pausedDuration += performance.now() - pausedAt;
    state = "playing";
    pauseOverlay.classList.add("hidden");
  }
}

resumeButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", resetGame);
hudRestartButton.addEventListener("click", resetGame);
soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggle.textContent = soundEnabled ? "Sound ON" : "Sound OFF";
  soundToggle.setAttribute("aria-pressed", soundEnabled.toString());
});

function bindTouchControl(button, keyName) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys[keyName] = true;
  });
  const release = (event) => {
    event.preventDefault();
    keys[keyName] = false;
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindTouchControl(touchLeft, "left");
bindTouchControl(touchRight, "right");
bindTouchControl(touchJump, "jump");

window.addEventListener("keydown", (event) => {
  setKey(event, true);
});

window.addEventListener("keyup", (event) => {
  setKey(event, false);
});

window.addEventListener("blur", () => {
  keys.left = false;
  keys.right = false;
  keys.jump = false;
});

playButton.addEventListener("click", resetGame);

canvas.addEventListener("pointerdown", () => {
  if (state === "ready") resetGame();
  if (state === "playing") keys.jump = true;
});

canvas.addEventListener("pointerup", () => {
  keys.jump = false;
});

gameLoop();
