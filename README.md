# Oposicions A1 · Generalitat de Catalunya

Web d'estudi per a les oposicions del cos superior de la Generalitat de Catalunya (A1), opció general, torn lliure.

**Web:** https://isaacmoyaa.github.io/oposicions-a1/

## Què hi ha

- **Temari en 10 blocs** amb resums, taules de terminis i trampes freqüents, i el pla d'estudi de gener a setembre de 2027.
- **Cercador** a tot el temari (funciona sense accents).
- **Tests interactius** de cada bloc (225 preguntes) que es corregeixen sols amb la puntuació de l'examen (+1 encert, −0,25 error, 0 en blanc), i un test mixt de 20 preguntes a l'atzar.
- **Seguiment del progrés**: millor nota i últim intent per bloc, blocs estudiats i historial d'intents.
- **Repàs espaiat**: les preguntes fallades tornen al cap d'1, 3, 7, 15 i 30 dies.

El progrés es desa al navegador (localStorage). Per canviar de dispositiu, fes servir *Exporta / importa el progrés*.

## Com editar el temari

Cada bloc és un fitxer Markdown a [`contingut/`](contingut/) (`bloc1.md` … `bloc10.md`, i `pla.md`). Edita'l directament a GitHub i la web s'actualitza sola en un minut. L'historial de canvis de cada bloc queda als commits.

Perquè el test d'un bloc funcioni, conserva el format:

- La secció del test comença amb `## Test…` i les solucions amb `## Solucions`.
- Cada pregunta és `1. Enunciat` amb les opcions `- a) …` a sota (o en línia: `a) … b) … c) … d) …`).
- Les solucions són una taula `| núm. | lletra | per què |`.

Les marques *(comprova-ho)* es ressalten automàticament a la web: indiquen dades que cal verificar amb la normativa vigent.

## Avís

Els resums es basen en la normativa disponible fins al desembre del 2026. Comprova la normativa vigent i les bases de la convocatòria del 2027.
