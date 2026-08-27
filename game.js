// =====================================================
// SKY STRIKE
// TRUE VERTICAL 3D ARCADE SHOOTER
// 30 LEVELS — BOSS LEVELS 10 / 20 / 30
// =====================================================

import * as THREE from
    "https://unpkg.com/three@0.180.0/build/three.module.js";


// =====================================================
// THREE.JS SETUP
// =====================================================

const scene = new THREE.Scene();

scene.background =
    new THREE.Color(0x120609);

scene.fog =
    new THREE.FogExp2(
        0x16080a,
        0.018
    );


const camera =
    new THREE.PerspectiveCamera(
        60,
        window.innerWidth /
        window.innerHeight,
        0.1,
        1000
    );


const renderer =
    new THREE.WebGLRenderer({
        antialias: true
    });


renderer.setPixelRatio(
    Math.min(
        window.devicePixelRatio,
        2
    )
);


renderer.setSize(
    window.innerWidth,
    window.innerHeight
);


renderer.domElement.style.display =
    "block";


const game =
    document.getElementById("game");


if (game) {
    game.appendChild(
        renderer.domElement
    );
}


// =====================================================
// LIGHTING
// =====================================================

scene.add(
    new THREE.AmbientLight(
        0xffd5c0,
        1.5
    )
);


const sun =
    new THREE.DirectionalLight(
        0xffffff,
        2
    );


sun.position.set(
    5,
    10,
    10
);


scene.add(sun);


// =====================================================
// GAME VARIABLES
// =====================================================

let gameRunning = false;
let paused = false;

let score = 0;
let coinScore = 0;
let health = 100;

let wave = 1;


// =====================================================
// 30 LEVELS
// =====================================================

const MAX_LEVEL = 30;


// Boss levels
const BOSS_LEVELS = [
    10,
    20,
    30
];


function isBossLevel(level) {

    return BOSS_LEVELS.includes(
        level
    );
}


// =====================================================
// LEVEL PROGRESSION
// =====================================================

let selectedLevel = 1;


let highestUnlockedLevel =
    parseInt(
        localStorage.getItem(
            "skyStrikeHighestLevel"
        )
    ) || 1;


highestUnlockedLevel =
    THREE.MathUtils.clamp(
        highestUnlockedLevel,
        1,
        MAX_LEVEL
    );


let bullets = [];
let enemies = [];
let coins = [];
let particles = [];

let keys = {};

let lastShot = 0;

let touchActive = false;


// =====================================================
// BOSS VARIABLES
// =====================================================

let boss = null;

let bossHealth = 0;


// Boss health reduced from 300 to 220.
// Damage remains controlled so the boss does not
// disappear too quickly.

const BOSS_MAX_HEALTH = 220;


let bossActive = false;
let bossDefeated = false;

let bossHealthContainer = null;
let bossHealthFill = null;
let bossHealthText = null;

let bossDirection = 1;
let bossPulse = 0;

// Boss starts above the screen and moves downward
// into its fighting position.
let bossEntering = false;
let bossFightY = 5.2;


// =====================================================
// AUDIO
// =====================================================

let audioContext = null;


function initAudio() {

    if (!audioContext) {

        audioContext =
            new (
                window.AudioContext ||
                window.webkitAudioContext
            )();
    }


    if (
        audioContext.state ===
        "suspended"
    ) {

        audioContext.resume();
    }
}


function playTone(
    frequency,
    duration,
    type = "sine",
    volume = 0.08,
    slideTo = null
) {

    if (!audioContext) {
        return;
    }


    const oscillator =
        audioContext.createOscillator();


    const gain =
        audioContext.createGain();


    oscillator.type =
        type;


    oscillator.frequency.setValueAtTime(
        frequency,
        audioContext.currentTime
    );


    if (slideTo !== null) {

        oscillator.frequency.linearRampToValueAtTime(
            slideTo,
            audioContext.currentTime +
            duration
        );
    }


    gain.gain.setValueAtTime(
        volume,
        audioContext.currentTime
    );


    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime +
        duration
    );


    oscillator.connect(
        gain
    );


    gain.connect(
        audioContext.destination
    );


    oscillator.start();


    oscillator.stop(
        audioContext.currentTime +
        duration
    );
}


function playShootSound() {

    initAudio();


    playTone(
        520,
        0.07,
        "square",
        0.045,
        760
    );


    setTimeout(() => {

        playTone(
            260,
            0.05,
            "square",
            0.025,
            180
        );

    }, 25);
}


function playExplosionSound() {

    initAudio();


    playTone(
        90,
        0.35,
        "sawtooth",
        0.12,
        35
    );


    setTimeout(() => {

        playTone(
            55,
            0.25,
            "square",
            0.06,
            25
        );

    }, 40);
}


function playBossWarningSound() {

    initAudio();


    playTone(
        220,
        0.25,
        "sawtooth",
        0.12,
        120
    );


    setTimeout(() => {

        playTone(
            220,
            0.25,
            "sawtooth",
            0.12,
            120
        );

    }, 320);


    setTimeout(() => {

        playTone(
            110,
            0.7,
            "square",
            0.15,
            55
        );

    }, 650);
}


function playVictorySound() {

    initAudio();


    playTone(
        523,
        0.2,
        "sine",
        0.1
    );


    setTimeout(() => {

        playTone(
            659,
            0.2,
            "sine",
            0.1
        );

    }, 180);


    setTimeout(() => {

        playTone(
            784,
            0.3,
            "sine",
            0.12
        );

    }, 360);


    setTimeout(() => {

        playTone(
            1046,
            0.6,
            "sine",
            0.14
        );

    }, 600);
}


function playLevelUnlockSound() {

    initAudio();


    playTone(
        659,
        0.15,
        "sine",
        0.08
    );


    setTimeout(() => {

        playTone(
            784,
            0.18,
            "sine",
            0.09
        );

    }, 130);


    setTimeout(() => {

        playTone(
            1046,
            0.3,
            "sine",
            0.1
        );

    }, 270);
}


// =====================================================
// DOM ELEMENTS
// =====================================================

const homeScreen =
    document.getElementById(
        "homeScreen"
    );


const hud =
    document.getElementById(
        "hud"
    );


const gameOver =
    document.getElementById(
        "gameOver"
    );


const pauseScreen =
    document.getElementById(
        "pauseScreen"
    );


const startButton =
    document.getElementById(
        "startButton"
    );


const restartButton =
    document.getElementById(
        "restartButton"
    );


const homeButton =
    document.getElementById(
        "homeButton"
    );


const howButton =
    document.getElementById(
        "howButton"
    );


const instructions =
    document.getElementById(
        "instructions"
    );


const mobileShoot =
    document.getElementById(
        "mobileShoot"
    );


// =====================================================
// PAUSE BUTTON
// CREATED AUTOMATICALLY
// =====================================================

let pauseButton =
    document.getElementById(
        "pauseButton"
    );


