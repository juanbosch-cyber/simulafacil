"""Grava a narração em português dentro dos vídeos dos tutoriais (voz + música baixa ao fundo).

Uso (na raiz do site):  python tools/narracao/gerar.py <pasta-do-modelo> [número do tutorial ...]
  sem número, refaz todos os da lista LIST (js/tutoriais.js) do simulador.html.

Precisa de ffmpeg e de  pip install kokoro-onnx soundfile numpy.  O modelo de voz é o Kokoro 82M (licença Apache 2.0):
baixe kokoro-v1.0.onnx e voices-v1.0.bin em https://github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0).
As falas e os tempos vêm de "cues"; a imagem do vídeo é copiada sem recompressão.
"""
import json, os, re, subprocess, sys
import numpy as np

SR = 24000                                  # taxa do Kokoro
VOZ = {'m': 'pm_alex', 'f': 'pf_dora'}      # Lucas e Marina
MUSICA = {'midia/mccabe-thiele.mp4': 'midia/mccabe-musica.m4a'}
MUSICA0 = 'tutorial-musica.m4a'
LETRAS = dict(zip('ABCDEFIJKLMNPRSTU', 'á bê cê dê é éfe í jota cá éle eme ene pê érre ésse tê u'.split()))


def texto(s):
    """Siglas com ponto viram o nome das letras, para a voz não parar a cada ponto."""
    def sigla(m):
        fim = '' if re.match(r'\s+[a-zà-ú]|[,;:.?!]', s[m.end():]) else '.'
        return ' '.join(LETRAS[x] for x in m.group().replace('.', '')) + fim
    s = re.sub(r'(?:[A-Z]\.){2,}', sigla, s)
    for a, b in (('Cê Esse', 'Cê Ésse'), ('Erre', 'Érre'), ('Éfe Dê', 'éfe dê'), ('CFD', 'cê éfe dê'), ('3D', 'três dê'), ('CAS', 'cás')):
        s = s.replace(a, b)
    return s


def lista():
    h = open('simulador.html', encoding='utf-8').read()
    return json.loads(re.search(r'const LIST = (\[\{"file": "tutorial-1\.mp4".*?\}\]);?\s*\n', h, re.S).group(1))


def ff(*a, entrada=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], input=entrada, stdout=subprocess.PIPE, check=True).stdout


def le(arq):
    return np.frombuffer(ff('-i', arq, '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'), np.float32)


def grava(k, T):
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', T['file']],
                               capture_output=True, text=True, check=True).stdout)
    n = int(dur * SR); voz = np.zeros(n, np.float32); alvo = np.full(n, 0.45, np.float32); C = T['cues']
    for i, c in enumerate(C):
        cabe = (C[i + 1]['start'] if i + 1 < len(C) else dur) - c['start'] - 0.25
        vel = 1.0
        for _ in range(4):
            a, sr = k.create(texto(c['say']), voice=VOZ[T['voice']], speed=vel, lang='pt-br'); assert sr == SR
            if len(a) / SR <= cabe: break
            vel *= len(a) / SR / cabe * 1.02
        else: raise SystemExit(f"{T['file']}: a fala {i + 1} não cabe em {cabe:.1f} s")
        a = a * (0.1 / (np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)) + 1e-9))   # mesmo volume em todas as falas
        p = int(c['start'] * SR); a = a[:n - p]; voz[p:p + len(a)] += a; alvo[max(0, p - SR // 5):p + len(a) + SR // 5] = 0.16
        print(f"{T['file']} {i + 1}/{len(C)} {len(a) / SR:.1f}/{cabe:.1f} s x{vel:.2f}", flush=True)
    r = SR // 4; alvo = np.convolve(np.pad(alvo, r, 'edge'), np.ones(2 * r + 1) / (2 * r + 1), 'valid').astype(np.float32)
    m = le(MUSICA.get(T['file'], MUSICA0)); m = np.resize(m, n).copy(); f = min(n, 3 * SR); m[-f:] *= np.linspace(1, 0, f)
    tmp = T['file'] + '.tmp.mp4'
    ff('-i', T['file'], '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
       '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', tmp,
       entrada=(voz + m * alvo).astype(np.float32).tobytes())
    os.replace(tmp, T['file'])


if __name__ == '__main__':
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(sys.argv[1], 'kokoro-v1.0.onnx'), os.path.join(sys.argv[1], 'voices-v1.0.bin'))
    quais = [int(x) for x in sys.argv[2:]]
    for i, T in enumerate(lista(), 1):
        if not quais or i in quais: grava(k, T)
