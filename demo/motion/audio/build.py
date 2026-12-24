"""영상의 소리(나레이션, 배경 음악, 효과음)를 만들어 soundtrack.m4a로 저장한다.

    pip install numpy supertonic    # ffmpeg도 필요. 처음 실행할 때 음성 모델(약 400MB)을 받는다
    python demo/motion/audio/build.py

문구와 시각은 cues.py에서 고친다. 영상에 합치는 일은 demo/motion/render.py가 한다.
"""

import hashlib
import json
import re
import subprocess
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from supertonic import TTS

import synth
from cues import DURATION, ENDING, FAILURE, START, TIMELINE, Line, effects, narration

HERE = Path(__file__).resolve().parent
OUTPUT = HERE / "soundtrack.m4a"
CACHE = HERE / ".cache"  # 한 번 만든 문장은 다시 만들지 않는다
WORKERS = 4
VOICE, STEPS = "F1", 12
SPEEDS = (1.0, 1.05, 1.1, 1.15, 1.2, 1.25)  # 자리에 맞는 가장 느린 속도를 쓴다
VOICE_RMS = 0.1
MUSIC_GAIN, DUCKED = 0.75, 0.42  # 말하는 동안 음악은 DUCKED배로 줄인다
LOUDNESS, PEAK = -16, -1.5  # LUFS, dBTP


def trim(sound: np.ndarray) -> np.ndarray:
    loud = np.flatnonzero(np.abs(sound) > 0.01 * np.abs(sound).max())
    first, last = max(loud[0] - 400, 0), min(loud[-1] + 3000, len(sound))
    return sound[first:last] * synth.fade(last - first, 0.005, 0.04)


def synthesize(tts: TTS, style, text: str, speed: float) -> np.ndarray:
    name = hashlib.sha256(f"{VOICE}|{STEPS}|{speed}|{text}".encode()).hexdigest()[:16]
    path = CACHE / f"{name}.npy"
    if path.exists():
        return np.load(path)
    wav, _ = tts.synthesize(text=text, voice_style=style, total_steps=STEPS, speed=speed, lang="ko")
    sound = trim(np.asarray(wav, dtype=float).squeeze())
    CACHE.mkdir(exist_ok=True)
    np.save(path, sound)
    return sound


def speak(tts: TTS, style, line: Line) -> np.ndarray:
    for speed in SPEEDS:
        sound = synthesize(tts, style, line.text, speed)
        length = len(sound) / synth.RATE
        if line.start + length <= line.end:
            print(f"{line.start:5.1f}초 {length:4.1f}/{line.end - line.start:4.1f}초 x{speed} {line.text}")
            return sound * VOICE_RMS / np.sqrt(np.mean(sound**2))
    raise ValueError(f"{line.end - line.start:.1f}초 안에 말할 수 없습니다: {line.text}")


def voice_track() -> np.ndarray:
    tts = TTS(auto_download=True)
    if tts.sample_rate != synth.RATE:
        raise ValueError(f"음성 표본율이 다릅니다: {tts.sample_rate}")
    style = tts.get_voice_style(voice_name=VOICE)
    track = np.zeros((2, int(DURATION * synth.RATE)))
    lines = narration()
    with ThreadPoolExecutor(WORKERS) as pool:
        sounds = list(pool.map(lambda line: speak(tts, style, line), lines))
    for line, sound in zip(lines, sounds, strict=True):
        synth.mix_at(track, sound, line.start, np.sqrt(2))
    return track


def effect_track() -> np.ndarray:
    sounds = {
        "pop": synth.pop(), "tick": synth.pop(88), "thud": synth.thud(), "deny": synth.deny(),
        "whoosh": synth.whoosh(), "whoosh_long": synth.whoosh(1.9, 250, 3200), "roll": synth.whoosh(0.4, 600, 4200),
        "arrive": synth.bell((78, 85)), "success": synth.bell((74, 78, 81)), "finale": synth.bell((74, 78, 81, 86), 0.1, 3.5),
        **{f"stack{i}": synth.thud(45) + 0.35 * np.pad(synth.pop(note), (0, len(synth.thud()) - len(synth.pop())))
           for i, note in enumerate((74, 76, 78, 81, 83, 86, 90))},
        **{f"check{i}": synth.bell((note,)) for i, note in enumerate((74, 78, 81, 83, 86))},
    }
    track = np.zeros((2, int(DURATION * synth.RATE)))
    for i, effect in enumerate(effects()):
        sound = synth.key(i) if effect.name == "key" else sounds[effect.name]
        synth.mix_at(track, sound, effect.at, effect.gain, effect.pan)
    return synth.reverb(track, 0.9, 0.16)


def duck(voice: np.ndarray) -> np.ndarray:
    """말이 있는 곳에서 부드럽게 내려가는 음악 크기."""
    is_speaking = (np.abs(voice[0]) > 0.01).astype(float)
    window = int(0.5 * synth.RATE)
    sums = np.cumsum(np.pad(is_speaking, (window, window)))
    amount = np.clip((sums[2 * window:] - sums[:-2 * window]) / (0.2 * window), 0, 1)
    smooth = np.convolve(amount[::100], np.ones(132) / 132, mode="same")  # 약 0.3초
    curve = np.interp(np.arange(voice.shape[1]), np.arange(len(smooth)) * 100, smooth)
    return 1 - (1 - DUCKED) * curve


def save(track: np.ndarray) -> None:
    with tempfile.TemporaryDirectory() as temp:
        raw = Path(temp) / "mix.wav"
        with wave.open(str(raw), "wb") as file:
            file.setnchannels(2)
            file.setsampwidth(2)
            file.setframerate(synth.RATE)
            file.writeframes((track.T / np.abs(track).max() * 0.9 * 32767).astype("<i2").tobytes())
        target = f"loudnorm=I={LOUDNESS}:TP={PEAK}:LRA=11"
        report = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", f"{target}:print_format=json", "-f", "null", "-"],
                                check=True, capture_output=True, text=True).stderr
        m = json.loads(re.search(r"\{[^{}]+\}", report)[0])
        measured = (f"measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
                    f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"{target}:{measured}", "-ar", "48000",
                        "-c:a", "aac", "-b:a", "160k", "-metadata", f"comment={TIMELINE}", str(OUTPUT)], check=True)


def main() -> None:
    voice = voice_track()
    score = synth.music(DURATION, START[0], [(FAILURE + 1.6, START[5])], ENDING)
    save(voice + score * MUSIC_GAIN * duck(voice) + effect_track())
    print(OUTPUT)


if __name__ == "__main__":
    main()