let resumeButton =
    document.getElementById(
        "resumeButton"
    );


function createPauseButton() {

    if (!pauseButton) {

        pauseButton =
            document.createElement(
                "button"
            );


        pauseButton.id =
            "skyStrikePauseButton";


        pauseButton.innerHTML =
            "⏸";


        document.body.appendChild(
            pauseButton
        );
    }


    pauseButton.style.position =
        "fixed";


    pauseButton.style.top =
        "18px";


    pauseButton.style.right =
        "18px";


    pauseButton.style.zIndex =
        "10000";


    pauseButton.style.width =
        "52px";


    pauseButton.style.height =
        "52px";


    pauseButton.style.border =
        "1px solid rgba(255,212,71,.5)";


    pauseButton.style.borderRadius =
        "14px";


    pauseButton.style.background =
        "rgba(10,10,20,.8)";


    pauseButton.style.backdropFilter =
        "blur(10px)";


    pauseButton.style.color =
        "#ffd447";


    pauseButton.style.fontSize =
        "22px";


    pauseButton.style.fontWeight =
        "900";


    pauseButton.style.cursor =
        "pointer";


    pauseButton.style.boxShadow =
        "0 0 18px rgba(255,212,71,.15)";


    pauseButton.style.display =
        "none";


    pauseButton.title =
        "Pause game";


    pauseButton.addEventListener(
        "click",
        togglePause
    );
}


createPauseButton();


// =====================================================
// PAUSE SCREEN BUTTON
// =====================================================

function createResumeButton() {

    if (
        pauseScreen &&
        !resumeButton
    ) {

        resumeButton =
            document.createElement(
                "button"
            );


        resumeButton.id =
            "skyStrikeResumeButton";


        resumeButton.textContent =
            "▶ RESUME";


        pauseScreen.appendChild(
            resumeButton
        );
    }


    if (resumeButton) {

        resumeButton.addEventListener(
            "click",
            () => {

                paused = false;

                initAudio();


                if (pauseScreen) {

                    pauseScreen.classList.add(
                        "hidden"
                    );


                    pauseScreen.style.display =
                        "none";
                }


                updatePauseButton();
            }
        );
    }
}


createResumeButton();


// =====================================================
// PAUSE BUTTON STYLE
// =====================================================

const pauseStyle =
    document.createElement(
        "style"
    );


pauseStyle.textContent = `

#skyStrikeResumeButton {
    margin-top: 20px;
    padding: 13px 28px;
    border: 1px solid #ffd447;
    border-radius: 12px;
    background: linear-gradient(
        135deg,
        rgba(255,212,71,.2),
        rgba(255,100,0,.12)
    );
    color: #ffd447;
    font-weight: 900;
    cursor: pointer;
    font-size: 14px;
    letter-spacing: 1px;
}

#skyStrikeResumeButton:hover {
    transform: translateY(-2px);
    box-shadow:
        0 0 20px rgba(255,212,71,.3);
}

@media (max-width: 600px) {

    #skyStrikePauseButton {
        top: 12px !important;
        right: 12px !important;
        width: 46px !important;
        height: 46px !important;
    }

}

`;


document.head.appendChild(
    pauseStyle
);


// =====================================================
// UPDATE PAUSE BUTTON
// =====================================================

function updatePauseButton() {

    if (!pauseButton) {
        return;
    }


    pauseButton.style.display =
        gameRunning
            ? "block"
            : "none";


    pauseButton.innerHTML =
        paused
            ? "▶"
            : "⏸";


    pauseButton.title =
        paused
            ? "Resume game"
            : "Pause game";
}


// =====================================================
// TOGGLE PAUSE
// =====================================================

function togglePause() {

    if (!gameRunning) {
        return;
    }


    paused =
        !paused;


    if (paused) {

        if (pauseScreen) {

            pauseScreen.classList.remove(
                "hidden"
            );


            pauseScreen.style.display =
                "flex";
        }

    } else {

        initAudio();


        if (pauseScreen) {

            pauseScreen.classList.add(
                "hidden"
            );


            pauseScreen.style.display =
                "none";
        }
    }


    updatePauseButton();
}


// =====================================================
// LEVEL SELECTOR
// =====================================================

const levelSelector =
    document.createElement(
        "div"
    );


levelSelector.id =
    "skyStrikeLevelSelector";


levelSelector.innerHTML = `

<div class="sky-level-header">

    <span class="sky-level-title">
        SELECT LEVEL
    </span>

    <span
        id="skyProgressText"
        class="sky-level-progress">
    </span>

</div>

<div
    id="skyLevelGrid"
    class="sky-level-grid">
</div>

`;


if (startButton) {

    startButton.parentNode.insertBefore(
        levelSelector,
        startButton
    );
}


// =====================================================
// LEVEL SELECTOR STYLE
// =====================================================

const levelStyle =
    document.createElement(
        "style"
    );


levelStyle.textContent = `

#skyStrikeLevelSelector {

    width: min(430px, 90vw);

    margin: 18px auto;

    padding: 16px;

    border: 1px solid
        rgba(255,196,40,.25);

    border-radius: 18px;

    background:
        linear-gradient(
            145deg,
            rgba(255,180,0,.08),
            rgba(20,10,30,.78)
        );

    box-shadow:
        0 0 25px
        rgba(255,174,0,.08),

        inset 0 0 25px
        rgba(255,255,255,.02);

    backdrop-filter:
        blur(12px);

}


/* LAPTOP */

@media (min-width: 901px) {

    #skyStrikeLevelSelector {

        position: fixed;

        right: 5vw;

        top: 50%;

        transform:
            translateY(-50%);

        width: 390px;

        margin: 0;

        z-index: 100;

    }

}


/* TABLET */

@media (
    min-width: 601px
)
and (
    max-width: 900px
) {

    #skyStrikeLevelSelector {

        width: min(
            500px,
            80vw
        );

    }

}


.sky-level-header {

    display: flex;

    justify-content:
        space-between;

    align-items: center;

    gap: 10px;

    margin-bottom: 14px;

}


.sky-level-title {

    color: #ffd447;

    font-size: 12px;

    font-weight: 900;

    letter-spacing: 2px;

}


.sky-level-progress {

    color: #8df5ff;

    font-size: 11px;

    font-weight: 700;

}


.sky-level-grid {

    display: grid;

    grid-template-columns:
        repeat(5, 1fr);

    gap: 7px;

}


.sky-level-button {

    position: relative;

    min-height: 52px;

    border:
        1px solid
        rgba(255,255,255,.12);

    border-radius: 11px;

    background:
        linear-gradient(
            145deg,
            rgba(255,255,255,.08),
            rgba(255,255,255,.025)
        );

    color: #777;

    font-weight: 900;

    cursor: not-allowed;

}


.sky-level-button.unlocked {

    color: white;

    cursor: pointer;

    border-color:
        rgba(255,212,71,.35);

}


.sky-level-button.unlocked:hover {

    transform:
        translateY(-2px);

    border-color:
        #ffd447;

    box-shadow:
        0 0 15px
        rgba(255,212,71,.25);

}


.sky-level-button.selected {

    background:
        linear-gradient(
            145deg,
            rgba(255,212,71,.25),
            rgba(255,120,0,.12)
        );

    border-color:
        #ffd447;

    color:
        #ffd447;

    box-shadow:
        0 0 18px
        rgba(255,212,71,.3);

}


.sky-level-button.boss-level {

    border-color:
        rgba(255,50,90,.55);

}


.sky-level-button.boss-level.selected {

    background:
        linear-gradient(
            145deg,
            rgba(255,40,80,.25),
            rgba(100,10,40,.2)
        );

    border-color:
        #ff405f;

    color:
        #ff7187;

}


.sky-level-number {

    display: block;

    font-size: 17px;

}


.sky-level-status {

    display: block;

    margin-top: 2px;

    font-size: 8px;

    letter-spacing: 1px;

    opacity: .75;

}


@media (max-width: 600px) {

    #skyStrikeLevelSelector {

        width: 94vw;

        padding: 12px;

        margin:
            12px auto;

    }


    .sky-level-grid {

        gap: 5px;

    }


    .sky-level-button {

        min-height: 47px;

    }


    .sky-level-number {

        font-size: 14px;

    }


    .sky-level-status {

        font-size: 7px;

    }

}

`;


