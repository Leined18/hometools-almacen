# ADR-0006: Gastos recurrentes

- Estado: aceptado
- Fecha: 2026-12-27

## Contexto

El wifi, el teléfono o un seguro se pagan cada cierto tiempo. Apuntarlos a mano cada mes es fácil de olvidar, y entonces
el presupuesto dice que queda más dinero del que hay.

## Decisión

- **Al llegar su fecha se apunta un gasto normal.** Así admite tique, se puede borrar solo el de un mes y, si sube el
  precio, los meses pasados no cambian.
- **Se apunta al mirar las cuentas, no con una tarea programada.** Si el servidor estuvo apagado, se apuntan todos los
  que falten, cada uno en su fecha. Se hace con el espacio bloqueado: dos personas a la vez no lo apuntan dos veces.
- **Lo del mes se aparta desde el día 1**, cobrado o por cobrar: lo que queda para comida y productos ya lo descuenta
  (cambiado el 2026-12-27; antes solo se restaba en la previsión). Ver ADR-0003.
- **El gasto que apunta se marca como fijo** (`FIXED`). Nadie puede marcarlo a mano. En los anteriores a ese cambio se
  dedujo por el nombre: los que se llaman igual que un gasto recurrente.
- **Cada 1, 2, 3, 6 o 12 meses.** Se guarda el día elegido: un cobro del 31 pasa por el 28 de febrero y vuelve al 31.
- **El primer cobro es hoy o más adelante**, nunca un día pasado (pedido por Daniel el 2026-12-27; antes se admitían los
  de este mes). El recibo que ya llegó se apunta como gasto suelto.
- **Los lleva cualquier miembro**, como los gastos sueltos. Quitarlo no borra lo ya apuntado.

## Consecuencias

- Consultar el presupuesto o los gastos puede escribir en la base de datos, solo cuando hay algún cobro pendiente.
- El importe es fijo. En un recibo que varía, como la luz, es una estimación: ese mes se borra el gasto y se apunta el
  real.
