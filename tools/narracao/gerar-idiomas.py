#!/usr/bin/env python3
"""Grava a narração dos tutoriais em espanhol, inglês e chinês: narracao/<idioma>/TT-FF.mp3 (tutorial e fala, a partir de 01).

A voz em português vai dentro do vídeo (tools/narracao/gerar.py). Estas falas tocam no celular, e no computador que não tem
voz do idioma. O roteiro vem de tutoriais.js, embutido em index.html (LIST, campo "say"), e as traduções, de locales/*.json.
Cada mp3 guarda no cabeçalho a marca do texto que o gerou: ao mudar uma fala ou uma tradução, só ela é gravada de novo.

  python3 tools/narracao/gerar-idiomas.py --conferir     diz o que falta ou ficou velho (código 1 se houver); não precisa do modelo
  python3 tools/narracao/gerar-idiomas.py                grava o que falta (--idioma es-ES para um só; --parte 1/2 para dividir)

Para gravar: pip install kokoro-onnx soundfile "misaki[zh]" e ffmpeg; baixe kokoro-v1.0.onnx e voices-v1.0.bin de
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 e aponte a pasta em --modelo.
Vozes: Kokoro-82M (licença Apache 2.0)."""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
IDIOMAS = ['es-ES', 'en-US', 'zh-CN']
VOZ = {'es-ES': {'m': 'em_alex', 'f': 'ef_dora'},
       'en-US': {'m': 'am_michael', 'f': 'af_heart'}, 'zh-CN': {'m': 'zm_yunxi', 'f': 'zf_xiaoxiao'}}
