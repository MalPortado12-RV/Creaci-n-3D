// Cuenta una historia línea a línea. No sabe nada de 3D ni de HTML: avisa de lo
// que cambia, así que sirve para cualquier personaje y para grabar videos.
export const LETRAS_POR_SEGUNDO = 19;

export function crearNarrador(avisar) {
  let historia = null, lineas = [], i = 0, dicho = 0, resto = 0, pausado = false;
  const fin = () => dicho >= lineas[i].texto.length;
  const estado = () => ({
    historia, linea: lineas[i], indice: i, total: lineas.length,
    dichas: Math.floor(dicho), pausado,
    hablando: !!historia && !pausado && !fin(),
    esperaRespuesta: !!lineas[i]?.espera, ultima: i === lineas.length - 1,
  });
  const ir = n => {
    if (n < 0 || n >= lineas.length) return;
    i = n; dicho = 0;
    // el silencio también cuenta: más largo tras una pregunta
    resto = 1.5 + lineas[i].texto.length * .018 + (lineas[i].texto.includes('?') ? 1 : 0);
    avisar('linea', estado());
  };
  const insertar = nuevas => {
    lineas = [...lineas.slice(0, i + 1), ...nuevas];
    pausado = false;
    ir(i + 1);
  };
  return {
    estado,
    empezar(h) { historia = h; lineas = [...h.lineas]; pausado = false; ir(0); },
    siguiente() {
      if (!historia) return;
      if (!fin()) { dicho = lineas[i].texto.length; avisar('avance', estado()); } else ir(i + 1);
    },
    anterior() { if (historia) ir(i - 1); },
    pausar() { pausado = !pausado; avisar('avance', estado()); },
    pista() { if (historia?.pista) insertar([{ ...historia.pista, espera: true, esPista: true }]); },
    revelar() { if (historia?.respuesta) insertar(historia.respuesta); },
    terminar() { historia = null; lineas = []; },
    avanzar(dt) {
      if (!historia || pausado) return;
      if (!fin()) {
        const letra = lineas[i].texto[Math.floor(dicho)];
        dicho += dt * LETRAS_POR_SEGUNDO * (/[.,?:»]/.test(letra) ? .22 : 1);
        avisar('avance', estado());
      } else if (!lineas[i].espera && i < lineas.length - 1 && (resto -= dt) <= 0) ir(i + 1);
    },
  };
}
