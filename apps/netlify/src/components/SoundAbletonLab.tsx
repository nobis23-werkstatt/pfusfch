import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, Disc3, ExternalLink, Sliders } from "lucide-react";

interface LabTrack {
  id: string;
  artist: string;
  title: string;
  bpm: string;
  key: string;
  style: string;
  duration: string;
  mode: "synth170" | "mp3";
  audioSrc?: string;
  externalUrl: string;
}

const LAB_TRACKS: LabTrack[] = [
  {
    id: "rache-der-fraktale",
    artist: "NOBIS23",
    title: "Die Rache der Fraktale (Live 170 Acid Engine)",
    bpm: "170 BPM",
    key: "h-Moll",
    style: "Acid Techno / Offbeat Bass",
    duration: "LIVE LOOP",
    mode: "synth170",
    externalUrl: "https://soundcloud.com/nobis23/fraktalrache",
  },
  {
    id: "fractals-in-the-sky",
    artist: "NOBIS23 · Mind Shift",
    title: "Fractals In The Sky",
    bpm: "165 BPM",
    key: "d-Moll",
    style: "Hypnotic Acid / Spoken Fraktal",
    duration: "6:18",
    mode: "mp3",
    audioSrc: "/audio/songs/fractals-in-the-sky.mp3",
    externalUrl: "https://soundcloud.com/nobis23",
  },
  {
    id: "humanoids-next-lvl",
    artist: "NOBIS23",
    title: "Humanoids Next LvL",
    bpm: "164 BPM",
    key: "h-Moll",
    style: "Driving Tekno / Heartbeat Sub",
    duration: "6:09",
    mode: "mp3",
    audioSrc: "/audio/songs/humanoids-next-lvl.mp3",
    externalUrl: "https://soundcloud.com/nobis23",
  },
  {
    id: "enlightenment",
    artist: "Mental Shift",
    title: "Enlightenment (Sub-Octave 303)",
    bpm: "163 BPM",
    key: "h-Moll",
    style: "Deep Acid / DnB-Edge",
    duration: "6:11",
    mode: "mp3",
    audioSrc: "/audio/songs/enlightenment.mp3",
    externalUrl: "https://soundcloud.com/mentalshift23",
  },
  {
    id: "die-stille-danach",
    artist: "Mental Shift · NOBIS23",
    title: "Die Stille danach",
    bpm: "162 BPM",
    key: "d-Moll",
    style: "Atmospheric Melodic Tekno",
    duration: "6:25",
    mode: "mp3",
    audioSrc: "/audio/songs/die-stille-danach.mp3",
    externalUrl: "https://soundcloud.com/mentalshift23",
  },
];

const ONE_SHOT_PADS = [
  { id: "acid", label: "303 · Acid Morgenlicht", src: "/audio/shift23/preset_AcidMorgenlicht.mp3" },
  { id: "walze", label: "Kick + Offbeat Walze", src: "/audio/shift23/kombi_Kick_FetteKick_Walze.mp3" },
  { id: "roar", label: "Reese / Roar Bass", src: "/audio/shift23/roar.mp3" },
  { id: "riser", label: "FX · Riser + Impact", src: "/audio/fx/fx_riser_mit_impact.mp3" },
];

interface SoundAbletonLabProps {
  vaultSlot?: React.ReactNode;
}