LINGUA = {'es-ES': 'es', 'en-US': 'en-us'}
LETRAS = {
    'es-ES': dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'ah be ce de e efe ge hache i jota ka ele eme ene o pe cu erre ese te u uve doble-uve equis i-griega zeta'.split())),
    'en-US': {c: c for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'}}
SIGLAS = r'CFD|CSTR|PFR|NRTL|SRK|UFSJ|MIT|IA|AI|PC|CAS'


def normaliza(t, lg):
    """texto como ele deve ser lido: siglas soletradas, unidades e sinais por extenso"""
    t = re.sub(r'(\d)[   ](?=\d{3}\b)', r'\1', t)
    if lg == 'zh-CN':
        t = t.translate(str.maketrans({'，': ', ', '、': ', ', '。': '. ', '！': '! ', '？': '? ', '：': ': ', '；': '; ', '（': ', ', '）': ', ', '《': '', '》': '', '“': '', '”': ''}))   # a voz só faz pausa na pontuação ocidental
        for a, b in ((r'CO₂', '二氧化碳'), (r'O₂', '氧气'), (r'\s*°C', '摄氏度'), (r'\s*°', '度'), (r'\s*rpm\b', '转每分钟'), (r'\s*kg/m³', '千克每立方米'), (r'\s*m³', '立方米'),
                     (r'(?<=\d)\s*kg\b', '千克'), (r'(?<=\d)\s*bar\b', '巴'), (r'(?<=\d)\s*m\b', '米'), (r'\s*%', '%'), (r'\s+(?=[万%])', '')):
            t = re.sub(a, b, t)
        return t
    co2, o2 = {'es-ES': ('ce o dos', 'o dos'), 'en-US': ('C O two', 'O two')}[lg]
    t = t.replace('CO₂', co2).replace('O₂', o2)
    t = re.sub(r'\s*°C', {'es-ES': ' grados Celsius', 'en-US': ' degrees Celsius'}[lg], t)
    t = re.sub(r'\brpm\b', {'es-ES': 'revoluciones por minuto', 'en-US': 'revolutions per minute'}[lg], t)
    t = re.sub(r'\s+%', '%', t).replace('«', '').replace('»', '')
    letras = LETRAS[lg]
    sol = lambda s: ' '.join(letras[c] for c in re.findall('[A-Z]', s))
    # "I.A." / "U.F.S.J.": o ponto final da frase continua, se a sigla estiver no fim
    t = re.sub(r'\b(?:[A-Z]\.){2,}', lambda m: sol(m.group(0)) + ('.' if not t[m.end():].strip() or re.match(r'\s+[A-ZÀ-Ý]', t[m.end():]) else ''), t)
    t = re.sub(r'\b(?:%s)(?=s?\b)' % SIGLAS, lambda m: sol(m.group(0)), t)
    # o reagente "A", no meio da frase, não é o artigo nem a preposição
    t = re.sub(r'(?<=[a-zà-ÿ,] )A\b', 'eigh' if lg == 'en-US' else letras['A'], t)
    return t


def falas():
    html = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
    a = html.index('const LIST = [{"file": "tutorial-1.mp4"') + len('const LIST = ')
    lista = json.JSONDecoder().raw_decode(html[a:])[0]

    def plano(o, pre=''):
        for k, v in o.items():
            if isinstance(v, dict): yield from plano(v, pre + k + '.')
            else: yield pre + k, v
    norm = lambda s: re.sub(r'\s+', ' ', s).strip()
    cat = {l: dict(plano(json.load(open(os.path.join(RAIZ, 'locales', l + '.json'), encoding='utf-8')))) for l in ['pt-BR'] + IDIOMAS}
    chave = {}
    for k, v in cat['pt-BR'].items():
        if isinstance(v, str): chave.setdefault(norm(v), k)
    for lg in IDIOMAS:
        for i, tut in enumerate(lista):
            for j, c in enumerate(tut['cues']):
                txt = cat[lg].get(chave.get(norm(c['say'])), '')
                if not txt or txt == c['say']: continue   # sem tradução
                voz, lido = VOZ[lg][tut['voice']], normaliza(txt, lg)
                marca = 'sf-' + hashlib.sha1(('1|' + voz + '|' + lido).encode()).hexdigest()[:12]
                yield {'lg': lg, 'id': '%02d-%02d' % (i + 1, j + 1), 'txt': txt, 'lido': lido, 'voz': voz, 'marca': marca, 'janela': c['end'] - c['start'],
                       'arq': os.path.join(RAIZ, 'narracao', lg, '%02d-%02d.mp3' % (i + 1, j + 1))}


def em_dia(f):
    return os.path.exists(f['arq']) and f['marca'].encode() in open(f['arq'], 'rb').read(2000)


def gravador(pasta, fios):
    import numpy as np, onnxruntime as ort, soundfile as sf
    from kokoro_onnx import Kokoro
    op = ort.SessionOptions(); op.intra_op_num_threads = fios
    kk = Kokoro.from_session(ort.InferenceSession(os.path.join(pasta, 'kokoro-v1.0.onnx'), op, providers=['CPUExecutionProvider']), os.path.join(pasta, 'voices-v1.0.bin'))
    zh = []

    def fonemas_zh(t):
        if not zh:
            import cn2an
            from misaki import zh as z
            g = z.ZHG2P(); zh.append(lambda p: g(cn2an.transform(p, 'an2cn')))   # números antes: o misaki se perde se o trecho começa por um
        out = ''
        for p in re.split(r'([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .\'-]*)', t):
            if not p.strip(): continue
            if re.match('[A-Za-zÀ-ÿ]', p):
                p = re.sub(r'\b(?:%s)(?=s?\b)' % SIGLAS, lambda m: ' '.join(m.group(0)), p.strip())
                out += ' ' + kk.tokenizer.phonemize(p, lang='pt-br' if 'Fácil' in p else 'en-us') + ' '
            else:
                r = zh[0](p); out += r[0] if isinstance(r, tuple) else r
        return out

    def grava(f):
        if f['lg'] == 'zh-CN': a, sr = kk.create(fonemas_zh(f['lido']), voice=f['voz'], is_phonemes=True)
        else: a, sr = kk.create(f['lido'], voice=f['voz'], lang=LINGUA[f['lg']])
        a = np.asarray(a, dtype=np.float32).ravel()
        alto = a[np.abs(a) > 0.02]; rms = float(np.sqrt(np.mean(alto ** 2))) if alto.size else 1
        a = np.tanh(a * (0.16 / rms)) * 0.95                  # mesmo volume em todas as falas
        dur = a.size / sr; ritmo = min(1.15, max(1, dur / f['janela']))   # fala um pouco mais longa que a cena: acelera até 15 %
        os.makedirs(os.path.dirname(f['arq']), exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix='.wav') as w:
            sf.write(w.name, a, sr)
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', w.name, '-af', 'atempo=%.3f' % ritmo, '-ar', '24000', '-ac', '1', '-b:a', '40k',
                            '-metadata', 'comment=' + f['marca'], '-id3v2_version', '4', f['arq']], check=True)
        return dur / ritmo
    return grava


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--conferir', action='store_true'); ap.add_argument('--idioma', choices=IDIOMAS); ap.add_argument('--parte', default='1/1')
    ap.add_argument('--modelo', default='.'); ap.add_argument('--fios', type=int, default=2); ap.add_argument('--so', default='')
    o = ap.parse_args()
    todas = [f for f in falas() if not o.idioma or f['lg'] == o.idioma]
    faz = [f for f in todas if not em_dia(f) and f['id'].startswith(o.so)]
    if o.conferir:
        print('%d falas, %d por gravar' % (len(todas), len(faz)), ', '.join(f['lg'] + ' ' + f['id'] for f in faz[:20]))
        sys.exit(1 if faz else 0)
    p, n = map(int, o.parte.split('/')); faz = faz[p - 1::n]
    if faz:
        grava = gravador(o.modelo, o.fios)
        for k, f in enumerate(faz): print('%d/%d %s %s %.1f s (cena: %.1f s)' % (k + 1, len(faz), f['lg'], f['id'], grava(f), f['janela']), flush=True)
