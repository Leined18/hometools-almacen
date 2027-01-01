# ADR-0015: Lugares con imagen propia y varias etiquetas por objeto

- Estado: aceptado
- Fecha: 2026-12-29

## Contexto

Daniel pidió añadir, cambiar y eliminar lugares desde las propias cajas, sin ir a los ajustes, y darles imagen: estantería,
nevera, caja fuerte, armario, cajón o una foto suya. También quiso etiquetas sin límite, con buscador, y no ver categorías
que no usa.

## Decisión

- **Un lugar tiene un dibujo o una foto, no los dos** (V15). El dibujo es un código (`SHELF`, `FRIDGE`…); la imagen está
  en la interfaz. Las fotos se guardan en la base de datos, pequeñas, y cada lugar conserva las que se le añadan.
- **Eliminar un lugar pregunta qué hacer con sus cosas**: pasarlas a otro o dejarlas «Sin colocar». Esa caja no es un
  lugar: son los objetos sin ninguno, y por eso siempre está y no se puede borrar.
- **Las etiquetas son texto del objeto**, como ya lo eran la categoría y el lugar: no hay una pantalla para crearlas y
  desaparecen cuando nadie las usa. La categoría se queda como la principal, la que ordena dentro de la caja.
- **Solo se enseña lo que se usa.** Las categorías de ejemplo se sugieren al escribir la primera; después, las propias.

## Consecuencias

- V15 solo añade tablas y columnas que admiten nulos. Volver a la versión anterior deja sin ver imágenes y etiquetas.
- Las fotos ocupan en la copia de seguridad.