document.head.appendChild(
    levelStyle
);


// =====================================================
// UPDATE LEVEL SELECTOR
// =====================================================

function updateLevelSelector() {

    const grid =
        document.getElementById(
            "skyLevelGrid"
        );


    const progress =
        document.getElementById(
            "skyProgressText"
        );


    if (!grid) {
        return;
    }


    grid.innerHTML = "";


    for (
        let level = 1;
        level <= MAX_LEVEL;
        level++
    ) {

        const button =
            document.createElement(
                "button"
            );


        button.className =
            "sky-level-button";


        const unlocked =
            level <=
            highestUnlockedLevel;


        if (unlocked) {

            button.classList.add(
                "unlocked"
            );
        }


        if (
            level === selectedLevel
        ) {

            button.classList.add(
                "selected"
            );
        }


        if (
            isBossLevel(level)
        ) {

            button.classList.add(
                "boss-level"
            );
        }


        if (unlocked) {

            if (
                isBossLevel(level)
            ) {

                button.innerHTML = `

                    <span
                        class="sky-level-number">
                        👑 ${level}
                    </span>

                    <span
                        class="sky-level-status">
                        BOSS
                    </span>

                `;

            } else {

                button.innerHTML = `

                    <span
                        class="sky-level-number">
                        ${level}
                    </span>

                    <span
                        class="sky-level-status">
                        READY
                    </span>

                `;
            }


            button.addEventListener(
                "click",
                () => {

                    selectedLevel =
                        level;


                    updateLevelSelector();

                    updateStartButton();
                }
            );

        } else {

            button.innerHTML = `

                <span
                    class="sky-level-number">
                    🔒
                </span>

                <span
                    class="sky-level-status">
                    LOCKED
                </span>

            `;
        }


        grid.appendChild(
            button
        );
    }


    if (progress) {

        progress.textContent =
            `${highestUnlockedLevel}/${MAX_LEVEL} UNLOCKED`;
    }
}


// =====================================================
// START BUTTON
// =====================================================

function updateStartButton() {

    if (!startButton) {
        return;
    }


    if (
        isBossLevel(
            selectedLevel
        )
    ) {

        startButton.textContent =
            `👑 START BOSS LEVEL ${selectedLevel}`;

    } else {

        startButton.textContent =
            `START LEVEL ${selectedLevel}`;
    }
}


updateLevelSelector();

updateStartButton();


// =====================================================
// PLAYER AIRCRAFT
// =====================================================

const player =
    new THREE.Group();


const body =
    new THREE.Mesh(

        new THREE.ConeGeometry(
            0.42,
            1.8,
            6
        ),

        new THREE.MeshStandardMaterial({

            color: 0xf4bd19,

            metalness: .7,

            roughness: .25

        })
    );


player.add(body);


// =====================================================
// WINGS
// =====================================================

const wings =
    new THREE.Mesh(

        new THREE.BoxGeometry(
            2.4,
            .12,
            .65
        ),

        new THREE.MeshStandardMaterial({

            color: 0xffd447,

            metalness: .6,

            roughness: .25

        })
    );


player.add(wings);


// =====================================================
// COCKPIT
// =====================================================

const cockpit =
    new THREE.Mesh(

        new THREE.SphereGeometry(
            .25,
            12,
            8
        ),

        new THREE.MeshStandardMaterial({

            color: 0x21d7e8,

            metalness: .5,

            roughness: .15

        })
    );


cockpit.position.y =
    .25;


player.add(cockpit);


// =====================================================
// ENGINE FLAMES
// =====================================================

const flameMaterial =
    new THREE.MeshBasicMaterial({
        color: 0xff6a00
    });


for (
    let i = -1;
    i <= 1;
    i += 2
) {

    const flame =
        new THREE.Mesh(

            new THREE.ConeGeometry(
                .09,
                .55,
                6
            ),

            flameMaterial
        );


    flame.rotation.x =
        Math.PI;


    flame.position.set(
        i * .3,
        -.9,
        0
    );


    player.add(flame);
}


player.position.set(
    0,
    -7,
    0
);


scene.add(player);


// =====================================================
// CAMERA
// =====================================================

camera.position.set(
    0,
    0,
    18
);


camera.lookAt(
    0,
    0,
    0
);


// =====================================================
// STAR FIELD
// =====================================================

const starGeometry =
    new THREE.BufferGeometry();


const starCount =
    1800;


const starPositions =
    new Float32Array(
        starCount * 3
    );


for (
    let i = 0;
    i < starCount;
    i++
) {

    starPositions[i * 3] =
        (
            Math.random() -
            .5
        ) * 40;


    starPositions[
        i * 3 + 1
    ] =
        (
            Math.random() -
            .5
        ) * 80;


    starPositions[
        i * 3 + 2
    ] =
        -Math.random() * 30;
}


starGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(
        starPositions,
        3
    )
);


const starMaterial =
    new THREE.PointsMaterial({

        color: 0xd9d9d9,

        size: .09,

        transparent: true,

        opacity: .7

    });


const stars =
    new THREE.Points(
        starGeometry,
        starMaterial
    );


scene.add(stars);


// =====================================================
// ASTEROIDS
// =====================================================

