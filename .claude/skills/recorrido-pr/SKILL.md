---
name: recorrido-pr
description: Explica un PR o la rama actual como un recorrido — por dónde entra el pedido, qué toca en cada capa y el código justo donde está la decisión —, nombra los conceptos y le pide a la persona que explique una pieza antes de mergear. Usar cuando pide entender un PR, "explicame el PR", "el recorrido", o antes de mergear.
---

# Recorrido del PR

Es para quien dirige el proyecto y no escribió el código: tiene que entender la
forma del cambio sin leer el diff entero, y poder explicarlo. No se arregla nada
ni se mergea.

## 1. El cambio

- Con número: `gh api repos/{owner}/{repo}/pulls/N` (la descripción) y
  `gh api repos/{owner}/{repo}/pulls/N/files`.
- Sin número: la rama actual, `git diff $(git merge-base main HEAD)`.

Leé el `CLAUDE.md` del proyecto: sus reglas del negocio dicen qué parte del
cambio importa.

## 2. El recorrido

Seguí el camino de un pedido real en el orden en que pasa, no archivo por
archivo:

> pantalla → pedido al servidor (endpoint) → función que lo atiende → qué lee o escribe en la base

- Entre 3 y 6 pasos. Si hacen falta más, el PR hace dos cosas: un recorrido por
  cada una.
- Cada paso, en una o dos líneas y con el idioma del que usa la app, qué pasa
  ahí, con el archivo entre backticks.
- Código solo donde está la decisión: la línea que, si se borra, el cambio deja
  de existir. Copiado del diff, sin reescribir, hasta 6 líneas por bloque y dos
  o tres bloques en todo el recorrido.
- Si un cambio en un solo lugar alcanza a muchos archivos (una dependencia
  compartida, un helper), ese es EL paso: es el que explica la estructura.
- Lo que no está en el camino (tests, migraciones, scripts) va al final, una
  línea cada uno.

Cerrá con dos renglones:

- **Qué puede romperse:** lo que ya andaba y este cambio toca, y si está cubierto.
- **Cómo probarlo:** algo que la persona haga en la app en dos minutos.

## 3. Los conceptos

Aparte y marcado, una línea cada uno, con su nombre real (idempotencia,
websocket, token, migración…). Solo los que aparecen en este PR. Si el mismo
concepto ya está en otro proyecto de la persona con otro nombre, decilo: "es lo
mismo que la clave de cada cobro en X". Reconocerlo es la mitad de entenderlo.

## 4. Que lo explique

Elegí UNA pieza —la del paso que explica la estructura, o la más delicada— y
pedile que te la cuente con sus palabras, sin mirar. Una pregunta, no un examen.

Con la respuesta:

- Punto por punto, qué está bien, qué está a medias y qué falta. Sin reescribir
  todo el recorrido.
- Lo que no supo explicar es lo que vale la pena mirar: mostrale ese pedazo de
  código.
- Sin inflarlo ni bajarle el precio: si entendió la mitad, es la mitad, y
  decile cuál.

## 5. La descripción del PR

Si el PR no tiene su recorrido, ofrecé sumarlo a la descripción. Editarla es
cambiar algo en GitHub: preguntá antes.
