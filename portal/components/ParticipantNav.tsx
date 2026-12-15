import ParticipantNavLinks from './ParticipantNavLinks'

// LA BARRA DE LA PAREJA
//
// Cinco entradas fijas: Inicio, Programa, Avisos, Materiales y Configuración. Antes
// habia una cuarta que cambiaba con el tiempo (Firmar antes del retiro,
// Compromisos despues). Firmar se quito porque lo que se firma es un PDF fuera
// del portal; Compromisos pasa a una fila de Inicio cuando el retiro termina.
// Configuración existe para que cualquiera pueda cerrar sesion y cambiar su
// contraseña. `/cuenta` ya es de PersonaLab, por eso no se llama asi.
//
// En el telefono la barra va abajo. Desde un escritorio (md en adelante) va
// arriba, en una columna mas ancha.

export default function ParticipantNav() {
  return <ParticipantNavLinks />
}
