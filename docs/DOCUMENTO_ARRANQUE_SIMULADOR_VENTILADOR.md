# Documento de Arranque - Simulador Docente de Ventilador

Estado: borrador v1  
Fecha: 2026-03-18

## 1. Vision del proyecto

Construir una web app privada de uso docente para simular un ventilador mecanico de forma esquematica, simple e interactiva. La aplicacion tendra una vista de profesor y una vista de alumno. El profesor podra cargar presets clinicos y modificar parametros del ventilador en tiempo real. Los alumnos veran un monitor sincronizado, orientado a tablet, con curvas y loops respiratorios coherentes con la realidad clinica.

El objetivo no es replicar una marca comercial ni construir un dispositivo clinico, sino un recurso de ensenanza consistente, rapido de usar y visualmente claro.

## 2. Objetivo de la v1

Entregar una primera version util para clases que permita:

- mostrar un monitor de ventilador docente, no realista, con estetica esquematica
- visualizar curvas de presion-tiempo, flujo-tiempo y volumen-tiempo
- visualizar loops presion-volumen y flujo-volumen
- seleccionar presets clinicos y ver cambios inmediatos en curvas y parametros
- modificar parametros del ventilador desde la vista profesor
- ejecutar maniobras simples como pausa inspiratoria para estimar compliance estatica
- conectar multiples alumnos en modo lectura a una misma sesion
- guardar presets de casos clinicos
- desplegar la app por web para acceso remoto privado

## 3. Usuarios y roles

### Profesor

- inicia sesion
- crea o abre una sesion docente
- selecciona un preset clinico
- ajusta sliders y controles del ventilador
- ejecuta maniobras
- guarda o actualiza presets

### Alumno

- entra por link o codigo de sesion
- ve el monitor en modo solo lectura
- no modifica parametros

## 4. Alcance funcional de la v1

### 4.1 Pantallas

- pantalla de acceso del profesor
- pantalla de sesion del profesor
- pantalla de sesion del alumno
- pantalla de administracion simple de presets

### 4.2 Modos ventilatorios iniciales

- control por volumen (VC)
- control por presion (PC)

### 4.3 Curvas y loops

- presion-tiempo
- flujo-tiempo
- volumen-tiempo
- loop presion-volumen
- loop flujo-volumen

### 4.4 Parametros editables por el profesor

- frecuencia respiratoria
- PEEP
- tiempo inspiratorio o relacion I:E
- presion inspiratoria en PC
- volumen corriente objetivo en VC
- pausa inspiratoria

### 4.5 Parametros visibles en monitor

- modo ventilatorio
- frecuencia respiratoria
- PEEP
- volumen corriente
- ventilacion minuto
- Ppeak
- Pplat
- compliance estatica
- resistencia de via aerea estimada

### 4.6 Presets clinicos iniciales

- normal VC
- normal PC
- SDRA
- obstructivo tipo EPOC
- obstructivo tipo asma
- restrictivo
- neuromuscular con pulmon sano

### 4.7 Comportamiento clinico v1

- el estado del caso cambia solo cuando el profesor interviene
- no habra progresion automatica del paciente en esta version
- no habra evaluacion del alumno en esta version
- no se integrara monitor hemodinamico en esta version

## 5. Criterios docentes y clinicos

La v1 debe priorizar coherencia docente por sobre hiperrealismo. Las curvas deben responder de manera entendible a cambios de compliance, resistencia, modo ventilatorio y maniobras basicas.

Reglas esperadas del simulador:

- en VC, el volumen objetivo se mantiene y la presion cambia segun mecanica pulmonar
- en PC, la presion objetivo se mantiene y el volumen cambia segun mecanica pulmonar
- en patrones obstructivos debe verse espiracion prolongada y cambios en loops compatibles
- en patrones restrictivos y SDRA debe verse menor compliance y mayor impacto en presiones
- en neuromuscular con pulmon sano no debe haber esfuerzo espontaneo inicial
- la pausa inspiratoria debe permitir estimar Pplat y calcular compliance estatica de forma docente

## 6. Enfoque de simulacion

La simulacion no se basara en streaming de puntos desde el servidor. En su lugar se usara un motor deterministico compartido que genera la respiracion a partir del estado actual del caso. El servidor sincroniza cambios de estado y cada cliente renderiza localmente las curvas.

Beneficios de esta decision:

- menor consumo de red
- mejor fluidez visual en tablets
- mayor escalabilidad para varios alumnos mirando la misma sesion
- misma logica clinica en profesor y alumno

Modelo sugerido para v1:

- modelo respiratorio simplificado de un compartimento
- variables principales: compliance, resistencia, PEEP, FR, Ti, Pinsp o VT
- formulas docentes para derivar flujo, volumen, presion, Ppeak, Pplat y Cstat

Esto permite una v1 consistente y ampliable sin intentar modelar fisiologia completa.

## 7. Arquitectura recomendada

### 7.1 Stack

- frontend web: Next.js + React + TypeScript
- render de curvas: Canvas API
- estado cliente: Zustand
- tiempo real: Socket.IO
- persistencia: Prisma + SQLite en v1
- despliegue: Docker Compose

### 7.2 Estructura de alto nivel

- app web con rutas separadas para profesor y alumno
- backend para autenticacion basica, sesiones y persistencia
- servicio de sockets para sincronizar estado de la sesion
- libreria compartida de simulacion en TypeScript
- almacenamiento de presets y sesiones

### 7.3 Vistas

- vista profesor: monitor + panel lateral de control
- vista alumno: monitor a pantalla limpia, orientado a tablet

### 7.4 Diseño visual

