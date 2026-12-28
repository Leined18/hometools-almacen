# ADR-0014: Cajas por lugar, arrastrar, repaso semanal y modo tienda

- Estado: aceptado
- Fecha: 2026-12-28

## Contexto

Cuatro ideas del buzón aceptadas por Daniel, más una petición suya: ordenar los objetos en cajas (lugar, categoría,
objetos), escanear diciendo antes dónde se guarda, repasar cinco cosas a la semana, una lista para usar en la tienda, y
arrastrar un producto para cambiarlo de sitio.

## Decisión

- **La caja es una vista, no un dato nuevo.** Lugar y categoría ya estaban en cada objeto. `facets` añade `shelves`:
  cuántos objetos hay por lugar y categoría. Con eso se pintan las cajas sin bajar los objetos.
- **Arrastrar guarda con el mismo `PUT` y su `If-Match`** que la ficha, y se puede deshacer. En el móvil se mantiene el
  dedo sobre el producto, para no confundirlo con desplazarse. Con teclado se cambia desde la ficha.
- **`stocked`, aparte de `counted`**, al apuntar un tique: sumar a lo que hay y descontar del presupuesto son cosas
  distintas. Ordenar un armario suma existencias sin gastar. Si no se dice, vale lo mismo que `counted`, así que quien ya
  usaba la API no nota nada.
- **El repaso se calcula al pedirlo**: cinco objetos que nadie ha tocado, primero los más olvidados. Solo se guarda cuándo
  se preguntó por cada uno (`item.checked_at`, migración V14). Es del espacio: lo que contesta una persona no se le
  pregunta a otra. La semana empieza el lunes. No hay tareas programadas.
- **El modo tienda guarda en el dispositivo** el carro y las compras por enviar, y las envía al volver la cobertura. Una
  compra que ya hizo otra persona (404) se da por hecha.
- **El orden de los pasillos se aprende** del orden en que se marcan las cosas, también en el dispositivo.

## Consecuencias

- El modo tienda hay que abrirlo con cobertura: no hay copia de la página para abrirla sin conexión.
- El orden aprendido no pasa de un móvil a otro.
- La campana de la portada pregunta a `GET /api/v1/checks`, con los avisos que ya consultaba.
- V14 solo añade una columna que admite nulos: la versión anterior sigue funcionando con ella.