function createAsteroid() {

    const asteroid =
        new THREE.Mesh(

            new THREE.DodecahedronGeometry(
                Math.random() * .6 + .3,
                0
            ),

            new THREE.MeshStandardMaterial({

                color: 0x39383b,

                roughness: 1

            })
        );


    asteroid.position.set(

        (
            Math.random() -
            .5
        ) * 30,

        Math.random() * 35 - 2,

        -2 -
        Math.random() * 10
    );


    asteroid.userData.speed =
        .015 +
        Math.random() * .025;


    scene.add(
        asteroid
    );


    particles.push(
        asteroid
    );
}


for (
    let i = 0;
    i < 35;
    i++
) {

    createAsteroid();
}


// =====================================================
// ENEMY CREATION
// =====================================================

function createEnemy(
    x,
    y
) {

    const enemy =
        new THREE.Group();


    // SMALLER ENEMY CORE

    const core =
        new THREE.Mesh(

            new THREE.SphereGeometry(
                .34,
                12,
                12
            ),

            new THREE.MeshStandardMaterial({

                color:
                    Math.random() > .5
                        ? 0x35d9dd
                        : 0x8d4de8,

                emissive: 0x241044,

                metalness: .5,

                roughness: .25

            })
        );


    enemy.add(core);


    const wingMaterial =
        new THREE.MeshStandardMaterial({

            color: 0xe45e9b,

            metalness: .5,

            roughness: .3

        });


    const leftWing =
        new THREE.Mesh(

            new THREE.BoxGeometry(
                .85,
                .07,
                .25
            ),

            wingMaterial
        );


    const rightWing =
        leftWing.clone();


    leftWing.position.x =
        -.46;


    rightWing.position.x =
        .46;


    enemy.add(
        leftWing,
        rightWing
    );


    enemy.position.set(
        x,
        y,
        0
    );


    // =================================================
    // INCREASING ENEMY PRESSURE
    // =================================================

    const baseSpeed =
        .026 +
        Math.min(
            wave,
            30
        ) * .0015;


    const extraPressure =
        wave >= 10
            ? .006
            : 0;


    // Additional level-based pressure
    // keeps later levels noticeably faster.

    const levelPressure =
        Math.min(
            wave * .0008,
            .024
        );


    enemy.userData.speed =
        baseSpeed +
        extraPressure +
        levelPressure +
        Math.random() * (
            .006 +
            Math.min(
                wave * .00025,
                .008
            )
        );


    scene.add(enemy);

    enemies.push(enemy);
}


// =====================================================
// ENEMY FORMATION
// RANDOM / SCATTERED SPAWNING
// =====================================================

function createFormation() {

    const enemyCount =
        Math.min(
            30,
            5 +
            Math.floor(
                wave * 0.75
            )
        );


    const horizontalLimit =
        Math.max(
            4.5,
            getHorizontalLimit() - .8
        );


    // Enemies are scattered across different
    // horizontal positions and different heights.

    const usedPositions = [];


    for (
        let i = 0;
        i < enemyCount;
        i++
    ) {

        let x;
        let y;

        let attempts = 0;


        do {

            x =
                (
                    Math.random() * 2 - 1
                ) *
                horizontalLimit;


            // Different heights instead of straight rows.

            y =
                7 +
                Math.random() * 10;


            attempts++;


            let tooClose = false;


            for (
                let j = 0;
                j < usedPositions.length;
                j++
            ) {

                const previous =
                    usedPositions[j];


                const dx =
                    x -
                    previous.x;


                const dy =
                    y -
                    previous.y;


                const distance =
                    Math.sqrt(
                        dx * dx +
                        dy * dy
                    );


                if (
                    distance < 1.45
                ) {

                    tooClose = true;

                    break;
                }
            }


            if (
                !tooClose ||
                attempts > 20
            ) {

                break;
            }

        } while (true);


        usedPositions.push({
            x,
            y
        });


        createEnemy(
            x,
            y
        );
    }
}


// =====================================================
// BULLET COUNT
// =====================================================

function getBulletCount() {

    if (wave >= 10) {
        return 7;
    }


    if (wave >= 6) {
        return 5;
    }


    return 3;
}


// =====================================================
// BULLET OFFSETS
// =====================================================

function getBulletOffsets() {

    const count =
        getBulletCount();


    const spacing =
        count >= 7
            ? .22
            : count >= 5
                ? .28
                : .32;


    const offsets = [];


    for (
        let i = 0;
        i < count;
        i++
    ) {

        offsets.push(
            (
                i -
                (count - 1) / 2
            ) * spacing
        );
    }


    return offsets;
}


// =====================================================
// CREATE BOSS
// =====================================================

function createBoss() {

    if (boss) {
        return;
    }


    bossActive = true;

    bossHealth =
        BOSS_MAX_HEALTH;

    bossDefeated = false;

    bossEntering = true;


    boss =
        new THREE.Group();


    const core =
        new THREE.Mesh(

            new THREE.SphereGeometry(
                1.8,
                32,
                32
            ),

            new THREE.MeshStandardMaterial({

                color: 0x6416a8,

                emissive: 0x260044,

                emissiveIntensity: 1.2,

                metalness: .8,

                roughness: .2

            })
        );


    boss.add(core);


    const innerCore =
        new THREE.Mesh(

            new THREE.SphereGeometry(
                .75,
                24,
                24
            ),

            new THREE.MeshBasicMaterial({
                color: 0xff173d
            })
        );


    boss.add(innerCore);


    const bossWingMaterial =
        new THREE.MeshStandardMaterial({

            color: 0xd91b5b,

            emissive: 0x450018,

            emissiveIntensity: .8,

            metalness: .7,

            roughness: .2

        });


    const leftWing =
        new THREE.Mesh(

            new THREE.BoxGeometry(
                4.2,
                .25,
                .8
            ),

            bossWingMaterial
        );


    const rightWing =
        leftWing.clone();


    leftWing.position.x =
        -3;


    rightWing.position.x =
        3;


    boss.add(
        leftWing,
        rightWing
    );


    const ringMaterial =
        new THREE.MeshBasicMaterial({

            color: 0xff264f,

            transparent: true,

            opacity: .8,

            side: THREE.DoubleSide

        });


    const ring =
        new THREE.Mesh(

            new THREE.TorusGeometry(
                2.3,
                .08,
                12,
                48
            ),

            ringMaterial
        );


    ring.rotation.x =
        Math.PI / 2;


    boss.add(ring);


    const ring2 =
        ring.clone();


    ring2.scale.set(
        .7,
        .7,
        .7
    );


    boss.add(ring2);


    // =================================================
    // BOSS STARTS ABOVE THE SCREEN
    // =================================================

    boss.position.set(
        0,
        14,
        0
    );


    boss.userData.core =
        innerCore;


    boss.userData.ring =
        ring;


    boss.userData.ring2 =
        ring2;


    scene.add(boss);


    createBossHealthBar();

    playBossWarningSound();
}


// =====================================================
// BOSS HEALTH BAR
// =====================================================