- estilo esquematico y docente
- frame del monitor dibujado con HTML, CSS y SVG simples
- curvas y loops en Canvas
- interfaz clara, fondo oscuro, trazos de alto contraste
- no replicar la interfaz exacta de una marca comercial

## 8. Modelo de datos inicial

### PresetClinico

- id
- nombre
- descripcion
- categoria
- modoVentilatorio
- ajustesVentilador
- modeloPaciente
- notasDocentes
- fechaCreacion
- fechaActualizacion

### AjustesVentilador

- frecuenciaRespiratoria
- peep
- tiempoInspiratorio
- relacionIE
- presionInspiratoria
- volumenCorrienteObjetivo
- pausaInspiratoriaActiva

### ModeloPaciente

- compliance
- resistencia
- patron
- esfuerzoEspontaneo
- observaciones

### SesionDocente

- id
- codigo
- nombre
- presetActivoId
- estadoActual
- creadaPor
- fechaCreacion
- ultimaActividad

## 9. Rutas sugeridas

- `/login`
- `/teacher`
- `/teacher/session/[code]`
- `/student/session/[code]`
- `/teacher/presets`

## 10. Requisitos no funcionales

- buena lectura en tablet para alumno
- respuesta fluida en notebook para profesor
- latencia baja en cambio de parametros
- UI simple, sin ruido visual innecesario
- acceso privado por web con HTTPS
- base preparada para agregar hemodinamia en fase futura

## 11. Fuera de alcance en la v1

- monitor hemodinamico
- evaluacion interactiva del alumno
- progresion automatica del caso
- alarmas avanzadas complejas
- asincronias respiratorias complejas
- soporte multi idioma
- fidelidad de marca comercial
- uso con datos reales de pacientes

## 12. Riesgos y mitigaciones

### Riesgo 1

Querer abarcar demasiadas patologias y funciones desde el inicio.

Mitigacion:

- limitar la v1 a 6 o 7 presets fuertes
- empezar solo con VC y PC

### Riesgo 2

Intentar hiperrealismo fisiologico en vez de valor docente.

Mitigacion:

- usar modelo simplificado y validacion clinica iterativa
- documentar reglas esperadas por preset

### Riesgo 3

Elegir librerias de graficos de dashboard para curvas en tiempo real.

Mitigacion:

- usar Canvas con renderer propio para curvas y loops

### Riesgo 4

Problemas de despliegue o sockets en hosting inadecuado.

Mitigacion:

- usar VPS pequeno o self-hosting con Docker Compose
- probar desde notebook profesor y tablet alumno temprano

## 13. Roadmap sugerido

### Fase 0 - Especificacion clinica y UX

Duracion estimada: 3 a 5 dias

Entregables:

- definicion final de presets
- lista exacta de parametros visibles y editables
- wireframe simple de vista profesor y vista alumno
- reglas clinicas esperadas por preset

### Fase 1 - Prototipo visual

Duracion estimada: 1 semana

Entregables:

- layout del monitor docente
- curvas base dibujadas en Canvas
- soporte de tablet y notebook

### Fase 2 - Motor de simulacion

Duracion estimada: 1 a 2 semanas

Entregables:

- modos VC y PC
- respuesta a cambios de compliance y resistencia
- loops PV y FV
- pausa inspiratoria y calculo de Cstat

### Fase 3 - Profesor y alumno en tiempo real

Duracion estimada: 1 semana

Entregables:

- autenticacion basica del profesor
- sala de sesion compartida
- alumno en modo lectura
- sincronizacion por sockets

### Fase 4 - Presets y guardado

Duracion estimada: 3 a 5 dias

Entregables:

- CRUD basico de presets
- persistencia local

### Fase 5 - Despliegue remoto

Duracion estimada: 2 a 3 dias

Entregables:

- entorno productivo con dominio
- HTTPS
- acceso privado remoto

## 14. Criterios de aceptacion de la v1

La v1 se considerara lista cuando:

- el profesor pueda abrir una sesion y compartirla
- un alumno pueda entrar desde tablet y ver el monitor
- el profesor pueda cambiar presets y sliders
- las curvas respondan de forma coherente y estable
- exista al menos un preset normal y cuatro patologicos
- la pausa inspiratoria entregue una lectura docente util
- los presets queden guardados
- la app sea accesible remotamente por web

## 15. Backlog inicial priorizado

- crear esqueleto de app Next.js
- definir tokens visuales del monitor docente
- implementar renderer Canvas de curvas
- implementar estado de simulacion
- modelar VC y PC
- modelar presets clinicos iniciales
- construir vista profesor
- construir vista alumno
- agregar sockets
- agregar persistencia de presets
- desplegar en entorno remoto

## 16. Proximos pasos inmediatos

1. convertir este documento en backlog tecnico y estructura de carpetas
2. scaffold del proyecto con Next.js, TypeScript y dependencias base
3. construir primero el monitor visual sin backend complejo
4. incorporar luego el motor de simulacion
5. terminar con sesiones y despliegue

## 17. Referencias tecnicas base

- Next.js self-hosting: https://nextjs.org/docs/app/guides/self-hosting
- Canvas API: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
- WebSockets API: https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
- Socket.IO docs: https://socket.io/docs/v4/
- Zustand docs: https://zustand.docs.pmnd.rs/reference/index
- Prisma SQLite: https://www.prisma.io/docs/orm/core-concepts/supported-databases/sqlite
- Docker Compose: https://docs.docker.com/compose/intro/compose-application-model/

## 18. Nota de uso

Este proyecto debe presentarse y usarse como simulador docente. No debe usarse para decisiones clinicas reales ni para representar pacientes reales.
