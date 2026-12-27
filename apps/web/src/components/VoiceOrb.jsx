import React, { useEffect, useMemo, useRef, useState } from 'react';

const DISH_KEYWORDS = [
  'butter chicken',
  'chicken biryani',
  'veg biryani',
  'mutton biryani',
  'paneer tikka',
  'masala dosa',
  'chole bhature',
  'fried rice',
  'gulab jamun',
  'dal makhani',
  'pav bhaji',
  'biryani',
  'paneer',
  'dosa',
  'idli',
  'vada',
  'samosa',
  'paratha',
  'naan',
  'roti',
  'thali',
  'pulao',
  'khichdi',
  'korma',
  'tikka',
  'kebab',
  'tandoori',
  'momos',
  'momo',
  'noodles',
  'ramen',
  'pasta',
  'pizza',
  'burger',
  'sandwich',
  'wrap',
  'roll',
  'shawarma',
  'chaat',
  'puri',
  'curry',
  'dal',
  'rajma',
  'kadai',
  'manchurian',
  'lassi',
  'chai',
  'coffee',
  'shake',
  'brownie',
  'cake',
  'ice cream',
  'salad',
  'soup',
  'sushi',
  'tacos',
  'fries',
];

const SPICE_KEYWORDS = [
  'extra spicy',
  'medium spicy',
  'less spicy',
  'non spicy',
  'not spicy',
  'super hot',
  'fiery',
  'teekha',
  'tikha',
  'mirchi',
  'chilli',
  'chili',
  'peppery',
  'spicy',
  'mild',
  'medium',
  'hot',
  'tangy',
  'masala',
  'garlic',
  'schezwan',
  'bland',
  'sweet',
];

const BUDGET_REGEX = /₹\s?\d[\d,]*(?:\.\d+)?/g;
const MAX_CHIPS = 8;

