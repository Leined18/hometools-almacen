# ADR-0004: Caducidad por tandas y tiques en la base de datos

- Estado: propuesto
- Fecha: 2026-12-26

## Contexto

Una casa quiere saber qué caduca pronto, aunque compre lo mismo varias veces con fechas distintas, y guardar la foto o el
PDF de sus tiques.

## Decisión

- **La cantidad del objeto sigue siendo una sola.** Aparte se guarda cuánto de ella caduca cada día; el resto no tiene
  fecha. Las fechas nunca suman más de lo que hay.
- **Al gastar, se va primero lo que antes caduca**, y al final lo que no tiene fecha. Si se gastó otra tanda, se corrige
  al editar el objeto.
- **«Caduca pronto» son 7 días** e incluye lo ya caducado. Hoy es el día de la casa (`HOMETOOLS_TIME_ZONE`).
- **Los tiques van en PostgreSQL**, no en una carpeta ni en un servicio de archivos: así entran en la copia cifrada
  diaria y se borran con su espacio, sin más piezas que mantener.
- **Un tique vale para varias compras y gastos; cada uno tiene como máximo un tique.** Se guarda y se une en una sola
  petición, para que no queden archivos sueltos.
- **Topes: 5 MB por archivo y 100 MB por espacio.** Las copias se guardan 30 días, así que cada MB cuenta 30 veces.
- **La interfaz reduce las fotos antes de subirlas**: ocupan mucho menos y pierden los datos ocultos, como el lugar donde
  se hicieron.
- **El tipo sale del contenido del archivo**, no de lo que diga el navegador, y se sirve siempre como descarga.
- **No se leen solos**: el importe lo pone la persona. (Cambia en [ADR-0007](0007-escanear-tiques.md): ahora también se
  pueden escanear.)

## Consecuencias

- Un tique puede llevar datos personales. Solo lo abren los miembros del espacio y los registros solo anotan su
  identificador.
- Si los tiques llegan a llenar los 100 MB de forma habitual, habrá que pasarlos a un almacén de archivos con su propia
  copia de seguridad.
