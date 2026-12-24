"""배경 음악과 효과음을 계산으로 만든다. 외부 음원을 쓰지 않으므로 저작권 표시가 필요 없다."""

import numpy as np

RATE = 44100
MUSIC_BARS = 36  # 음악이 시작해서 마지막 화음에 닿을 때까지의 마디 수
# Bm - G - D - A. 두 마디마다 바뀐다. 값은 MIDI 음 번호
CHORDS = [(47, 59, 62, 66, 69), (43, 59, 62, 67, 71), (50, 57, 62, 66, 69), (45, 57, 61, 64, 69)]
FINAL_CHORD = (38, 50, 57, 62, 66, 69, 74)
ARPEGGIO = (1, 3, 2, 4, 3, 2, 4, 3)


def pitch(note: float) -> float:
    return 440 * 2 ** ((note - 69) / 12)


def times(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * RATE)) / RATE


def fft_size(length: int) -> int:
    """2의 거듭제곱으로 맞춘다. 길이가 소수에 가까우면 FFT가 매우 느려진다."""
    return 2 ** int(np.ceil(np.log2(length)))


def lowpass(signal: np.ndarray, cutoff: float) -> np.ndarray:
    """주파수 영역에서 부드럽게 깎는다."""
    size = fft_size(len(signal))
    freqs = np.fft.rfftfreq(size, 1 / RATE)
    return np.fft.irfft(np.fft.rfft(signal, size) / (1 + (freqs / cutoff) ** 4), size)[:len(signal)]


def highpass(signal: np.ndarray, cutoff: float) -> np.ndarray:
    return signal - lowpass(signal, cutoff)


def fade(length: int, attack: float, release: float) -> np.ndarray:
    t = np.arange(length) / RATE
    end = length / RATE
    return np.clip(t / attack, 0, 1) * np.clip((end - t) / release, 0, 1)


def mix_at(track: np.ndarray, sound: np.ndarray, start: float, gain: float = 1, pan: float = 0) -> None:
    """track(2, n)의 start초 자리에 소리를 더한다. 큰 배열이라 제자리에서 더한다."""
    first = int(start * RATE)
    size = min(len(sound), track.shape[1] - first)
    if first < 0 or size <= 0:
        raise ValueError(f"소리의 시작이 범위를 벗어났습니다: {start}초")
    angle = (pan + 1) * np.pi / 4
    track[0, first:first + size] += sound[:size] * gain * np.cos(angle)
    track[1, first:first + size] += sound[:size] * gain * np.sin(angle)


def reverb(track: np.ndarray, seconds: float, amount: float, seed: int = 7) -> np.ndarray:
    """감쇠하는 잡음과 합성곱해 공간감을 준다."""
    t = times(seconds)
    noise = np.random.default_rng(seed).normal(size=(2, len(t))) * np.exp(-5 * t / seconds)
    size = fft_size(track.shape[1] + len(t))
    wet = []
    for channel, impulse in zip(track, noise, strict=True):
        shaped = highpass(lowpass(impulse, 5000), 200)
        shaped = shaped / np.sqrt(np.sum(shaped**2))
        wet.append(np.fft.irfft(np.fft.rfft(channel, size) * np.fft.rfft(shaped, size), size)[:track.shape[1]])
    return track + amount * np.array(wet)


def pad(notes: tuple[int, ...], seconds: float, brightness: float = 900) -> np.ndarray:
    t = times(seconds)
    voices = sum(
        np.sin(2 * np.pi * pitch(note + detune) * t + note) + 0.3 * np.sin(4 * np.pi * pitch(note + detune) * t)
        for note in notes for detune in (-0.06, 0.06)
    )
    return lowpass(voices, brightness) * fade(len(t), 0.7, 0.9) / len(notes)


def pluck(note: int) -> np.ndarray:
    t = times(0.9)
    tone = sum(np.sin(2 * np.pi * pitch(note) * k * t) * np.exp(-(4 + 3 * k) * t) / k for k in (1, 2, 3, 4))
    return tone * fade(len(t), 0.004, 0.1)


def bass(note: int, seconds: float) -> np.ndarray:
    t = times(seconds)
    tone = np.sin(2 * np.pi * pitch(note) * t) + 0.35 * np.sin(4 * np.pi * pitch(note) * t)
    return tone * np.exp(-1.6 * t) * fade(len(t), 0.01, 0.08)


def kick() -> np.ndarray:
    t = times(0.35)
    return np.sin(2 * np.pi * (48 * t + 5 * (1 - np.exp(-28 * t)))) * np.exp(-11 * t) * fade(len(t), 0.002, 0.05)