function createBossHealthBar() {

    removeBossHealthBar();


    bossHealthContainer =
        document.createElement(
            "div"
        );


    bossHealthContainer.id =
        "skyStrikeBossHealth";


    bossHealthContainer.style.position =
        "fixed";


    bossHealthContainer.style.top =
        "75px";


    bossHealthContainer.style.left =
        "50%";


    bossHealthContainer.style.transform =
        "translateX(-50%)";


    bossHealthContainer.style.width =
        "min(500px, 72vw)";


    bossHealthContainer.style.zIndex =
        "9999";


    bossHealthContainer.style.textAlign =
        "center";


    bossHealthContainer.style.fontFamily =
        "Arial, sans-serif";


    const title =
        document.createElement(
            "div"
        );


    title.textContent =
        `👑 BOSS LEVEL ${wave} — SKY DESTROYER`;


    title.style.color =
        "#ff405f";


    title.style.fontWeight =
        "900";


    title.style.fontSize =
        "18px";


    title.style.letterSpacing =
        "3px";


    title.style.textShadow =
        "0 0 12px #ff1744";


    bossHealthContainer.appendChild(
        title
    );


    const bar =
        document.createElement(
            "div"
        );


    bar.style.width =
        "100%";


    bar.style.height =
        "20px";


    bar.style.marginTop =
        "8px";


    bar.style.border =
        "2px solid #ff405f";


    bar.style.borderRadius =
        "20px";


    bar.style.background =
        "rgba(20,0,10,.85)";


    bar.style.overflow =
        "hidden";


    bossHealthFill =
        document.createElement(
            "div"
        );


    bossHealthFill.style.width =
        "100%";


    bossHealthFill.style.height =
        "100%";


    bossHealthFill.style.background =
        "linear-gradient(90deg,#ff173d,#ff8a00)";


    bossHealthFill.style.transition =
        "width .25s ease";


    bar.appendChild(
        bossHealthFill
    );


    bossHealthContainer.appendChild(
        bar
    );


    bossHealthText =
        document.createElement(
            "div"
        );


    bossHealthText.style.marginTop =
        "5px";


    bossHealthText.style.color =
        "#fff";


    bossHealthText.style.fontWeight =
        "bold";


    bossHealthContainer.appendChild(
        bossHealthText
    );


    document.body.appendChild(
        bossHealthContainer
    );


    updateBossHealthBar();
}


// =====================================================
// UPDATE BOSS HEALTH
// =====================================================

function updateBossHealthBar() {

    if (
        !bossHealthFill ||
        !bossHealthText
    ) {
        return;
    }


    const percentage =
        Math.max(
            0,
            bossHealth /
            BOSS_MAX_HEALTH *
            100
        );


    bossHealthFill.style.width =
        percentage + "%";


    bossHealthText.textContent =
        Math.ceil(
            bossHealth
        ) +
        " / " +
        BOSS_MAX_HEALTH;
}


// =====================================================
// REMOVE BOSS HEALTH
// =====================================================

function removeBossHealthBar() {

    const existing =
        document.getElementById(
            "skyStrikeBossHealth"
        );


    if (existing) {
        existing.remove();
    }


    bossHealthContainer = null;

    bossHealthFill = null;

    bossHealthText = null;
}


// =====================================================
// BOSS DAMAGE
// =====================================================

function damageBoss(
    amount
) {

    if (
        !bossActive ||
        !boss
    ) {
        return;
    }


    // Controlled boss damage.
    // Each bullet only removes a small amount.

    bossHealth -=
        amount;


    if (
        bossHealth < 0
    ) {

        bossHealth = 0;
    }


    updateBossHealthBar();


    boss.scale.set(
        1.035,
        1.035,
        1.035
    );


    setTimeout(() => {

        if (boss) {

            boss.scale.set(
                1,
                1,
                1
            );
        }

    }, 70);


    if (
        bossHealth <= 0
    ) {

        defeatBoss();
    }
}


// =====================================================
// UNLOCK NEXT LEVEL
// =====================================================

function unlockNextLevel() {

    if (
        wave < MAX_LEVEL &&
        wave >= highestUnlockedLevel
    ) {

        highestUnlockedLevel =
            wave + 1;


        localStorage.setItem(
            "skyStrikeHighestLevel",
            highestUnlockedLevel
        );


        playLevelUnlockSound();


        updateLevelSelector();
    }
}


// =====================================================
// DEFEAT BOSS
// =====================================================

function defeatBoss() {

    if (bossDefeated) {
        return;
    }


    bossDefeated = true;

    bossActive = false;

    bossEntering = false;


    if (boss) {

        createExplosion(
            boss.position
        );


        createExplosion(
            boss.position
        );


        createExplosion(
            boss.position
        );


        scene.remove(
            boss
        );


        boss = null;
    }


    removeBossHealthBar();


    score += 5000;


    updateHUD();


    playExplosionSound();


    // FINAL BOSS

    if (
        wave === MAX_LEVEL
    ) {

        setTimeout(() => {

            playVictorySound();

            victoryScreen();

        }, 700);


        return;
    }


    // BOSS 10 OR 20

    setTimeout(() => {

        wave++;


        unlockNextLevel();


        updateHUD();


        createFormation();

    }, 900);
}


// =====================================================
// VICTORY SCREEN
// =====================================================

function victoryScreen() {

    gameRunning = false;

    paused = false;


    updatePauseButton();


    if (hud) {

        hud.classList.add(
            "hidden"
        );


        hud.style.display =
            "none";
    }


    if (gameOver) {

        gameOver.classList.remove(
            "hidden"
        );


        gameOver.style.display =
            "flex";
    }


    const finalScore =
        document.getElementById(
            "finalScore"
        );


    if (finalScore) {

        finalScore.textContent =
            String(score)
                .padStart(
                    7,
                    "0"
                );
    }


    updateEndScreenStats(
        true
    );


    const title =
        document.querySelector(
            "#gameOver h1, #gameOver h2"
        );


    if (title) {

        title.textContent =
            "🏆 MISSION COMPLETE";
    }


    const message =
        document.querySelector(
            "#gameOver p"
        );


    if (message) {

        message.textContent =
            "FINAL BOSS DEFEATED — SKY STRIKE VICTORY!";
    }
}


// =====================================================
// UPDATE BOSS
// =====================================================

