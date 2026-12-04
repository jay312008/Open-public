import numpy as np, wave
SR = 22050

def tone(freqs, dur, vol=0.35, attack=0.008, decay=None):
    t = np.linspace(0, dur, int(SR * dur), False)
    s = np.zeros_like(t)
    for f in freqs:
        s += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    s /= max(1, len(freqs)) * 1.25
    env = np.minimum(1, t / attack) * np.exp(-t * (decay if decay else 6 / dur))
    return s * env * vol

def seq(parts):
    return np.concatenate(parts)

def save(name, s):
    s = np.clip(s, -1, 1)
    fade = min(len(s), 200)
    s[-fade:] *= np.linspace(1, 0, fade)
    d = (s * 32767).astype('<i2')
    with wave.open(f'assets/sounds/{name}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())

C5, E5, G5, C6, A4, D5, F5, B4, E6, G6 = 523.25, 659.25, 783.99, 1046.5, 440, 587.33, 698.46, 493.88, 1318.5, 1568
save('tap', tone([880], 0.06, 0.18, 0.002, 60))
save('select', tone([660, 990], 0.09, 0.22, 0.003, 35))
save('correct', seq([tone([E5], 0.09, 0.3), tone([G5, C6], 0.22, 0.3)]))
save('incorrect', seq([tone([311], 0.12, 0.2, 0.01, 12), tone([262], 0.22, 0.18, 0.01, 9)]))
save('streak', seq([tone([C5], 0.07), tone([E5], 0.07), tone([G5], 0.07), tone([C6, E6], 0.3)]))
save('quiz_start', seq([tone([G5], 0.08, 0.25), tone([C6], 0.18, 0.25)]))
save('quiz_complete', seq([tone([C5, E5], 0.12), tone([G5], 0.12), tone([C6, E5, G5], 0.45, 0.32)]))
save('celebrate', seq([tone([C5], 0.08), tone([E5], 0.08), tone([G5], 0.08), tone([C6], 0.08), tone([E6], 0.08), tone([C6, E6, G6], 0.6, 0.3)]))
save('welcome', seq([tone([C5, G5], 0.25, 0.22, 0.03, 5), tone([E5, C6], 0.5, 0.22, 0.03, 4)]))
n = int(SR * 0.25)
save('whoosh', np.random.randn(n) * np.hanning(n) * 0.06)
save('greeting', seq([tone([G5], 0.1, 0.22), tone([E6], 0.18, 0.22)]))
save('lesson_start', seq([tone([D5], 0.1, 0.22), tone([F5], 0.1, 0.22), tone([A4 * 2], 0.25, 0.22)]))
save('step_complete', tone([E6], 0.12, 0.15, 0.003, 30))
save('highlight', tone([1175, 1760], 0.12, 0.12, 0.004, 28))
save('reveal', seq([tone([G5], 0.07, 0.22), tone([C6, G6], 0.25, 0.22)]))
save('diagram', seq([tone([C6], 0.06, 0.15), tone([G5], 0.12, 0.15)]))
save('experiment_start', seq([tone([A4], 0.1, 0.2), tone([E5], 0.18, 0.2)]))
save('measure', tone([1400], 0.07, 0.15, 0.002, 45))
save('save', seq([tone([E5], 0.06, 0.2), tone([B4 * 2], 0.14, 0.2)]))
save('achievement', seq([tone([G5], 0.09), tone([C6], 0.09), tone([E6], 0.09), tone([G6, C6], 0.5, 0.3)]))
