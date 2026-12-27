"""Voces Kokoro en español latino. Mezclar dos timbres da una voz propia a cada personaje."""
import os
import espeakng_loader
import numpy as np
import onnxruntime as ort
from phonemizer.backend.espeak.wrapper import EspeakWrapper

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize  # noqa: E402

TIMBRES = {'bella': 2, 'nicole': 6, 'sky': 10, 'adam': 11, 'fenrir': 14, 'onyx': 17, 'puck': 18, 'santa': 19, 'fable': 25, 'george': 26, 'dora': 28, 'alex': 29}


class Kokoro:
    SR = 24000

    def __init__(self, carpeta):
        self.simbolos = {}
        for linea in open(os.path.join(carpeta, 'tokens.txt'), encoding='utf8'):
            s, n = linea.rstrip('\n').rsplit(' ', 1)
            self.simbolos[s or ' '] = int(n)
        self.timbres = np.fromfile(os.path.join(carpeta, 'voices.bin'), 'f4').reshape(-1, 510, 1, 256)
        op = ort.SessionOptions()
        op.intra_op_num_threads = 4
        self.red = ort.InferenceSession(os.path.join(carpeta, 'model.onnx'), op)

    def decir(self, texto, mezcla, vel=1.):
        """mezcla: {'alex': .6, 'onyx': .4}"""
        fonemas = phonemize(texto, 'es-419', preserve_punctuation=True, with_stress=True).strip()
        ids = [self.simbolos[c] for c in fonemas if c in self.simbolos]
        estilo = sum(p * self.timbres[TIMBRES[n], len(ids)] for n, p in mezcla.items()) / sum(mezcla.values())
        entradas = [i.name for i in self.red.get_inputs()]
        return self.red.run(None, dict(zip(entradas, (np.array([[0, *ids, 0]], 'i8'), estilo.astype('f4'), np.array([vel], 'f4')))))[0].ravel()
