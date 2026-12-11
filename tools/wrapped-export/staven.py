# Per beeldje (30 fps) de hoogte van de 12 staafjes, zoals de AnalyserNode in de browser ze zou geven.
import subprocess, json, numpy as np
src = __import__('os').path.join(__import__('os').path.dirname(__file__), '../../site') + '/public/media/wrapped/bericht-sterrenstof.m4a'
sr = 44100
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
a = np.frombuffer(raw, dtype=np.float32)
fps, n = 30, 128
uit, vorige = [], np.zeros(n // 2)
for f in range(int(len(a) / sr * fps) + 60):
    i = int(f / fps * sr)
    w = a[i:i + n]
    if len(w) < n: w = np.pad(w, (0, n - len(w)))
    spec = np.abs(np.fft.rfft(w * np.blackman(n)))[: n // 2] / n
    vorige = 0.8 * vorige + 0.2 * spec  # smoothingTimeConstant 0.8
    db = 20 * np.log10(vorige + 1e-12)
    v = np.clip((db + 100) / 70, 0, 1)
    uit.append([round(float(v[2 + k * 3]), 3) for k in range(12)])
json.dump(uit, open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'staven.json'), 'w'))
print(len(uit), max(max(r) for r in uit))
