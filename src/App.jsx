import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';

const WIDTH = 900;
const HEIGHT = 560;
const PLAYER_Y = 470;

function makePlayer() {
  return { x: WIDTH / 2, y: PLAYER_Y, radius: 20, speed: 360, cooldown: 0 };
}

function App() {
  const canvasRef = useRef(null);
  const keysRef = useRef(new Set());
  const gameRef = useRef({
    player: makePlayer(),
    shots: [],
    enemies: [],
    particles: [],
    score: 0,
    lives: 3,
    level: 1,
    spawnTimer: 0,
    running: false,
    over: false,
    paused: false,
  });
  const [status, setStatus] = useState({
    score: 0,
    lives: 3,
    level: 1,
    running: false,
    over: false,
    paused: false,
  });

  const syncStatus = useCallback(() => {
    const game = gameRef.current;
    setStatus({
      score: game.score,
      lives: game.lives,
      level: game.level,
      running: game.running,
      over: game.over,
      paused: game.paused,
    });
  }, []);

  const startGame = useCallback(() => {
    gameRef.current = {
      player: makePlayer(),
      shots: [],
      enemies: [],
      particles: [],
      score: 0,
      lives: 3,
      level: 1,
      spawnTimer: 0,
      running: true,
      over: false,
      paused: false,
    };
    syncStatus();
  }, [syncStatus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let animationId;
    let previous = performance.now();

    const shoot = (game) => {
      if (game.player.cooldown <= 0) {
        game.shots.push({
          x: game.player.x,
          y: game.player.y - 28,
          radius: 4,
          speed: 620,
        });
        game.player.cooldown = 0.16;
      }
    };

    const burst = (game, x, y, color, amount = 10) => {
      for (let i = 0; i < amount; i += 1) {
        const angle = (Math.PI * 2 * i) / amount;
        const speed = 60 + Math.random() * 130;
        game.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.5 + Math.random() * 0.35,
          color,
          size: 2 + Math.random() * 3,
        });
      }
    };

    const spawnEnemy = (game) => {
      const radius = 16 + Math.random() * 10;
      game.enemies.push({
        x: radius + Math.random() * (WIDTH - radius * 2),
        y: -radius,
        radius,
        speed: 70 + game.level * 12 + Math.random() * 55,
        drift: (Math.random() - 0.5) * 38,
      });
    };

    const update = (dt) => {
      const game = gameRef.current;
      if (!game.running || game.paused) return;

      const player = game.player;
      player.cooldown = Math.max(0, player.cooldown - dt);
      const left = keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA');
      const right = keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD');
      const up = keysRef.current.has('ArrowUp') || keysRef.current.has('KeyW');
      const down = keysRef.current.has('ArrowDown') || keysRef.current.has('KeyS');
      if (left) player.x -= player.speed * dt;
      if (right) player.x += player.speed * dt;
      if (up) player.y -= player.speed * dt;
      if (down) player.y += player.speed * dt;
      player.x = Math.max(player.radius, Math.min(WIDTH - player.radius, player.x));
      player.y = Math.max(HEIGHT * 0.48, Math.min(HEIGHT - player.radius - 10, player.y));

      if (keysRef.current.has('Space')) shoot(game);

      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        spawnEnemy(game);
        game.spawnTimer = Math.max(0.28, 0.86 - game.level * 0.055);
      }
      game.level = Math.min(12, 1 + Math.floor(game.score / 800));

      game.shots.forEach((shot) => {
        shot.y -= shot.speed * dt;
      });
      game.shots = game.shots.filter((shot) => shot.y > -20);

      game.enemies.forEach((enemy) => {
        enemy.y += enemy.speed * dt;
        enemy.x += enemy.drift * dt;
        if (enemy.x < enemy.radius || enemy.x > WIDTH - enemy.radius) enemy.drift *= -1;
      });

      for (let ei = game.enemies.length - 1; ei >= 0; ei -= 1) {
        const enemy = game.enemies[ei];
        let removed = false;

        for (let si = game.shots.length - 1; si >= 0; si -= 1) {
          const shot = game.shots[si];
          const dx = enemy.x - shot.x;
          const dy = enemy.y - shot.y;
          if (dx * dx + dy * dy < (enemy.radius + shot.radius) ** 2) {
            game.shots.splice(si, 1);
            game.enemies.splice(ei, 1);
            game.score += 100 + game.level * 10;
            burst(game, enemy.x, enemy.y, '#67e8f9');
            removed = true;
            break;
          }
        }
        if (removed) continue;

        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        if (dx * dx + dy * dy < (enemy.radius + player.radius) ** 2) {
          game.enemies.splice(ei, 1);
          game.lives -= 1;
          burst(game, player.x, player.y, '#fb7185', 18);
          if (game.lives <= 0) {
            game.running = false;
            game.over = true;
          }
        } else if (enemy.y - enemy.radius > HEIGHT) {
          game.enemies.splice(ei, 1);
          game.lives -= 1;
          if (game.lives <= 0) {
            game.running = false;
            game.over = true;
          }
        }
      }

      game.particles.forEach((particle) => {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 80 * dt;
        particle.life -= dt;
      });
      game.particles = game.particles.filter((particle) => particle.life > 0);
      syncStatus();
    };

    const draw = () => {
      const game = gameRef.current;
      const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      gradient.addColorStop(0, '#07152f');
      gradient.addColorStop(0.65, '#0a2350');
      gradient.addColorStop(1, '#061020');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#93c5fd';
      for (let i = 0; i < 70; i += 1) {
        const x = (i * 137.5) % WIDTH;
        const y = (i * 83.2 + performance.now() * 0.018) % HEIGHT;
        ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(103, 232, 249, 0.12)';
      ctx.lineWidth = 1;
      for (let y = 0; y < HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
      }
      for (let x = 0; x < WIDTH; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
      }

      game.shots.forEach((shot) => {
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#67e8f9';
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath();
        ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      game.enemies.forEach((enemy) => {
        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        ctx.rotate(performance.now() * 0.001);
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#38bdf8';
        ctx.fillStyle = '#2563eb';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const angle = (Math.PI * 2 * i) / 6;
          const r = i % 2 === 0 ? enemy.radius : enemy.radius * 0.72;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      game.particles.forEach((particle) => {
        ctx.globalAlpha = Math.max(0, particle.life * 1.8);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      const player = game.player;
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.shadowBlur = 22;
      ctx.shadowColor = '#22d3ee';
      ctx.fillStyle = '#dbeafe';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -27);
      ctx.lineTo(23, 20);
      ctx.lineTo(7, 15);
      ctx.lineTo(0, 24);
      ctx.lineTo(-7, 15);
      ctx.lineTo(-23, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.shadowBlur = 0;
    };

    const loop = (now) => {
      const dt = Math.min((now - previous) / 1000, 0.033);
      previous = now;
      update(dt);
      draw();
      animationId = requestAnimationFrame(loop);
    };
    animationId = requestAnimationFrame(loop);

    const down = (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      keysRef.current.add(event.code);
      if (event.code === 'KeyP') {
        const game = gameRef.current;
        if (game.running) {
          game.paused = !game.paused;
          syncStatus();
        }
      }
      if (event.code === 'Enter' && (gameRef.current.over || !gameRef.current.running)) {
        startGame();
      }
    };
    const up = (event) => keysRef.current.delete(event.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [startGame, syncStatus]);

  const togglePause = () => {
    const game = gameRef.current;
    if (game.running) {
      game.paused = !game.paused;
      syncStatus();
    }
  };

  const pointerMove = (event) => {
    if (!gameRef.current.running || gameRef.current.paused) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
    gameRef.current.player.x = Math.max(20, Math.min(WIDTH - 20, x));
  };

  const pointerDown = (event) => {
    if (!gameRef.current.running) {
      startGame();
      return;
    }
    pointerMove(event);
    keysRef.current.add('Space');
  };

  const pointerUp = () => keysRef.current.delete('Space');

  return (
    <main className="game-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section className="game-card" aria-label="Hunter Ice">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">◆</span>
            <div>
              <p>HUNTER</p>
              <strong>ICE</strong>
            </div>
          </div>
          <button className="pause-button" type="button" onClick={togglePause} disabled={!status.running}>
            {gameRef.current.paused ? '▶' : 'Ⅱ'}
            <span>{gameRef.current.paused ? 'Retomar' : 'Pausar'}</span>
          </button>
        </header>

        <div className="hud">
          <div className="hud-block">
            <span>PONTOS</span>
            <strong>{status.score.toString().padStart(6, '0')}</strong>
          </div>
          <div className="lives" aria-label={`${status.lives} vidas`}>
            {Array.from({ length: 3 }).map((_, index) => (
              <span key={index} className={index < status.lives ? 'life active' : 'life'}>♥</span>
            ))}
          </div>
          <div className="hud-block level">
            <span>NÍVEL</span>
            <strong>{status.level.toString().padStart(2, '0')}</strong>
          </div>
        </div>

        <div className="canvas-wrap">
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            onPointerMove={pointerMove}
            onPointerDown={pointerDown}
            onPointerUp={pointerUp}
            onPointerLeave={pointerUp}
            aria-label="Campo de batalha Hunter Ice"
          />
          {(!status.running || status.paused) && (
            <div className="game-overlay">
              <div className="overlay-emblem">◆</div>
              <p>{status.over ? 'MISSÃO ENCERRADA' : status.paused ? 'MISSÃO SUSPENSA' : 'OPERADOR HUNTER'}</p>
              <h1>{status.over ? 'O gelo venceu' : status.paused ? 'Pausado' : 'Caça no gelo'}</h1>
              {status.over && <span className="final-score">Pontuação final: {status.score}</span>}
              <button type="button" onClick={status.paused ? togglePause : startGame}>
                {status.over ? 'Jogar novamente' : status.paused ? 'Retomar missão' : 'Iniciar missão'}
              </button>
            </div>
          )}
        </div>

        <footer>
          <span><kbd>WASD</kbd> ou <kbd>← ↑ ↓ →</kbd> mover</span>
          <span><kbd>ESPAÇO</kbd> disparar</span>
          <span><kbd>P</kbd> pausar</span>
        </footer>
      </section>
    </main>
  );
}

export default App;