function updateBoss() {

    if (
        !bossActive ||
        !boss
    ) {
        return;
    }


    bossPulse +=
        .06;


    // =================================================
    // BOSS ENTERS FROM ABOVE
    // =================================================

    if (bossEntering) {

        const entrySpeed =
            .075;


        boss.position.y -=
            entrySpeed;


        // Stop at the fighting position.

        if (
            boss.position.y <=
            bossFightY
        ) {

            boss.position.y =
                bossFightY;


            bossEntering =
                false;
        }

    } else {

        // =================================================
        // SIDE-TO-SIDE MOVEMENT AFTER ENTERING
        // =================================================

        const bossSpeed =
            .055;


        boss.position.x +=
            bossDirection *
            bossSpeed;


        const bossLimit =
            getHorizontalLimit() -
            2.5;


        if (
            boss.position.x >
            bossLimit
        ) {

            bossDirection = -1;
        }


        if (
            boss.position.x <
            -bossLimit
        ) {

            bossDirection = 1;
        }


        boss.position.y =
            bossFightY +
            Math.sin(
                bossPulse
            ) * .35;
    }


    boss.rotation.y +=
        .008;


    if (
        boss.userData.ring
    ) {

        boss.userData.ring.rotation.z +=
            .035;
    }


    if (
        boss.userData.ring2
    ) {

        boss.userData.ring2.rotation.z -=
            .05;
    }


    if (
        boss.userData.core
    ) {

        const pulse =
            1 +
            Math.sin(
                bossPulse * 2
            ) * .12;


        boss.userData.core.scale.set(
            pulse,
            pulse,
            pulse
        );
    }
}


// =====================================================
// SHOOT
// =====================================================

function shoot() {

    if (
        !gameRunning ||
        paused
    ) {
        return;
    }


    const now =
        Date.now();


    if (
        now - lastShot <
        130
    ) {
        return;
    }


    lastShot =
        now;


    playShootSound();


    const offsets =
        getBulletOffsets();


    offsets.forEach(
        offset => {

            const bullet =
                new THREE.Mesh(

                    new THREE.CylinderGeometry(
                        .065,
                        .065,
                        .85,
                        8
                    ),

                    new THREE.MeshBasicMaterial({
                        color: 0xffa51f
                    })
                );


            bullet.position.set(

                player.position.x +
                offset,

                player.position.y +
                1.2,

                player.position.z
            );


            bullet.userData.speed =
                .58;


            scene.add(
                bullet
            );


            bullets.push(
                bullet
            );
        }
    );
}


// =====================================================
// UPDATE BULLETS
// =====================================================

function updateBullets() {

    for (
        let i = bullets.length - 1;
        i >= 0;
        i--
    ) {

        const bullet =
            bullets[i];


        bullet.position.y +=
            bullet.userData.speed;


        if (
            bullet.position.y >
            18
        ) {

            scene.remove(
                bullet
            );


            bullets.splice(
                i,
                1
            );
        }
    }
}


// =====================================================
// UPDATE ENEMIES
// =====================================================

function updateEnemies() {

    if (bossActive) {
        return;
    }


    for (
        let i =
            enemies.length - 1;
        i >= 0;
        i--
    ) {

        const enemy =
            enemies[i];


        enemy.position.y -=
            enemy.userData.speed;


        enemy.rotation.z +=
            .015;


        if (
            enemy.position.y <
            -9
        ) {

            damagePlayer();


            scene.remove(
                enemy
            );


            enemies.splice(
                i,
                1
            );
        }
    }


    // LEVEL COMPLETED

    if (
        enemies.length === 0 &&
        gameRunning &&
        !bossActive
    ) {

        // Boss levels

        if (
            isBossLevel(wave)
        ) {

            createBoss();

            return;
        }


        // Normal level

        if (
            wave <
            MAX_LEVEL
        ) {

            unlockNextLevel();


            wave++;


            updateHUD();


            // If next level is boss

            if (
                isBossLevel(wave)
            ) {

                createBoss();

            } else {

                createFormation();
            }
        }
    }
}


// =====================================================
// COLLISIONS
// =====================================================

function checkCollisions() {

    for (
        let i =
            bullets.length - 1;
        i >= 0;
        i--
    ) {

        const bullet =
            bullets[i];


        // =============================================
        // BOSS
        // =============================================

        if (
            bossActive &&
            boss
        ) {

            const bossDistance =
                bullet.position.distanceTo(
                    boss.position
                );


            if (
                bossDistance <
                2.2
            ) {

                createExplosion(
                    bullet.position
                );


                scene.remove(
                    bullet
                );


                bullets.splice(
                    i,
                    1
                );


                // Controlled damage.
                // Boss has 220 HP and each bullet
                // removes only a small amount.

                damageBoss(
                    .45
                );


                score +=
                    10;


                updateHUD();


                continue;
            }
        }


        // =============================================
        // NORMAL ENEMIES
        // =============================================

        for (
            let j =
                enemies.length - 1;
            j >= 0;
            j--
        ) {

            const enemy =
                enemies[j];


            const distance =
                bullet.position.distanceTo(
                    enemy.position
                );


            if (
                distance <
                .65
            ) {

                createExplosion(
                    enemy.position
                );


                createCoin(
                    enemy.position
                );


                playExplosionSound();


                scene.remove(
                    bullet
                );


                scene.remove(
                    enemy
                );


                bullets.splice(
                    i,
                    1
                );


                enemies.splice(
                    j,
                    1
                );


                score +=
                    50;


                updateHUD();


                break;
            }
        }
    }
}


// =====================================================
// COINS
// =====================================================

function createCoin(
    position
) {

    const coin =
        new THREE.Mesh(

            new THREE.CylinderGeometry(
                .28,
                .28,
                .08,
                20
            ),

            new THREE.MeshStandardMaterial({

                color: 0xffc928,

                metalness: .8,

                roughness: .2

            })
        );


    coin.rotation.x =
        Math.PI / 2;


    coin.position.copy(
        position
    );


    coin.userData.speed =
        .08;


    scene.add(coin);

    coins.push(coin);
}


// =====================================================
// UPDATE COINS
// =====================================================

function updateCoins() {

    for (
        let i =
            coins.length - 1;
        i >= 0;
        i--
    ) {

        const coin =
            coins[i];


        coin.position.y -=
            coin.userData.speed;


        coin.rotation.z +=
            .08;


        if (
            coin.position.distanceTo(
                player.position
            ) < 1
        ) {

            coinScore +=
                1;


            score +=
                25;


            scene.remove(
                coin
            );


            coins.splice(
                i,
                1
            );


            updateHUD();


            continue;
        }


        if (
            coin.position.y <
            -10
        ) {

            scene.remove(
                coin
            );


            coins.splice(
                i,
                1
            );
        }
    }
}


// =====================================================
// EXPLOSION
// =====================================================

function createExplosion(
    position
) {

    for (
        let i = 0;
        i < 18;
        i++
    ) {

        const particle =
            new THREE.Mesh(

                new THREE.SphereGeometry(
                    .07,
                    5,
                    5
                ),

                new THREE.MeshBasicMaterial({

                    color:
                        i % 2
                            ? 0xffa51f
                            : 0xff4326

                })
            );


        particle.position.copy(
            position
        );


        particle.userData.velocity =
            new THREE.Vector3(

                (
                    Math.random() -
                    .5
                ) * .25,

                (
                    Math.random() -
                    .5
                ) * .25,

                (
                    Math.random() -
                    .5
                ) * .25

            );


        particle.userData.life =
            30;


        scene.add(
            particle
        );


        particles.push(
            particle
        );
    }
}