export const SoundAbletonLab: React.FC<SoundAbletonLabProps> = ({ vaultSlot }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cutoffHz, setCutoffHz] = useState(920);
  const [resonance, setResonance] = useState(11);
  const [spotifyUnlocked, setSpotifyUnlocked] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cutoffRef = useRef(cutoffHz);
  const resRef = useRef(resonance);

  useEffect(() => {
    cutoffRef.current = cutoffHz;
  }, [cutoffHz]);

  useEffect(() => {
    resRef.current = resonance;
  }, [resonance]);

  const stopSynth = () => {
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  };

  const stopAll = () => {
    stopSynth();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      stopSynth();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const start170AcidEngine = () => {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    // 170 BPM 16th-note Acid Fractal pattern in B minor (B1, D2, F#2, A2, B2, C3)
    const stepMs = (60 / 170 / 4) * 1000;
    const notesHz = [
      61.74, 61.74, 123.47, 61.74,
      73.42, 92.5, 123.47, 110.0,
      61.74, 146.83, 123.47, 92.5,
      130.81, 123.47, 92.5, 73.42,
    ];
    let step = 0;

    stopSynth();
    synthTimerRef.current = window.setInterval(() => {
      const now = ctx.currentTime;

      // Kick on 4-on-the-floor + DnB ghost syncopation on step 10
      if (step % 4 === 0 || step === 10) {
        const kickOsc = ctx.createOscillator();
        const kickGain = ctx.createGain();
        kickOsc.type = "sine";
        kickOsc.frequency.setValueAtTime(148, now);
        kickOsc.frequency.exponentialRampToValueAtTime(43, now + 0.11);
        kickGain.gain.setValueAtTime(step === 10 ? 0.24 : 0.42, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        kickOsc.connect(kickGain).connect(ctx.destination);
        kickOsc.start(now);
        kickOsc.stop(now + 0.19);
      }

      // Crisp 170 BPM Offbeat Hat
      if (step % 4 === 2) {
        const bufSize = Math.floor(ctx.sampleRate * 0.045);
        const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 6800;
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0.11, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        noise.connect(hp).connect(hGain).connect(ctx.destination);
        noise.start(now);
      }

      // 303 Acid Saw/Square Line
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const accent = step % 3 === 0 ? 1.55 : 1.0;

      osc.type = step % 2 === 0 ? "sawtooth" : "square";
      osc.frequency.setValueAtTime(notesHz[step % notesHz.length], now);

      filter.type = "lowpass";
      filter.Q.setValueAtTime(resRef.current, now);
      filter.frequency.setValueAtTime(cutoffRef.current * accent, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.085);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);

      setProgress(((step % 16) / 15) * 100);
      step = (step + 1) % 16;
    }, stepMs);
  };

  const toggleTrack = (track: LabTrack) => {
    if (activeId === track.id && isPlaying) {
      stopAll();
      return;
    }

    stopAll();
    setActiveId(track.id);

    if (track.mode === "synth170") {
      start170AcidEngine();
      setIsPlaying(true);
      return;
    }

    if (audioRef.current && track.audioSrc) {
      if (audioRef.current.src !== window.location.origin + track.audioSrc) {
        audioRef.current.src = track.audioSrc;
      }
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const triggerOneShot = (id: string, src: string) => {
    stopAll();
    setActiveId(id);
    if (audioRef.current) {
      audioRef.current.src = src;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>, track: LabTrack) => {
    if (track.mode !== "mp3" || activeId !== track.id || !audioRef.current || !audioRef.current.duration) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audioRef.current.currentTime = ratio * audioRef.current.duration;
  };

  return (
    <div>
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={() => {
          const el = audioRef.current;
          if (el && el.duration) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(0);
        }}
      />

      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Left: Embedded 170 BPM Acid / DnB & Studio Master Player */}
        <div className="player-shell">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div>
              <div className="kicker-line">
                <Disc3 size={14} />
                <span>NOBIS23 · MIND SHIFT · MENTAL SHIFT</span>
              </div>
              <h3 className="font-display" style={{ fontSize: "1.65rem", marginTop: 4 }}>
                170 BPM Acid Techno &amp; DnB Deck
              </h3>
            </div>
            <span className="badge-chip acid">
              <Volume2 size={12} /> 100% EIGENE SYNTHESE
            </span>
          </div>

          {/* Live 303 Macro Strip for "Die Rache der Fraktale" */}
          <div
            style={{
              background: "var(--panel)",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius-sm)",
              padding: "12px 14px",
              marginBottom: 16,
            }}
          >
            <div
              className="font-mono"
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.7rem",
                color: "var(--acid)",
                marginBottom: 8,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Sliders size={12} /> LIVE 303-FILTER (FÜR TRACK 01: DIE RACHE DER FRAKTALE)
              </span>
              <span>{cutoffHz} HZ · Q {resonance}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                Cutoff ({cutoffHz} Hz)
                <input
                  type="range"
                  className="range-input"
                  min={260}
                  max={2800}
                  step={20}
                  value={cutoffHz}
                  onChange={(e) => setCutoffHz(Number(e.target.value))}
                />
              </label>
              <label style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                Resonance ({resonance})
                <input
                  type="range"
                  className="range-input"
                  min={2}
                  max={22}
                  step={1}
                  value={resonance}
                  onChange={(e) => setResonance(Number(e.target.value))}
                />
              </label>
            </div>
          </div>

          {/* Tracklist */}
          <div>
            {LAB_TRACKS.map((track, idx) => {
              const active = activeId === track.id && isPlaying;
              return (
                <div key={track.id} className={`track-row ${active ? "active" : ""}`}>
                  <button
                    type="button"
                    className="play-circle"
                    aria-label={`${track.title} ${active ? "pausieren" : "abspielen"}`}
                    onClick={() => toggleTrack(track)}
                  >
                    {active ? <Pause size={16} /> : <Play size={16} />}
                  </button>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="font-mono" style={{ fontSize: "0.68rem", color: "var(--dim)" }}>
                        0{idx + 1}
                      </span>
                      <strong style={{ fontSize: "0.96rem" }}>{track.title}</strong>
                    </div>
                    <div className="font-mono" style={{ fontSize: "0.71rem", color: "var(--muted)", marginTop: 2 }}>
                      {track.artist} · {track.bpm} · {track.key} · {track.style}
                    </div>
                    {activeId === track.id && (
                      <div
                        className="progress-rail"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(progress)}
                        onClick={(e) => handleSeek(e, track)}
                      >
                        <div className="progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                    <span className="font-mono" style={{ fontSize: "0.7rem", color: active ? "var(--acid)" : "var(--dim)" }}>
                      {track.duration}
                    </span>
                    <a
                      href={track.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono"
                      style={{ fontSize: "0.66rem", color: "var(--cyan)", display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      SC <ExternalLink size={10} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* One-Shot Synth & FX Pads */}
          <div style={{ marginTop: 18 }}>
            <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--muted)", marginBottom: 8 }}>
              SHIFT23 &amp; FX RACK ONE-SHOT TRIGGERS:
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
              {ONE_SHOT_PADS.map((pad) => {
                const padActive = activeId === pad.id && isPlaying;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    className={`btn-ghost ${padActive ? "active" : ""}`}
                    style={{ justifyContent: "flex-start" }}
                    onClick={() => triggerOneShot(pad.id, pad.src)}
                  >
                    <span>{padActive ? "❚❚" : "▶"}</span>
                    <span>{pad.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Two-Click Privacy Spotify Gate */}
          <div
            style={{
              marginTop: 18,
              padding: 14,
              border: "1px solid var(--line)",
              borderRadius: "var(--radius-sm)",
              background: "#050608",
            }}
          >
            {!spotifyUnlocked ? (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--text)" }}>
                    SPOTIFY EP STREAM: MENTALSHIFT23 — FREI WIE DAS MORGENLICHT
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--dim)" }}>
                    2-Klick-Schutz: Lädt open.spotify.com erst nach Bestätigung.
                  </div>
                </div>
                <button type="button" className="btn-outline" onClick={() => setSpotifyUnlocked(true)}>
                  Spotify laden ▶
                </button>
              </div>
            ) : (
              <iframe
                title="Spotify Player: MentalShift23 – Frei wie das Morgenlicht"
                src="https://open.spotify.com/embed/album/29pcqq0WX0p4ekHx7AtFwo?utm_source=generator&theme=0"
                width="100%"
                height="152"
                style={{ border: 0, borderRadius: 8 }}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              />
            )}
          </div>
        </div>

        {/* Right: Ableton Racks, Sample Packs & Digital Vault Slot */}
        <div>
          {vaultSlot ? (
            vaultSlot
          ) : (
            <div className="w-card featured">
              <span className="badge-chip acid">ABLETON LIVE 12 · RACKS &amp; SAMPLE-VAULT</span>
              <h3 className="font-display" style={{ fontSize: "1.9rem" }}>
                Werkstatt Racks, VST3 &amp; Studio-Rezepte
              </h3>
              <p style={{ color: "var(--muted)", fontSize: "0.94rem" }}>
                Direkt aus denselben Sessions wie „Die Rache der Fraktale“ und „Yuga I“:
                phasenstabile 170-BPM-Offbeat-Basslines, Acid-Makro-Racks, SHIFT23 VST3 und 15
                kompakte Kitchen-Handbücher.
              </p>
              <ul className="check-list">
                <li>
                  <span className="check-bullet">[+]</span>
                  <span>170 BPM Acid &amp; Offbeat Bassline Rack (Ableton Live 12 .adg, 8 Performance-Makros)</span>
                </li>
                <li>
                  <span className="check-bullet">[+]</span>
                  <span>SHIFT23 &amp; SHIFT23 FX VST3 Synthesizer (108 Presets, 4-Pol-Dioden-Ladder)</span>
                </li>
                <li>
                  <span className="check-bullet">[+]</span>
                  <span>15 Kitchen-Bücher (Mix, Mastering, Sound Design, Ableton &amp; Linux Studio)</span>
                </li>
              </ul>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                <a href="/plugins" className="btn-acid">
                  SHIFT23 VST3 ansehen →
                </a>
                <a href="/kitchen-buecher" className="btn-outline">
                  15 Kitchen-Bücher →
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