def shaker(seed: int) -> np.ndarray:
    t = times(0.09)
    return highpass(np.random.default_rng(seed).normal(size=len(t)), 6000) * np.exp(-55 * t)


def music(duration: float, build_at: float, dips: list[tuple[float, float]], final_at: float) -> np.ndarray:
    """build_at부터 박자가 들어오고, dips 구간에서는 박자가 빠지며, final_at에 마지막 화음이 울린다."""
    track = np.zeros((2, int(duration * RATE)))
    bar = final_at / MUSIC_BARS
    beat = bar / 4
    has_beat = lambda t: t >= build_at and not any(start <= t < end for start, end in dips)
    for i in range(0, MUSIC_BARS, 2):
        chord = CHORDS[i // 2 % len(CHORDS)]
        mix_at(track, pad(chord[1:], min(2 * bar + 0.8, final_at + 0.3 - i * bar)), i * bar, 0.2)
    for step in range(MUSIC_BARS * 8):
        t = step * beat / 2
        chord = CHORDS[step // 16 % len(CHORDS)]
        level = 0.085 if has_beat(t) else 0.045
        mix_at(track, pluck(chord[ARPEGGIO[step % 8]] + 12), t, level, 0.45 * (-1) ** step)
        if not has_beat(t):
            continue
        if step % 4 == 0:
            mix_at(track, kick(), t, 0.2)
        if step % 8 in (0, 3, 6):
            mix_at(track, bass(chord[0], beat * 0.9), t, 0.17)
        if step % 2 == 1:
            mix_at(track, shaker(step), t, 0.022, 0.25)
    tail = duration - final_at
    mix_at(track, pad(FINAL_CHORD, tail, 1400) * np.exp(-0.45 * times(tail)), final_at, 0.34)
    mix_at(track, kick(), final_at, 0.25)
    return reverb(track, 1.8, 0.3) * fade(track.shape[1], 0.4, 1.4)


def bell(notes: tuple[int, ...], gap: float = 0.08, decay: float = 7) -> np.ndarray:
    out = np.zeros(int((gap * len(notes) + 0.9) * RATE))
    for i, note in enumerate(notes):
        t = times(0.85)
        first = int(i * gap * RATE)
        tone = np.sin(2 * np.pi * pitch(note) * t) + 0.25 * np.sin(2 * np.pi * pitch(note) * 2.76 * t) * np.exp(-14 * t)
        out[first:first + len(t)] += tone * np.exp(-decay * t) * fade(len(t), 0.003, 0.1)
    return out


def pop(note: float = 76) -> np.ndarray:
    t = times(0.12)
    sweep = pitch(note) * (t + 0.02 * (1 - np.exp(-60 * t)))
    return np.sin(2 * np.pi * sweep) * np.exp(-38 * t) * fade(len(t), 0.002, 0.03)


def key(seed: int) -> np.ndarray:
    t = times(0.05)
    rng = np.random.default_rng(seed)
    click = lowpass(highpass(rng.normal(size=len(t)), 1200), 5200) * np.exp(-150 * t)
    return click * 0.6 + 0.35 * np.sin(2 * np.pi * rng.uniform(210, 260) * t) * np.exp(-90 * t)


def thud(note: float = 45) -> np.ndarray:
    t = times(0.22)
    body = np.sin(2 * np.pi * (pitch(note) * t + 1.2 * (1 - np.exp(-40 * t)))) * np.exp(-20 * t)
    paper = lowpass(np.random.default_rng(3).normal(size=len(t)), 2400) * np.exp(-70 * t)
    return (body + 0.5 * paper) * fade(len(t), 0.002, 0.03)


def whoosh(seconds: float = 0.9, low: float = 350, high: float = 2600) -> np.ndarray:
    """잡음의 밝기를 올렸다 내려 카메라가 지나가는 소리를 낸다."""
    t = times(seconds)
    noise = np.random.default_rng(11).normal(size=len(t))
    bell_curve = np.sin(np.pi * t / seconds) ** 2
    dark, bright = highpass(lowpass(noise, low * 2), low / 2), highpass(lowpass(noise, high), low)
    return (dark * (1 - bell_curve) + bright * bell_curve) * bell_curve


def deny() -> np.ndarray:
    t = times(0.34)
    tone = np.sin(2 * np.pi * 196 * t) + 0.6 * np.sin(2 * np.pi * 185 * t) + 0.25 * np.sin(2 * np.pi * 392 * t)
    gate = np.where((t < 0.12) | (t > 0.17), 1.0, 0.0)
    smooth_gate = np.convolve(gate, np.ones(220) / 220, mode="same")
    return tone * smooth_gate * np.exp(-4 * t) * fade(len(t), 0.004, 0.06)