const PARTICLE_TOKEN_NAMES = ['--saffron', '--mango', '--chilli', '--mint'];
const PARTICLE_FALLBACKS = ['#FF7A00', '#FFC21A', '#E8133F', '#00C48C'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseMatcher(words) {
  const sorted = [...words].sort((a, b) => b.length - a.length);
  return new RegExp(`\\b(${sorted.map(escapeRegex).join('|')})\\b`, 'gi');
}

const DISH_REGEX = buildPhraseMatcher(DISH_KEYWORDS);
const SPICE_REGEX = buildPhraseMatcher(SPICE_KEYWORDS);

/**
 * Pure visual-only extraction of dish, budget (₹\d+), and spice chips
 * from speech text. Never mutates or alters order interpretation.
 *
 * @param {string} text
 * @returns {Array<{ kind: 'dish'|'budget'|'spice', label: string, key: string }>}
 */
function extractKeywordChips(text) {
  if (!text || typeof text !== 'string') return [];

  const seen = new Set();
  const chips = [];

  const pushChip = (kind, raw) => {
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const key = `${kind}:${clean.toLowerCase()}`;
    if (seen.has(key) || chips.length >= MAX_CHIPS) return;
    seen.add(key);
    const label =
      kind === 'budget'
        ? clean.replace(/\s+/g, '')
        : clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
    chips.push({ kind, label, key });
  };

  let match;
  BUDGET_REGEX.lastIndex = 0;
  while ((match = BUDGET_REGEX.exec(text)) !== null) {
    pushChip('budget', match[0]);
  }

  DISH_REGEX.lastIndex = 0;
  while ((match = DISH_REGEX.exec(text)) !== null) {
    pushChip('dish', match[0]);
  }

  SPICE_REGEX.lastIndex = 0;
  while ((match = SPICE_REGEX.exec(text)) !== null) {
    pushChip('spice', match[0]);
  }

  return chips;
}

function readPalette(node) {
  const styles = typeof window !== 'undefined' && node ? window.getComputedStyle(node) : null;
  const pick = (name, fallback) => styles?.getPropertyValue(name)?.trim() || fallback;
  return {
    violet: pick('--violet', '#6C2BFF'),
    magenta: pick('--magenta', '#FF2E93'),
    plum: pick('--plum', '#2A0E4A'),
    paper: pick('--paper', '#FFFFFF'),
    cream: pick('--cream', '#FFF4E2'),
    ink: pick('--ink', '#1D0B33'),
    particles: PARTICLE_TOKEN_NAMES.map((name, idx) => pick(name, PARTICLE_FALLBACKS[idx])),
  };
}

/**
 * Large liquid violet-to-magenta canvas orb reacting to real microphone
 * energy via getUserMedia + AnalyserNode. Falls back cleanly to a calm
 * synthetic animation if microphone access is unavailable or conflicts
 * with SpeechRecognition.
 *
 * @param {object} props
 * @param {boolean} [props.active=false]
 * @param {boolean} [props.speaking=false]
 * @param {string} [props.transcript='']
 * @param {string} [props.interimText='']
 * @param {(err: unknown) => void} [props.onError]
 */
export function VoiceOrb({
  active = false,
  speaking = false,
  transcript = '',
  interimText = '',
  onError,
}) {
  const canvasRef = useRef(null);
  const onErrorRef = useRef(onError);
  const energyRef = useRef(0);
  const speakingRef = useRef(speaking);
  const activeRef = useRef(active);
  const particlesRef = useRef([]);
  const ripplesRef = useRef([]);
  const lastPeakRef = useRef(0);
  const micAnalyserRef = useRef(null);
  const micDataRef = useRef(null);
  const paletteRef = useRef(readPalette(null));

  const [micMode, setMicMode] = useState('idle'); // 'idle' | 'live' | 'synthetic'

  onErrorRef.current = onError;
  speakingRef.current = speaking;
  activeRef.current = active;

  const chips = useMemo(
    () => extractKeywordChips(`${transcript || ''} ${interimText || ''}`),
    [transcript, interimText]
  );

  // Manage real microphone capture independently so failures never throw or break SpeechRecognition.
  useEffect(() => {
    if (!active) {
      setMicMode('idle');
      return undefined;
    }

    let cancelled = false;
    let stream = null;
    let audioCtx = null;
    let source = null;
    let analyser = null;

    const cleanupAudio = () => {
      if (source) {
        try {
          source.disconnect();
        } catch {
          // Ignore already disconnected node.
        }
        source = null;
      }
      if (analyser) {
        try {
          analyser.disconnect();
        } catch {
          // Ignore already disconnected node.
        }
        analyser = null;
      }
      if (stream) {
        try {
          stream.getTracks().forEach((track) => track.stop());
        } catch {
          // Ignore track stop errors.
        }
        stream = null;
      }
      if (audioCtx) {
        try {
          if (audioCtx.state !== 'closed') {
            audioCtx.close().catch(() => {});
          }
        } catch {
          // Ignore close errors.
        }
        audioCtx = null;
      }
      micAnalyserRef.current = null;
      micDataRef.current = null;
    };

    const startMic = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (!cancelled) {
          setMicMode('synthetic');
          onErrorRef.current?.(new Error('Microphone visualization unavailable'));
        }
        return;
      }

      try {
        const obtained = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (cancelled) {
          obtained.getTracks().forEach((track) => track.stop());
          return;
        }

        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) {
          obtained.getTracks().forEach((track) => track.stop());
          setMicMode('synthetic');
          return;
        }

        stream = obtained;
        audioCtx = new AudioContextCtor();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        if (cancelled) {
          cleanupAudio();
          return;
        }

        source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);

        micAnalyserRef.current = analyser;
        micDataRef.current = new Uint8Array(analyser.frequencyBinCount);
        setMicMode('live');
      } catch (err) {
        cleanupAudio();
        if (!cancelled) {
          setMicMode('synthetic');
          onErrorRef.current?.(err);
        }
      }
    };

    startMic();

    return () => {
      cancelled = true;
      cleanupAudio();
    };
  }, [active]);

  // Liquid orb canvas render loop with reduced-motion support.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    paletteRef.current = readPalette(canvas);

    const motionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = Boolean(motionQuery?.matches);

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paletteRef.current = readPalette(canvas);
    };

    const spawnBurst = (cx, cy, baseRadius, count, boost) => {
      const colors = paletteRef.current.particles;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (1.1 + Math.random() * 2.2) * (0.75 + boost);
        particlesRef.current.push({
          x: cx + Math.cos(angle) * (baseRadius * 0.92),
          y: cy + Math.sin(angle) * (baseRadius * 0.92),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.25,
          radius: 2.2 + Math.random() * 3.2,
          life: 1,
          decay: 0.018 + Math.random() * 0.02,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      if (particlesRef.current.length > 48) {
        particlesRef.current.splice(0, particlesRef.current.length - 48);
      }
    };

    const drawBlobPath = (cx, cy, radius, t, energy, wobbleScale) => {
      const segments = 64;
      ctx.beginPath();
      for (let i = 0; i <= segments; i += 1) {
        const angle = (i / segments) * Math.PI * 2;
        const wave1 = Math.sin(angle * 3 + t * 2.2) * (0.045 + energy * 0.085);
        const wave2 = Math.cos(angle * 5 - t * 1.7) * (0.025 + energy * 0.06);
        const wave3 = Math.sin(angle * 2 + t * 1.1) * 0.022;
        const r = radius * (1 + (wave1 + wave2 + wave3) * wobbleScale);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    const drawFrame = (now) => {
      const t = now * 0.001;
      const cx = width / 2;
      const cy = height / 2;
      const minDim = Math.min(width, height);
      const pal = paletteRef.current;

      ctx.clearRect(0, 0, width, height);

      // Compute normalized energy from real mic analyser or calm synthetic wave.
      let targetEnergy = 0;
      const isLive = micAnalyserRef.current && micDataRef.current && activeRef.current;

      if (!reducedMotion) {
        if (isLive) {
          micAnalyserRef.current.getByteFrequencyData(micDataRef.current);
          const bins = micDataRef.current;
          let sum = 0;
          const sampleCount = Math.min(bins.length, 48);
          for (let i = 0; i < sampleCount; i += 1) {
            const v = bins[i] / 255;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / sampleCount);
          targetEnergy = Math.min(1, Math.max(0, (rms - 0.04) * 2.1));
        } else if (activeRef.current) {
          targetEnergy = 0.22 + 0.14 * Math.sin(t * 2.9) + 0.08 * Math.sin(t * 6.1);
        } else if (speakingRef.current) {
          targetEnergy = 0.34 + 0.2 * Math.sin(t * 4.4) + 0.1 * Math.cos(t * 7.2);
        } else {
          targetEnergy = 0.04 + 0.03 * Math.sin(t * 1.4);
        }
      }

      const smoothing = targetEnergy > energyRef.current ? 0.26 : 0.12;
      energyRef.current += (targetEnergy - energyRef.current) * smoothing;
      const energy = reducedMotion ? 0 : energyRef.current;

      // Spawn ripples and spice-coloured particles on vocal peaks.
      if (!reducedMotion && energy > 0.32 && now - lastPeakRef.current > 240) {
        lastPeakRef.current = now;
        ripplesRef.current.push({
          radius: minDim * 0.27,
          alpha: 0.55,
          speed: 1.45 + energy * 1.8,
        });
        if (ripplesRef.current.length > 5) ripplesRef.current.shift();
        spawnBurst(cx, cy, minDim * 0.28, activeRef.current ? 6 : 4, energy);
      }

      const breathe = reducedMotion ? 1 : 1 + Math.sin(t * 1.8) * 0.03;
      const baseRadius = minDim * (activeRef.current ? 0.295 : 0.27) * (breathe + energy * 0.16);

      // Soft ambient glow ring.
      const glowRadius = baseRadius * (1.58 + energy * 0.28);
      const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.4, cx, cy, glowRadius);
      glow.addColorStop(0, speakingRef.current ? 'rgba(255, 46, 147, 0.42)' : 'rgba(108, 43, 255, 0.36)');
      glow.addColorStop(0.55, 'rgba(255, 46, 147, 0.14)');
      glow.addColorStop(1, 'rgba(255, 46, 147, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding speech ripples.
      for (let i = ripplesRef.current.length - 1; i >= 0; i -= 1) {
        const rip = ripplesRef.current[i];
        rip.radius += rip.speed;
        rip.alpha -= 0.015;
        if (rip.alpha <= 0) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rip.alpha;
        ctx.strokeStyle = i % 2 === 0 ? pal.magenta : pal.violet;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rip.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer liquid halo layer.
      ctx.save();
      ctx.globalAlpha = 0.28 + energy * 0.22;
      drawBlobPath(cx, cy, baseRadius * 1.14, t * 0.85, energy, reducedMotion ? 0 : 1.1);
      const haloGrad = ctx.createLinearGradient(cx - baseRadius, cy - baseRadius, cx + baseRadius, cy + baseRadius);
      haloGrad.addColorStop(0, pal.magenta);
      haloGrad.addColorStop(1, pal.violet);
      ctx.fillStyle = haloGrad;
      ctx.fill();
      ctx.restore();

      // Primary liquid orb body.
      drawBlobPath(cx, cy, baseRadius, t, energy, reducedMotion ? 0 : 1);
      const bodyGrad = ctx.createLinearGradient(
        cx - baseRadius * 0.9,
        cy - baseRadius * 0.9,
        cx + baseRadius * 0.9,
        cy + baseRadius * 0.9
      );
      if (speakingRef.current) {
        bodyGrad.addColorStop(0, pal.magenta);
        bodyGrad.addColorStop(0.55, pal.violet);
        bodyGrad.addColorStop(1, pal.plum);
      } else {
        bodyGrad.addColorStop(0, pal.violet);
        bodyGrad.addColorStop(0.62, pal.magenta);
        bodyGrad.addColorStop(1, pal.plum);
      }
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Crisp specular liquid sheen inside orb.
      ctx.save();
      ctx.clip();
      const sheen = ctx.createRadialGradient(
        cx - baseRadius * 0.28,
        cy - baseRadius * 0.32,
        baseRadius * 0.05,
        cx - baseRadius * 0.2,
        cy - baseRadius * 0.22,
        baseRadius * 0.95
      );
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
      sheen.addColorStop(0.35, 'rgba(255, 244, 226, 0.16)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(cx - baseRadius * 1.4, cy - baseRadius * 1.4, baseRadius * 2.8, baseRadius * 2.8);

      // Subtle inner swirl ribbon.
      ctx.globalAlpha = 0.24 + energy * 0.24;
      drawBlobPath(
        cx + Math.cos(t * 1.2) * (baseRadius * 0.1),
        cy + Math.sin(t * 1.5) * (baseRadius * 0.1),
        baseRadius * 0.58,
        -t * 1.4,
        energy * 0.9,
        reducedMotion ? 0 : 1.2
      );
      ctx.fillStyle = pal.cream;
      ctx.fill();
      ctx.restore();

      // Spice-coloured peak particles.
      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.life -= p.decay;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.5 + p.life * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now) => {
      drawFrame(now);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleMotionChange = (event) => {
      reducedMotion = event.matches;
      stopLoop();
      if (reducedMotion) {
        particlesRef.current = [];
        ripplesRef.current = [];
        drawFrame(performance.now());
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        resize();
        if (reducedMotion) drawFrame(performance.now());
      });
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    if (motionQuery) {
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', handleMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(handleMotionChange);
    }

    drawFrame(performance.now());
    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      stopLoop();
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', resize);
      }
      if (motionQuery) {
        if (motionQuery.removeEventListener) motionQuery.removeEventListener('change', handleMotionChange);
        else if (motionQuery.removeListener) motionQuery.removeListener(handleMotionChange);
      }
      particlesRef.current = [];
      ripplesRef.current = [];
    };
  }, [active, speaking]);

  const statusText = active
    ? micMode === 'live'
      ? 'Listening live…'
      : 'Listening…'
    : speaking
      ? 'Genie speaking…'
      : 'Tap mic to speak';

  const hasText = Boolean((transcript && transcript.trim()) || (interimText && interimText.trim()));

  return (
    <div
      className={[
        'tg-voice-orb-stage',
        active ? 'is-active' : '',
        speaking ? 'is-speaking' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="tg-voice-orb-frame" aria-hidden="true">
        <div className="tg-voice-orb-ring" />
        <canvas ref={canvasRef} className="tg-voice-orb-canvas" />
      </div>

      <p className="tg-voice-orb-status" aria-live="polite">
        <span className="tg-voice-orb-dot" aria-hidden="true" />
        {statusText}
      </p>

      {hasText && (
        <p className="tg-voice-transcript" aria-live="polite">
          {transcript ? <span className="tg-voice-final">{transcript}</span> : null}
          {transcript && interimText ? ' ' : null}
          {interimText ? <span className="tg-voice-interim">{interimText}</span> : null}
        </p>
      )}

      {chips.length > 0 && (
        <div className="tg-voice-chips" aria-label="Detected order cues">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className={`tg-voice-chip tg-voice-chip--${chip.kind}`}
            >
              {chip.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default VoiceOrb;
