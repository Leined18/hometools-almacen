# ADR-0009: Invitar eligiendo a una persona

- Estado: aceptado
- Fecha: 2026-12-27

## Contexto

Para compartir un espacio había que pasar un código por otro medio. Daniel pidió poder elegir a quien ya usa la app.
Almacén no conoce a los usuarios de VitaTools: solo guarda a los miembros de cada espacio.

## Decisión

- **La lista la da Administración** (`GET /apps/admin/api/v1/people`), que ya habla con Auth0. La pide la interfaz con la
  sesión de quien mira: los dos servicios no se llaman entre sí.
- **Salen solo las personas con acceso a HomeTools**, y solo su nombre. Nunca el correo ni el identificador de Auth0.
- **Cada persona viaja como una clave**, la huella SHA-256 de su identificador con un prefijo fijo (`PersonKey`). Las dos
  apps la calculan igual, y Almacén reconoce con ella a quien inicia sesión.
- **Elegir no mete a nadie: invita.** La persona ve la invitación al abrir Almacén y la acepta o la rechaza. Hasta
  entonces no ve nada del espacio salvo su nombre y el de quien invita.
- **Caduca a los 30 días**, con un máximo de 20 pendientes por espacio. Solo invitan los propietarios, que pueden anularla.
- **El código sigue** para quien no sale en la lista y para Almacén sin el portal, donde no hay Administración.

## Consecuencias

- Quien tiene acceso a HomeTools puede ver el nombre de los demás que lo tienen. Si algún día hay desconocidos entre
  ellos, hará falta que cada uno decida si aparece.
- La clave no es secreta: quien conozca un identificador de Auth0 puede calcularla. Solo evita exponerlo.
- El aviso está dentro de Almacén: no llega por correo ni al móvil.
- La fórmula de la clave es un contrato entre dos repos. Cambiarla en uno solo deja las invitaciones sin destinatario.
