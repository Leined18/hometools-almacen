# ADR-0005: Almacén no exige el rol HOGAR

- Estado: aceptado
- Fecha: 2026-12-26
- Cambia: [ADR-0001](0001-espacios-compartidos.md) y, para esta app, el ADR-008 de VitaTools

## Contexto

Para usar Almacén, un administrador tenía que dar a cada persona el rol `HOGAR`, aunque ya la hubieran invitado a un
espacio con un código. Daniel ha pedido que no haga falta.

## Decisión

- Basta con haber iniciado sesión. La API sigue validando el token (emisor, audiencia y firma).
- Lo que ve cada persona no cambia: solo los espacios de los que es miembro. Un espacio ajeno responde 404.
- La app deja de leer los roles del token.

## Consecuencias

- Invitar a alguien es más simple: cuenta y código.
- **Quien pueda crear una cuenta en Auth0 puede entrar y crear sus propios espacios**, que ocupan disco (hasta 100 MB
  de tiques por espacio y 20 espacios por persona). No ve datos de otros. Si el registro está abierto a cualquiera,
  hay que cerrarlo en Auth0 (*Disable Sign Ups*, y revisar los accesos sociales) o aceptar ese riesgo.
