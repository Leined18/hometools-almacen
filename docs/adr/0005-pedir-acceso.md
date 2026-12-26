# ADR-0005: Pedir acceso a Almacén

- Estado: aceptado
- Fecha: 2026-12-26

## Contexto

Para usar Almacén hace falta el rol `HOGAR`. Hasta ahora, quien no lo tenía solo veía un error y debía buscar a un
administrador por su cuenta. Se llegó a quitar el rol (#8, nunca instalado), pero así cualquiera capaz de registrarse
en Auth0 podría crear espacios y ocupar disco.

## Decisión

- La API sigue exigiendo `HOGAR`.
- Quien entra sin el rol ve «Pedir acceso». La solicitud la guarda **Administración**, que es quien gestiona los roles:
  `PUT /apps/admin/api/v1/me/access/HOGAR`. El administrador la acepta (da el rol) o la rechaza allí.
- La llama el navegador, con el token de la propia persona, en el mismo servidor. El servicio de Almacén no depende de
  Administración.

## Consecuencias

- Un desconocido con cuenta puede pedir acceso (una sola solicitud pendiente), pero no entrar.
- El rol va dentro del token: tras aceptarla, esa persona debe cerrar sesión y volver a entrar.
- Con la app sola, sin gateway, Administración no está al lado: se explica que hay que hablar con un administrador.