// =====================================================
// UPDATE PARTICLES
// =====================================================

function updateParticles() {

    for (
        let i =
            particles.length - 1;
        i >= 0;
        i--
    ) {

        const particle =
            particles[i];


        if (
            particle.userData &&
            particle.userData.velocity
        ) {

            particle.position.add(
                particle.userData.velocity
            );


            particle.userData.life--;


            if (
                particle.userData.life <=
                0
            ) {

                scene.remove(
                    particle
                );


                particles.splice(
                    i,
                    1
                );
            }

        } else {

            particle.position.y -=
                particle.userData.speed;


            particle.rotation.x +=
                .01;


            particle.rotation.y +=
                .01;
        }
    }
}


// =====================================================
// SCREEN-AWARE PLAYER BOUNDS
// =====================================================

function getHorizontalLimit() {

    const distance =
        camera.position.z;


    const vertical =
        2 *
        Math.tan(
            THREE.MathUtils.degToRad(
                camera.fov / 2
            )
        ) *
        distance;


    const horizontal =
        vertical *
        camera.aspect;


    return Math.max(
        5,
        horizontal / 2 - 1.4
    );
}


function getVerticalTop() {

    return 1.5;
}


function getVerticalBottom() {

    return -8;
}


// =====================================================
// PLAYER MOVEMENT
// =====================================================

function updatePlayer() {

    if (
        !gameRunning ||
        paused
    ) {
        return;
    }


    const speed =
        .22;


    if (
        keys["a"] ||
        keys["arrowleft"]
    ) {

        player.position.x -=
            speed;
    }


    if (
        keys["d"] ||
        keys["arrowright"]
    ) {

        player.position.x +=
            speed;
    }


    if (
        keys["s"] ||
        keys["arrowdown"]
    ) {

        player.position.y -=
            speed;
    }


    if (
        keys["f"] ||
        keys["w"] ||
        keys["arrowup"]
    ) {

        player.position.y +=
            speed;
    }


    const horizontalLimit =
        getHorizontalLimit();


    player.position.x =
        THREE.MathUtils.clamp(
            player.position.x,
            -horizontalLimit,
            horizontalLimit
        );


    player.position.y =
        THREE.MathUtils.clamp(
            player.position.y,
            getVerticalBottom(),
            getVerticalTop()
        );


    const targetTilt =
        (
            keys["a"] ||
            keys["arrowleft"]
        )
            ? .2
            : (
                keys["d"] ||
                keys["arrowright"]
            )
                ? -.2
                : 0;


    player.rotation.z =
        THREE.MathUtils.lerp(
            player.rotation.z,
            targetTilt,
            .12
        );
}


// =====================================================
// DAMAGE PLAYER
// =====================================================

function damagePlayer() {

    health -=
        20;


    if (
        health < 0
    ) {

        health = 0;
    }


    updateHUD();


    if (
        health <= 0
    ) {

        endGame();
    }
}


// =====================================================
// HUD
// =====================================================

function updateHUD() {

    const scoreElement =
        document.getElementById(
            "score"
        );


    const waveElement =
        document.getElementById(
            "wave"
        );


    const livesElement =
        document.getElementById(
            "lives"
        );


    if (scoreElement) {

        scoreElement.textContent =
            String(score)
                .padStart(
                    7,
                    "0"
                );
    }


    if (waveElement) {

        waveElement.textContent =
            wave;
    }


    if (livesElement) {

        const lifeCount =
            Math.ceil(
                health / 20
            );


        livesElement.textContent =
            lifeCount > 0
                ? "● ".repeat(
                    lifeCount
                )
                : "";
    }
}


// =====================================================
// END SCREEN STATS
// =====================================================

function updateEndScreenStats(
    victory = false
) {

    if (!gameOver) {
        return;
    }


    let stats =
        document.getElementById(
            "skyStrikeFinalStats"
        );


    if (!stats) {

        stats =
            document.createElement(
                "div"
            );


        stats.id =
            "skyStrikeFinalStats";


        stats.style.margin =
            "22px 0";


        stats.style.display =
            "flex";


        stats.style.justifyContent =
            "center";


        stats.style.gap =
            "14px";


        stats.style.flexWrap =
            "wrap";


        gameOver
            .querySelector(
                ".game-over-box"
            )
            ?.insertBefore(
                stats,
                restartButton
            );
    }


    stats.innerHTML = `

        <div style="
            min-width:145px;
            padding:14px 18px;
            border-radius:14px;
            border:1px solid rgba(255,255,255,.12);
            background:rgba(255,255,255,.04);
        ">

            <div style="
                font-size:10px;
                letter-spacing:2px;
                color:#aaa;
                margin-bottom:5px;
            ">
                FINAL SCORE
            </div>

            <strong style="
                font-size:22px;
                color:#ffd447;
            ">
                ${String(score).padStart(7, "0")}
            </strong>

        </div>


        <div style="
            min-width:145px;
            padding:14px 18px;
            border-radius:14px;
            border:1px solid rgba(255,200,40,.18);
            background:rgba(255,200,40,.06);
        ">

            <div style="
                font-size:10px;
                letter-spacing:2px;
                color:#aaa;
                margin-bottom:5px;
            ">
                COINS COLLECTED
            </div>

            <strong style="
                font-size:22px;
                color:#ffc928;
            ">
                🪙 ${coinScore}
            </strong>

        </div>

    `;
}


// =====================================================
// START GAME
// =====================================================

function startGame() {

    initAudio();


    score = 0;

    coinScore = 0;

    health = 100;


    wave =
        selectedLevel;


    paused = false;

    gameRunning = true;


    lastShot = 0;


    bossActive = false;

    bossDefeated = false;

    bossEntering = false;


    bossHealth =
        BOSS_MAX_HEALTH;


    if (boss) {

        scene.remove(
            boss
        );

        boss = null;
    }


    removeBossHealthBar();


    // Clear bullets

    bullets.forEach(
        bullet =>
            scene.remove(
                bullet
            )
    );


    // Clear enemies

    enemies.forEach(
        enemy =>
            scene.remove(
                enemy
            )
    );


    // Clear coins

    coins.forEach(
        coin =>
            scene.remove(
                coin
            )
    );


    // Clear explosion particles

    particles.forEach(
        particle => {

            if (
                particle.userData &&
                particle.userData.velocity
            ) {

                scene.remove(
                    particle
                );
            }
        }
    );


    bullets = [];

    enemies = [];

    coins = [];


    player.position.set(
        0,
        -7,
        0
    );


    player.rotation.set(
        0,
        0,
        0
    );


    updateHUD();


    // Hide home

    if (homeScreen) {

        homeScreen.classList.add(
            "hidden"
        );


        homeScreen.style.display =
            "none";
    }


    // Show HUD

    if (hud) {

        hud.classList.remove(
            "hidden"
        );


        hud.style.display =
            "flex";
    }


    // Hide game over

    if (gameOver) {

        gameOver.classList.add(
            "hidden"
        );


        gameOver.style.display =
            "none";
    }


    // Hide pause

    if (pauseScreen) {

        pauseScreen.classList.add(
            "hidden"
        );


        pauseScreen.style.display =
            "none";
    }


    // Reset end title

    const title =
        document.querySelector(
            "#gameOver h1, #gameOver h2"
        );


    if (title) {

        title.textContent =
            "GAME OVER";
    }


    const message =
        document.querySelector(
            "#gameOver p"
        );


    if (message) {

        message.textContent =
            "MISSION COMPLETE";
    }


    // Start boss directly if boss level

    if (
        isBossLevel(
            selectedLevel
        )
    ) {

        createBoss();

    } else {

        createFormation();
    }


    updatePauseButton();


    console.log(
        "LEVEL STARTED:",
        selectedLevel
    );
}


