(() => {
  'use strict';

  const WIDTH = 1280;
  const HEIGHT = 720;
  const GROUND_Y = 610;
  const STORAGE_KEY = 'dinosaur_meteor_survival_v1';

  const DEFAULT_DATA = {
    bestTime: 0,
    bestScore: 0,
    soundEnabled: true,
    vibrationEnabled: true,
  };

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_DATA };
      const parsed = JSON.parse(raw);
      return {
        bestTime: Number(parsed.bestTime) || 0,
        bestScore: Number(parsed.bestScore) || 0,
        soundEnabled: parsed.soundEnabled !== false,
        vibrationEnabled: parsed.vibrationEnabled !== false,
      };
    } catch {
      return { ...DEFAULT_DATA };
    }
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // LocalStorage unavailable
    }
  }

  let store = loadData();

  class SoundManager {
    constructor() {
      this.ctx = null;
    }
    ensure() {
      if (!store.soundEnabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    tone(freq, endFreq, duration, type = 'sine', volume = 0.12) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }
    button() { this.tone(520, 740, 0.08, 'triangle', 0.1); }
    countdown(isGo) { this.tone(isGo ? 880 : 440, isGo ? 1100 : 420, isGo ? 0.22 : 0.12, 'triangle', 0.14); }
    meteorFall() { this.tone(320, 120, 0.14, 'sawtooth', 0.035); }
    meteorHit() { this.tone(140, 42, 0.22, 'square', 0.11); }
    lava() { this.tone(180, 95, 0.35, 'sawtooth', 0.09); }
    volcano() { this.tone(110, 34, 0.55, 'sawtooth', 0.16); }
    nearMiss() { this.tone(720, 1080, 0.12, 'sine', 0.11); }
    gameOver() { this.tone(280, 70, 0.45, 'sawtooth', 0.14); }
  }

  const sfx = new SoundManager();

  function vibrate(ms = 40) {
    if (!store.vibrationEnabled) return;
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch {
      // Ignore unsupported vibration
    }
  }

  function createButton(scene, x, y, w, h, label, bgColor, textColor, fontSize, onClick) {
    const container = scene.add.container(x, y);
    const bg = scene.add.graphics();
    const drawBg = (fill, scaleY = 0) => {
      bg.clear();
      bg.fillStyle(0x000000, 0.35);
      bg.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(-w / 2, -h / 2 + scaleY, w, h, 20);
      bg.lineStyle(4, 0x221410, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2 + scaleY, w, h, 20);
    };
    drawBg(bgColor);

    const txt = scene.add.text(0, 0, label, {
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: textColor,
      stroke: '#221410',
      strokeThickness: 4,
    }).setOrigin(0.5);

    container.add([bg, txt]);
    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });

    container.on('pointerdown', () => {
      drawBg(Phaser.Display.Color.ValueToColor(bgColor).darken(15).color, 3);
      txt.y = 3;
      sfx.button();
      vibrate(20);
    });
    container.on('pointerup', () => {
      drawBg(bgColor, 0);
      txt.y = 0;
      onClick();
    });
    container.on('pointerout', () => {
      drawBg(bgColor, 0);
      txt.y = 0;
    });

    return container;
  }

  // 절차적 카툰 텍스처 생성 (외부 에셋 미적용 시 임시 그래픽으로 동작)
  function generateTextures(scene) {
    if (scene.textures.exists('dino_0')) return;

    // 아기 공룡 2프레임 (달리기 모션)
    for (let f = 0; f < 2; f++) {
      const g = scene.make.graphics({ add: false });
      const legOffset = f === 0 ? -7 : 7;

      // 꼬리
      g.fillStyle(0x47b95a, 1);
      g.lineStyle(4, 0x1c3a22, 1);
      g.fillTriangle(8, 52, 34, 42, 30, 62);
      g.strokeTriangle(8, 52, 34, 42, 30, 62);

      // 뒷다리
      g.fillStyle(0x3a9e4c, 1);
      g.fillRoundedRect(30 - legOffset * 0.4, 60, 14, 22, 6);
      g.strokeRoundedRect(30 - legOffset * 0.4, 60, 14, 22, 6);

      // 몸통
      g.fillStyle(0x52cc66, 1);
      g.fillEllipse(48, 52, 46, 38);
      g.strokeEllipse(48, 52, 46, 38);

      // 배
      g.fillStyle(0xc8f29e, 1);
      g.fillEllipse(54, 56, 26, 24);

      // 앞다리
      g.fillStyle(0x52cc66, 1);
      g.fillRoundedRect(46 + legOffset * 0.4, 60, 14, 22, 6);
      g.strokeRoundedRect(46 + legOffset * 0.4, 60, 14, 22, 6);

      // 머리
      g.fillStyle(0x52cc66, 1);
      g.fillEllipse(60, 28, 42, 34);
      g.strokeEllipse(60, 28, 42, 34);

      // 등 뿔
      g.fillStyle(0xf5a623, 1);
      g.fillTriangle(36, 22, 44, 12, 48, 26);
      g.fillTriangle(26, 34, 34, 26, 38, 38);

      // 눈
      g.fillStyle(0xffffff, 1);
      g.fillCircle(68, 24, 8);
      g.lineStyle(2, 0x1c3a22, 1);
      g.strokeCircle(68, 24, 8);
      g.fillStyle(0x1c1c1c, 1);
      g.fillCircle(70, 24, 4);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(71.5, 22.5, 1.5);

      // 볼터치 & 미소
      g.fillStyle(0xff8a80, 0.75);
      g.fillEllipse(62, 32, 9, 5);
      g.lineStyle(3, 0x1c3a22, 1);
      g.beginPath();
      g.moveTo(64, 35);
      g.lineTo(75, 34);
      g.strokePath();

      g.generateTexture(`dino_${f}`, 92, 90);
      g.destroy();
    }

    // 일반 운석
    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0xff6d00, 0.9);
      g.fillCircle(28, 28, 26);
      g.fillStyle(0x5d4037, 1);
      g.lineStyle(4, 0x261712, 1);
      g.fillCircle(28, 28, 20);
      g.strokeCircle(28, 28, 20);
      g.fillStyle(0x3e2723, 1);
      g.fillCircle(21, 22, 5);
      g.fillCircle(34, 33, 6);
      g.fillCircle(33, 19, 3);
      g.generateTexture('meteor_normal', 56, 56);
      g.destroy();
    }

    // 대형 운석
    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0xff3d00, 0.95);
      g.fillCircle(56, 56, 52);
      g.fillStyle(0xffab00, 0.9);
      g.fillCircle(56, 56, 46);
      g.fillStyle(0x4e342e, 1);
      g.lineStyle(5, 0x1f110d, 1);
      g.fillCircle(56, 56, 40);
      g.strokeCircle(56, 56, 40);
      g.fillStyle(0x3e2723, 1);
      g.fillCircle(42, 42, 10);
      g.fillCircle(68, 66, 12);
      g.fillCircle(68, 40, 6);
      g.fillCircle(44, 70, 7);
      g.generateTexture('meteor_large', 112, 112);
      g.destroy();
    }

    // 화산암 파편
    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0xff5722, 1);
      g.lineStyle(3, 0x26120c, 1);
      g.fillPoints([
        { x: 18, y: 2 },
        { x: 34, y: 12 },
        { x: 28, y: 32 },
        { x: 8, y: 30 },
        { x: 2, y: 14 },
      ], true);
      g.strokePoints([
        { x: 18, y: 2 },
        { x: 34, y: 12 },
        { x: 28, y: 32 },
        { x: 8, y: 30 },
        { x: 2, y: 14 },
      ], true);
      g.fillStyle(0xffca28, 0.85);
      g.fillCircle(17, 16, 6);
      g.generateTexture('lava_shard', 36, 36);
      g.destroy();
    }

    // 4단 패럴랙스 배경 텍스처
    {
      const g = scene.make.graphics({ add: false });
      g.fillGradientStyle(0xff9e66, 0xff9e66, 0xffd180, 0xffd180, 1);
      g.fillRect(0, 0, WIDTH, HEIGHT);
      g.fillStyle(0xffe0b2, 0.45);
      const clouds = [[140, 110, 90], [420, 90, 110], [780, 130, 95], [1080, 100, 105]];
      clouds.forEach(([cx, cy, r]) => {
        g.fillEllipse(cx, cy, r * 2, r * 0.7);
        g.fillEllipse(cx - r * 0.5, cy + 12, r * 1.1, r * 0.5);
        g.fillEllipse(cx + r * 0.5, cy + 12, r * 1.1, r * 0.5);
      });
      g.generateTexture('bg_sky', WIDTH, HEIGHT);
      g.destroy();
    }

    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0x8d4e42, 1);
      g.fillTriangle(120, GROUND_Y, 320, 210, 520, GROUND_Y);
      g.fillTriangle(680, GROUND_Y, 920, 150, 1160, GROUND_Y);
      g.fillStyle(0xff5722, 0.9);
      g.fillTriangle(895, 195, 920, 150, 945, 195);
      g.fillTriangle(305, 240, 320, 210, 335, 240);
      g.generateTexture('bg_far', WIDTH, HEIGHT);
      g.destroy();
    }

    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0x5d3228, 1);
      g.beginPath();
      g.moveTo(0, GROUND_Y);
      g.lineTo(180, 400);
      g.lineTo(390, 510);
      g.lineTo(620, 360);
      g.lineTo(860, 480);
      g.lineTo(1100, 380);
      g.lineTo(WIDTH, 470);
      g.lineTo(WIDTH, GROUND_Y);
      g.closePath();
      g.fillPath();
      g.fillStyle(0xff6f00, 0.75);
      g.fillRect(0, GROUND_Y - 12, WIDTH, 14);
      g.generateTexture('bg_mid', WIDTH, HEIGHT);
      g.destroy();
    }

    {
      const g = scene.make.graphics({ add: false });
      g.fillStyle(0x4e342e, 1);
      g.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
      g.fillStyle(0x6d4c41, 1);
      g.fillRect(0, GROUND_Y, WIDTH, 20);
      g.fillStyle(0x3e2723, 1);
      for (let x = 30; x < WIDTH; x += 140) {
        g.fillEllipse(x, GROUND_Y + 46, 70, 26);
        g.fillEllipse(x + 65, GROUND_Y + 78, 46, 18);
      }
      g.generateTexture('bg_ground', WIDTH, HEIGHT);
      g.destroy();
    }
  }
  class SplashScene extends Phaser.Scene {
    constructor() { super('SplashScene'); }

    preload() {
      this.load.image('title_cover', './dinosaur-meteor-survival-title2.png');
    }

    create() {
      generateTextures(this);

      // 로딩(스플래시) 화면에 title2 이미지를 꽉 차게 표시
      const cover = this.add.image(WIDTH / 2, HEIGHT / 2, 'title_cover');
      cover.setDisplaySize(WIDTH, HEIGHT);

      // 약 1.8초 뒤 부드럽게 페이드아웃 후 원래 메인 화면으로 이동
      this.time.delayedCall(1800, () => {
        this.cameras.main.fadeOut(400, 26, 15, 13);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          this.scene.start('MainMenu');
        });
      });
    }
  }

  class MainMenuScene extends Phaser.Scene {
    constructor() { super('MainMenu'); }

    create() {
      generateTextures(this);
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_sky');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_far');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_mid');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_ground');

      this.dino = this.add.sprite(280, GROUND_Y - 38, 'dino_0').setScale(1.45);
      if (!this.anims.exists('dino_run')) {
        this.anims.create({
          key: 'dino_run',
          frames: [{ key: 'dino_0' }, { key: 'dino_1' }],
          frameRate: 8,
          repeat: -1,
        });
      }
      this.dino.play('dino_run');

      this.add.text(WIDTH / 2, 165, 'DINOSAUR METEOR\nSURVIVAL', {
        fontSize: '74px',
        fontStyle: 'bold',
        color: '#fff8e1',
        align: 'center',
        stroke: '#3e1a0f',
        strokeThickness: 12,
        lineSpacing: 8,
      }).setOrigin(0.5);

      const bestText = `BEST TIME: ${store.bestTime.toFixed(1)}s   |   BEST SCORE: ${Math.floor(store.bestScore)}`;
      this.add.text(WIDTH / 2, 315, bestText, {
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffe082',
        stroke: '#2b120a',
        strokeThickness: 6,
      }).setOrigin(0.5);

      createButton(this, WIDTH / 2, 435, 320, 92, 'PLAY', 0x4caf50, '#ffffff', 42, () => {
        this.scene.start('GameScene');
      });

      createButton(this, WIDTH / 2, 550, 260, 74, 'SETTINGS', 0xff9800, '#ffffff', 30, () => {
        this.scene.start('SettingsScene');
      });
    }
  }

  class SettingsScene extends Phaser.Scene {
    constructor() { super('SettingsScene'); }

    create() {
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_sky');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_far');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_mid');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_ground');

      this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.55);

      this.add.text(WIDTH / 2, 120, 'SETTINGS', {
        fontSize: '60px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#2b120a',
        strokeThickness: 10,
      }).setOrigin(0.5);

      const makeToggle = (y, getLabel, onToggle) => {
        const container = this.add.container(WIDTH / 2, y);
        const bg = this.add.graphics();
        bg.fillStyle(0x3e2723, 0.95);
        bg.fillRoundedRect(-260, -40, 520, 80, 20);
        bg.lineStyle(4, 0xffb74d, 1);
        bg.strokeRoundedRect(-260, -40, 520, 80, 20);
        const txt = this.add.text(0, 0, getLabel(), {
          fontSize: '32px',
          fontStyle: 'bold',
          color: '#ffffff',
        }).setOrigin(0.5);
        container.add([bg, txt]);
        container.setSize(520, 80);
        container.setInteractive({ useHandCursor: true });
        container.on('pointerup', () => {
          onToggle();
          saveData(store);
          txt.setText(getLabel());
          sfx.button();
          vibrate(25);
        });
      };

      makeToggle(255, () => `SOUND: ${store.soundEnabled ? 'ON' : 'OFF'}`, () => {
        store.soundEnabled = !store.soundEnabled;
      });
      makeToggle(355, () => `VIBRATION: ${store.vibrationEnabled ? 'ON' : 'OFF'}`, () => {
        store.vibrationEnabled = !store.vibrationEnabled;
      });

      this.add.text(WIDTH / 2, 465, '화면을 터치·드래그하여 공룡을 좌우로 움직이세요.\n운석·용암·화산암 파편을 피해 최대한 오래 생존하세요!', {
        fontSize: '24px',
        color: '#ffe0b2',
        align: 'center',
        lineSpacing: 8,
      }).setOrigin(0.5);

      createButton(this, WIDTH / 2, 585, 280, 76, 'MAIN MENU', 0x607d8b, '#ffffff', 30, () => {
        this.scene.start('MainMenu');
      });
    }
  }

  class GameScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

    create() {
      generateTextures(this);
      this.time.removeAllEvents();
      this.tweens.killAll();

      // 상태 완전 초기화
      this.state = 'COUNTDOWN'; // COUNTDOWN | PLAYING | GAMEOVER
      this.elapsed = 0;
      this.score = 0;
      this.nearMissCount = 0;
      this.targetX = WIDTH * 0.5;
      this.velocityX = 0;
      this.pointerActive = false;

      this.spawnTimer = 0;
      this.lavaCooldown = 6;
      this.volcanoCooldown = 9;
      this.hazards = [];
      this.lavaPillars = [];
      this.isPausedByApp = false;

      // 4단 패럴랙스 배경
      this.bgSky = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_sky');
      this.bgFar = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_far');
      this.bgMid = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_mid');
      this.bgGround = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_ground');

      // 공룡
      this.dino = this.add.sprite(WIDTH * 0.5, GROUND_Y - 38, 'dino_0').setScale(1.0);
      if (!this.anims.exists('dino_run')) {
        this.anims.create({
          key: 'dino_run',
          frames: [{ key: 'dino_0' }, { key: 'dino_1' }],
          frameRate: 8,
          repeat: -1,
        });
      }
      this.dino.play('dino_run');

      // HUD
      this.timeText = this.add.text(32, 24, 'TIME 0.0s', {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#2b120a',
        strokeThickness: 6,
      });
      this.scoreText = this.add.text(WIDTH - 32, 24, 'SCORE 0', {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffe082',
        stroke: '#2b120a',
        strokeThickness: 6,
      }).setOrigin(1, 0);

      // 카운트다운 표시
      this.countdownText = this.add.text(WIDTH / 2, HEIGHT / 2 - 40, '3', {
        fontSize: '128px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#3e1a0f',
        strokeThickness: 14,
      }).setOrigin(0.5);

      // 입력 처리 (터치/드래그)
      this.input.on('pointerdown', (p) => {
        if (this.state !== 'PLAYING') return;
        this.pointerActive = true;
        this.targetX = Phaser.Math.Clamp(p.x, 58, WIDTH - 58);
      });
      this.input.on('pointermove', (p) => {
        if (this.state !== 'PLAYING' || !this.pointerActive) return;
        this.targetX = Phaser.Math.Clamp(p.x, 58, WIDTH - 58);
      });
      this.input.on('pointerup', () => {
        this.pointerActive = false;
        this.targetX = this.dino.x;
      });

      // 백그라운드 전환 시 안전 일시정지
      this.onVisibilityChange = () => {
        this.isPausedByApp = document.hidden;
      };
      document.addEventListener('visibilitychange', this.onVisibilityChange);

      this.events.once('shutdown', () => {
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
        this.clearAllHazards();
        this.time.removeAllEvents();
        this.tweens.killAll();
      });

      this.startCountdown();
    }

    startCountdown() {
      const seq = ['3', '2', '1', 'GO!'];
      let idx = 0;
      const showStep = () => {
        const label = seq[idx];
        const isGo = label === 'GO!';
        this.countdownText.setText(label);
        this.countdownText.setScale(1.4);
        sfx.countdown(isGo);
        this.tweens.add({
          targets: this.countdownText,
          scale: 1,
          duration: 300,
          ease: 'Back.easeOut',
        });
        idx++;
        if (idx < seq.length) {
          this.time.delayedCall(750, showStep);
        } else {
          this.time.delayedCall(450, () => {
            this.countdownText.setVisible(false);
            this.state = 'PLAYING';
          });
        }
      };
      showStep();
    }

    getDifficulty() {
      const t = this.elapsed;
      return {
        // 난이도 2.5~3배 상향 + 상한선 제어
        dinoSpeed: Math.min(560 + t * 2.8, 980),
        meteorSpeed: Math.min(390 + t * 3.6, 790),
        spawnInterval: Math.max(0.46 - t * 0.0042, 0.14),
        largeChance: t < 20 ? 0.06 : Math.min(0.14 + (t - 20) * 0.0022, 0.35),
        multiChance: Math.min(0.35 + t * 0.0045, 0.85),
        tripleChance: t < 25 ? 0 : Math.min(0.12 + (t - 25) * 0.003, 0.45),
        bgSpeedMult: Math.min(1.2 + t * 0.012, 2.8),
      };
    }

    spawnMeteor(isLarge = false) {
      const x = Phaser.Math.Between(60, WIDTH - 60);
      const diff = this.getDifficulty();
      const speed = isLarge ? diff.meteorSpeed * 0.78 : diff.meteorSpeed * Phaser.Math.FloatBetween(0.95, 1.28);
      const sprite = this.add.sprite(x, isLarge ? -80 : -45, isLarge ? 'meteor_large' : 'meteor_normal');
      const radius = isLarge ? 36 : 19;

      // 바닥 경고 그림자/착지 위치 그림자 없음
      sfx.meteorFall();
      this.hazards.push({
        sprite,
        type: isLarge ? 'large' : 'meteor',
        vx: Phaser.Math.FloatBetween(-65, 65),
        vy: speed,
        radius,
        nearMissed: false,
      });
    }

    triggerLavaEruption() {
      const x = Phaser.Math.Between(120, WIDTH - 120);
      const width = Phaser.Math.Between(75, 115);
      const warnRect = this.add.rectangle(x, GROUND_Y - 12, width, 24, 0xffd54f, 0.7);
      sfx.lava();

      this.tweens.add({
        targets: warnRect,
        alpha: 0.2,
        duration: 150,
        yoyo: true,
        repeat: 4,
        onComplete: () => {
          warnRect.destroy();
          if (this.state !== 'PLAYING') return;
          const pillar = this.add.rectangle(x, GROUND_Y - 110, width, 220, 0xff5722, 0.92);
          pillar.setStrokeStyle(4, 0xffca28);
          const item = { rect: pillar, x, width, active: true, nearMissed: false };
          this.lavaPillars.push(item);

          this.time.delayedCall(1500, () => {
            item.active = false;
            pillar.destroy();
            this.lavaPillars = this.lavaPillars.filter((l) => l !== item);
          });
        },
      });
    }

    triggerVolcanoEruption() {
      sfx.volcano();
      vibrate(90);
      this.cameras.main.shake(450, 0.012);

      // 1) 배경 화산 폭발 파편 (여러 방향으로 확산)
      const originX = 920;
      const originY = 160;
      for (let i = 0; i < 4; i++) {
        const sprite = this.add.sprite(originX, originY, 'lava_shard').setScale(1.1);
        this.hazards.push({
          sprite,
          type: 'shard',
          vx: Phaser.Math.Between(-380, -85),
          vy: Phaser.Math.Between(-240, -60),
          gravity: 540,
          radius: 14,
          nearMissed: false,
        });
      }

      // 2) 플레이어 방향 파편 (회피 시간 확보를 위해 오프셋 적용)
      const aimed = this.add.sprite(originX, originY, 'lava_shard').setScale(1.3);
      const aimOffset = Phaser.Math.Between(-100, 100);
      const dx = (this.dino.x + aimOffset) - originX;
      const dy = (GROUND_Y - 40) - originY;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 430;
      this.hazards.push({
        sprite: aimed,
        type: 'shard',
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        gravity: 115,
        radius: 17,
        nearMissed: false,
      });
    }

    clearAllHazards() {
      this.hazards.forEach((h) => h.sprite && h.sprite.destroy());
      this.hazards = [];
      this.lavaPillars.forEach((l) => l.rect && l.rect.destroy());
      this.lavaPillars = [];
    }

    triggerGameOver() {
      if (this.state === 'GAMEOVER') return;
      this.state = 'GAMEOVER';
      sfx.gameOver();
      vibrate(140);
      this.cameras.main.shake(300, 0.015);
      this.dino.stop();
      this.dino.setTint(0xff6b6b);

      const finalTime = Number(this.elapsed.toFixed(1));
      const finalScore = Math.floor(this.score);
      let isNewRecord = false;
      if (finalScore > store.bestScore) {
        store.bestScore = finalScore;
        isNewRecord = true;
      }
      if (finalTime > store.bestTime) {
        store.bestTime = finalTime;
        isNewRecord = true;
      }
      saveData(store);

      this.time.delayedCall(450, () => {
        this.scene.start('GameOverScene', {
          finalTime,
          finalScore,
          nearMissCount: this.nearMissCount,
          isNewRecord,
        });
      });
    }

    update(_, deltaMs) {
      if (this.isPausedByApp || this.state !== 'PLAYING') return;
      const dt = Math.min(deltaMs / 1000, 0.05);
      this.elapsed += dt;
      this.score += dt * 10;

      const diff = this.getDifficulty();

      // 배경 패럴랙스 이동
      this.bgSky.tilePositionX += 14 * diff.bgSpeedMult * dt;
      this.bgFar.tilePositionX += 38 * diff.bgSpeedMult * dt;
      this.bgMid.tilePositionX += 105 * diff.bgSpeedMult * dt;
      this.bgGround.tilePositionX += 240 * diff.bgSpeedMult * dt;

      // 공룡 이동 (자연스러운 가속·감속)
      const dx = this.targetX - this.dino.x;
      const desiredVx = Math.abs(dx) > 4 ? Phaser.Math.Clamp(dx * 11, -diff.dinoSpeed, diff.dinoSpeed) : 0;
      this.velocityX = Phaser.Math.Linear(this.velocityX, desiredVx, Math.min(1, dt * 15));
      this.dino.x = Phaser.Math.Clamp(this.dino.x + this.velocityX * dt, 58, WIDTH - 58);

      if (Math.abs(this.velocityX) > 12) {
        this.dino.setFlipX(this.velocityX < 0);
      }
      this.dino.anims.timeScale = Phaser.Math.Clamp(diff.bgSpeedMult, 1, 2.2);

      // HUD 갱신
      this.timeText.setText(`TIME ${this.elapsed.toFixed(1)}s`);
      this.scoreText.setText(`SCORE ${Math.floor(this.score)}`);

      // 운석 스폰 (대폭 강화된 물량: 단일/더블/트리플)
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = diff.spawnInterval;
        const isLarge = Math.random() < diff.largeChance;
        this.spawnMeteor(isLarge);

        if (Math.random() < diff.multiChance) {
          this.time.delayedCall(90, () => {
            if (this.state === 'PLAYING') this.spawnMeteor(false);
          });
        }
        if (Math.random() < diff.tripleChance) {
          this.time.delayedCall(170, () => {
            if (this.state === 'PLAYING') this.spawnMeteor(false);
          });
        }
      }

      // 용암 분출 (35초 이후 제어된 랜덤)
      if (this.elapsed >= 35) {
        this.lavaCooldown -= dt;
        if (this.lavaCooldown <= 0) {
          this.triggerLavaEruption();
          this.lavaCooldown = Phaser.Math.FloatBetween(4.5, 8.5);
        }
      }

      // 화산 폭발 (55초 이후 제어된 랜덤)
      if (this.elapsed >= 55) {
        this.volcanoCooldown -= dt;
        if (this.volcanoCooldown <= 0) {
          this.triggerVolcanoEruption();
          this.volcanoCooldown = Phaser.Math.FloatBetween(7.0, 12.0);
        }
      }

      // 충돌 및 근접 회피 판정
      const dinoR = 24;
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const h = this.hazards[i];
        if (h.gravity) h.vy += h.gravity * dt;
        h.sprite.x += h.vx * dt;
        h.sprite.y += h.vy * dt;
        h.sprite.rotation += dt * (h.type === 'shard' ? 4 : 1.5);

        const dist = Phaser.Math.Distance.Between(this.dino.x, this.dino.y, h.sprite.x, h.sprite.y);
        if (dist < dinoR + h.radius) {
          this.triggerGameOver();
          return;
        }
        if (!h.nearMissed && dist < dinoR + h.radius + 46 && h.sprite.y > this.dino.y - 30) {
          h.nearMissed = true;
          this.nearMissCount += 1;
          this.score += 25;
          sfx.nearMiss();
        }

        if (h.sprite.y >= GROUND_Y + 20 || h.sprite.x < -120 || h.sprite.x > WIDTH + 120) {
          if (h.type === 'large' && h.sprite.y >= GROUND_Y) {
            sfx.meteorHit();
            this.cameras.main.shake(180, 0.008);
          }
          h.sprite.destroy();
          this.hazards.splice(i, 1);
        }
      }

      for (const l of this.lavaPillars) {
        if (!l.active) continue;
        const halfW = l.width / 2;
        const dxLava = Math.abs(this.dino.x - l.x);
        if (dxLava < halfW + dinoR - 6) {
          this.triggerGameOver();
          return;
        }
        if (!l.nearMissed && dxLava < halfW + dinoR + 36) {
          l.nearMissed = true;
          this.nearMissCount += 1;
          this.score += 30;
          sfx.nearMiss();
        }
      }
    }
  }

  class GameOverScene extends Phaser.Scene {
    constructor() { super('GameOverScene'); }

    create(data) {
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_sky');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_far');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_mid');
      this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'bg_ground');
      this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.62);

      this.add.text(WIDTH / 2, 115, 'GAME OVER', {
        fontSize: '74px',
        fontStyle: 'bold',
        color: '#ff8a80',
        stroke: '#2b120a',
        strokeThickness: 12,
      }).setOrigin(0.5);

      if (data.isNewRecord) {
        this.add.text(WIDTH / 2, 185, '★ NEW RECORD! ★', {
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ffd54f',
          stroke: '#2b120a',
          strokeThickness: 6,
        }).setOrigin(0.5);
      }

      const lines = [
        `생존 시간: ${data.finalTime.toFixed(1)}s`,
        `최종 점수: ${data.finalScore}`,
        `근접 회피: ${data.nearMissCount}회`,
        `최고 기록: ${store.bestTime.toFixed(1)}s / ${Math.floor(store.bestScore)}점`,
      ];
      this.add.text(WIDTH / 2, 300, lines.join('\n'), {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#fff8e1',
        align: 'center',
        lineSpacing: 12,
        stroke: '#2b120a',
        strokeThickness: 6,
      }).setOrigin(0.5);

      createButton(this, WIDTH / 2, 470, 380, 102, 'RETRY', 0x4caf50, '#ffffff', 46, () => {
        this.scene.start('GameScene');
      });

      createButton(this, WIDTH / 2, 590, 260, 70, 'MAIN MENU', 0x607d8b, '#ffffff', 28, () => {
        this.scene.start('MainMenu');
      });
    }
  }

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: WIDTH,
    height: HEIGHT,
    scale: {
      mode: Phaser.Scale.ENVELOP,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    backgroundColor: '#1a0f0d',
    scene: [SplashScene, MainMenuScene, SettingsScene, GameScene, GameOverScene],
  });
})();
