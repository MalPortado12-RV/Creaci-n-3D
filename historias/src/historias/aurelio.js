// Las historias del Rey Aurelio. Para añadir otra, copia un bloque.
// gesto: sereno · lejos · abajo · curioso · severo · picaro · asiente · cierra
export const historias = [
  {
    id: 'reflexion', tipo: 'Reflexión', titulo: 'El peso de la corona',
    lineas: [
      { texto: 'Cuando me coronaron, me advirtieron que la corona pesaba.', gesto: 'sereno' },
      { texto: 'A mí me pareció ligera. Era una mañana fresca, y todos aplaudían.', gesto: 'lejos' },
      { texto: 'El peso llegó después, una noche en que nadie miraba.', gesto: 'abajo' },
      { texto: 'Ese día había sido injusto con alguien. Solo lo sabíamos esa persona y yo.', gesto: 'severo' },
      { texto: 'Me quité la corona y la dejé en el suelo. Seguía pesando.', gesto: 'cierra' },
      { texto: 'Al amanecer fui a pedir perdón. Volví con la cabeza descubierta, y nunca caminé tan erguido.', gesto: 'asiente' },
      { texto: 'Dime: ¿qué llevas encima que no se quita con las manos?', gesto: 'curioso' },
    ],
  },
  {
    id: 'acertijo', tipo: 'Acertijo', titulo: 'Lo que un rey no pudo sostener',
    lineas: [
      { texto: 'Acércate. Este se lo pregunté a mis consejeros, y ninguno durmió esa noche.', gesto: 'picaro' },
      { texto: 'Te la doy, y sigue siendo mía.', gesto: 'curioso' },
      { texto: 'No pesa nada, y hay reyes que no han podido sostenerla.', gesto: 'severo' },
      { texto: 'Si la rompo, no hace ruido. Pero tú lo oyes.', gesto: 'abajo' },
      { texto: '¿Qué es?', gesto: 'picaro', espera: true },
    ],
    pista: { texto: 'Se hace con la boca, y se cumple con los pies.', gesto: 'picaro' },
    respuesta: [
      { texto: 'Una promesa.', gesto: 'asiente' },
      { texto: '¿Cuál fue la última que te hiciste a ti?', gesto: 'curioso' },
    ],
  },
  {
    id: 'parabola', tipo: 'Parábola', titulo: 'La ciudad de una sola puerta',
    lineas: [
      { texto: 'En medio del desierto había una ciudad con una sola puerta.', gesto: 'lejos' },
      { texto: 'Llegó un guerrero y la golpeó durante tres días. La puerta ni se movió.', gesto: 'severo' },
      { texto: 'Llegó un sabio y estudió la cerradura durante tres años. No encontró la llave.', gesto: 'abajo' },
      { texto: 'Llegó una niña con sed, y llamó con los nudillos.', gesto: 'sereno' },
      { texto: '«¿Quién es?», preguntó una voz.\n«Alguien que tiene sed.»', gesto: 'curioso' },
      { texto: 'Y la puerta se abrió, como se habría abierto siempre.', gesto: 'asiente' },
      { texto: 'El guerrero dijo que era suerte. El sabio, que era trampa. La niña ya estaba bebiendo.', gesto: 'picaro' },
      { texto: '¿Ante qué puerta llevas años buscando la llave?', gesto: 'curioso' },
    ],
  },
];