// =====================================================
// END GAME
// =====================================================

function endGame() {

    gameRunning = false;

    paused = false;


    updatePauseButton();


    removeBossHealthBar();


    updateEndScreenStats(
        false
    );


    const finalScore =
        document.getElementById(
            "finalScore"
        );


    if (finalScore) {

        finalScore.textContent =
            String(score)
                .padStart(
                    7,
                    "0"
                );
    }


    if (hud) {

        hud.classList.add(
            "hidden"
        );


        hud.style.display =
            "none";
    }


    if (gameOver) {

        gameOver.classList.remove(
            "hidden"
        );


        gameOver.style.display =
            "flex";
    }


    const title =
        document.querySelector(
            "#gameOver h1, #gameOver h2"
        );


    if (title) {

        title.textContent =
            "GAME OVER";
    }


    const message =
        document.querySelector(
            "#gameOver p"
        );


    if (message) {

        message.textContent =
            `LEVEL ${wave} FAILED — TRY AGAIN!`;
    }
}


// =====================================================
// KEYBOARD
// =====================================================

window.addEventListener(
    "keydown",
    event => {

        const key =
            event.key.toLowerCase();


        keys[key] =
            true;


        if (
            event.code ===
            "Space"
        ) {

            event.preventDefault();

            shoot();
        }


        // P = PAUSE

        if (
            key === "p"
        ) {

            event.preventDefault();

            togglePause();
        }


        // ESC = PAUSE

        if (
            event.code ===
            "Escape"
        ) {

            event.preventDefault();

            togglePause();
        }
    }
);


window.addEventListener(
    "keyup",
    event => {

        keys[
            event.key.toLowerCase()
        ] =
            false;
    }
);


// =====================================================
// MOBILE DRAG
// =====================================================

renderer.domElement.addEventListener(
    "touchstart",
    () => {

        if (
            !gameRunning ||
            paused
        ) {
            return;
        }


        touchActive =
            true;
    },
    {
        passive: true
    }
);


renderer.domElement.addEventListener(
    "touchmove",
    event => {

        if (
            !touchActive ||
            !gameRunning ||
            paused
        ) {
            return;
        }


        event.preventDefault();


        const touch =
            event.touches[0];


        const rect =
            renderer.domElement
                .getBoundingClientRect();


        const x =
            (
                touch.clientX -
                rect.left
            ) / rect.width;


        const y =
            (
                touch.clientY -
                rect.top
            ) / rect.height;


        const horizontalLimit =
            getHorizontalLimit();


        player.position.x =
            THREE.MathUtils.lerp(
                -horizontalLimit,
                horizontalLimit,
                x
            );


        player.position.y =
            THREE.MathUtils.lerp(
                getVerticalTop(),
                getVerticalBottom(),
                y
            );
    },
    {
        passive: false
    }
);


renderer.domElement.addEventListener(
    "touchend",
    () => {

        touchActive =
            false;
    }
);


// =====================================================
// MOBILE SHOOT
// =====================================================

if (mobileShoot) {

    mobileShoot.addEventListener(
        "touchstart",
        event => {

            event.preventDefault();

            shoot();
        },
        {
            passive: false
        }
    );
}


// =====================================================
// START BUTTON
// =====================================================

if (startButton) {

    startButton.addEventListener(
        "click",
        event => {

            event.preventDefault();

            startGame();
        }
    );
}


// =====================================================
// RESTART BUTTON
// =====================================================

if (restartButton) {

    restartButton.addEventListener(
        "click",
        event => {

            event.preventDefault();

            startGame();
        }
    );
}


// =====================================================
// HOME BUTTON
// =====================================================

if (homeButton) {

    homeButton.addEventListener(
        "click",
        event => {

            event.preventDefault();


            gameRunning =
                false;


            paused =
                false;


            bossActive =
                false;


            bossEntering =
                false;


            if (boss) {

                scene.remove(
                    boss
                );


                boss = null;
            }


            removeBossHealthBar();


            updatePauseButton();


            if (gameOver) {

                gameOver.classList.add(
                    "hidden"
                );


                gameOver.style.display =
                    "none";
            }


            if (hud) {

                hud.classList.add(
                    "hidden"
                );


                hud.style.display =
                    "none";
            }


            if (pauseScreen) {

                pauseScreen.classList.add(
                    "hidden"
                );


                pauseScreen.style.display =
                    "none";
            }


            if (homeScreen) {

                homeScreen.classList.remove(
                    "hidden"
                );


                homeScreen.style.display =
                    "flex";
            }


            updateLevelSelector();

            updateStartButton();
        }
    );
}


// =====================================================
// HOW TO PLAY
// =====================================================

if (
    howButton &&
    instructions
) {

    howButton.addEventListener(
        "click",
        () => {

            instructions.classList.toggle(
                "hidden"
            );
        }
    );
}


// =====================================================
// ANIMATION
// =====================================================

function animate() {

    requestAnimationFrame(
        animate
    );


    if (
        gameRunning &&
        !paused
    ) {

        updatePlayer();

        updateBullets();

        updateEnemies();

        updateBoss();

        updateCoins();

        updateParticles();

        checkCollisions();


        // Stars move down

        stars.position.y -=
            .01;


        if (
            stars.position.y <
            -5
        ) {

            stars.position.y =
                5;
        }
    }


    renderer.render(
        scene,
        camera
    );
}


animate();


// =====================================================
// RESPONSIVE
// =====================================================

window.addEventListener(
    "resize",
    () => {

        camera.aspect =
            window.innerWidth /
            window.innerHeight;


        camera.updateProjectionMatrix();


        renderer.setSize(
            window.innerWidth,
            window.innerHeight
        );


        // Keep player inside new screen

        const horizontalLimit =
            getHorizontalLimit();


        player.position.x =
            THREE.MathUtils.clamp(
                player.position.x,
                -horizontalLimit,
                horizontalLimit
            );
    }
);