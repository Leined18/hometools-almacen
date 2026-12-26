# ADR-0001: Espacios compartidos dentro de la app

- Estado: aceptado
- Fecha: 2026-12-23

## Contexto

El rol `HOGAR` dice quién puede usar HomeTools, pero no separa unas casas de otras. Almacén necesita que varias personas
compartan un inventario sin ver el de las demás.

## Opciones

| Opción | A favor | En contra |
|---|---|---|
| Inventario personal | lo más simple | no sirve a una casa ni a una empresa |
| Auth0 Organizations | grupos ya hechos | depende del plan contratado, ata los grupos al proveedor y hay que gestionarlos en su panel |
| **Espacios en la base de datos de la app** | sin coste, los gestiona cada persona, funciona también sin el portal | hay que programar miembros e invitaciones |

## Decisión

- Un **espacio** es una casa o una empresa. Una persona puede estar en varios (hasta 20).
- Dos papeles: `OWNER` gestiona el espacio (personas, campos propios, borrarlo) y `MEMBER` usa el inventario. Siempre
  queda al menos un propietario.
- Se entra con un **código** de 10 caracteres, de un solo uso, que caduca en 7 días. Solo se guarda su huella. No se
  envían correos: quien invita pasa el código como quiera, y la app no necesita saber el correo de nadie.
- Toda consulta pasa por `SpaceAccess`. A quien no es miembro se le responde 404, para no revelar que el espacio existe.

## Consecuencias

- La persona invitada necesita también el rol `HOGAR` en su cuenta. Lo pide desde la app y se lo da un administrador de
  VitaTools ([ADR-0005](0005-pedir-acceso.md)).
- El rol `ADMIN` de la plataforma no abre ningún espacio.
- Si otra app del hogar necesita los mismos grupos, se extraerán a un servicio común. Hacerlo ahora, con una sola app,
  sería adelantarse.
