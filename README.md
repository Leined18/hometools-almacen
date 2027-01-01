# hometools-almacen

**Almacén**: qué tienes, dónde está y cuánto queda, compartido con tu casa o tu empresa. Es el primer módulo de
HomeTools, la familia del hogar de VitaTools.

- **Espacios** compartidos: una casa o una empresa. Un propietario invita eligiendo a una persona de VitaTools, que
  tiene que aceptar, o con un código de un solo uso. También puede eliminar el espacio desde «Mis espacios» o desde los
  ajustes, escribiendo su nombre para confirmar.
- **Objetos** con cantidad (unidades, gramos o mililitros), lugar, categoría, precio, notas y los **campos propios** que
  defina cada espacio. Se ven agrupados por categoría, y las categorías y lugares ya usados se eligen de un toque.
  Las que sobran se eliminan en los ajustes del espacio, sin borrar sus objetos.
- **Cajas**: cada lugar es una caja; al abrirla se ven sus categorías y sus objetos. Un objeto se arrastra a otro lugar o
  categoría, y se puede deshacer. Los lugares se añaden, cambian y eliminan ahí mismo, con dibujo o foto propia, y cada
  caja dice cuánto dinero tiene y cuánto lleva ahorrado ([ADR-0015](docs/adr/0015-lugares-con-imagen-y-etiquetas.md) y
  [ADR-0014](docs/adr/0014-cajas-arrastrar-repaso-y-modo-tienda.md)).
- **Dos minutos a la semana**: cinco preguntas de un toque sobre lo que nadie ha tocado, también desde la campana.
- **Casa o empresa**: cada una con su portada, sus palabras, sus categorías y sus listas; una empresa ve además lo que
  valen sus existencias ([ADR-0012](docs/adr/0012-casa-y-empresa.md)).
- **Etiquetas** sin límite en cada objeto y en las listas, con buscador para filtrar.
- **Listas de compras**: se empieza con una y se añaden hasta doce, de un modelo (ropa, muebles, oficina…) o inventadas, y
  se pasa de una a otra como páginas. Se eligen varias cosas para comprarlas a la vez y el precio sube o baja de euro en
  euro. Al comprar algo, entra en el almacén en su sitio. Lo que empieza a escasear se apunta solo.
- **Comprado**: el histórico se limpia sin perder las cuentas, y lo eliminado se puede recuperar
  ([ADR-0016](docs/adr/0016-listas-propias-y-limpiar-lo-comprado.md)).
- **Modo tienda**: la lista en grande, para una mano. Sigue funcionando si se pierde la cobertura y aprende el orden en que
  se recorre la tienda.
- **Presupuesto mensual** del espacio, repartido por lugares si se quiere: primero se restan los gastos fijos,
  como el wifi, y se ve cuánto queda para comida y productos y si llega para la lista. Los fijos se apuntan solos al
  llegar su fecha. Al empezar el mes se pregunta con cuánto se cuenta, se propone el reparto según lo que se gasta y lo que
  sobra en cada lugar se acumula ([ADR-0017](docs/adr/0017-presupuesto-que-se-confirma-y-ahorra.md)). Los caprichos y extras van aparte de los demás gastos. Avisa, nunca impide comprar.
- **Caducidad** por tandas: cada compra guarda su fecha y se gasta primero lo que antes caduca. Avisa con 7 días.
- **Tiques y facturas**: una foto o un PDF para una o varias compras y gastos.
- **Escanear un tique**: lee la foto en el propio dispositivo y apunta todas sus compras de una vez, descontándolas del
  presupuesto o solo como referencia. Distingue objetos de **servicios** y guarda el **comercio**, con el gasto en cada uno.
- **Códigos de barras**: pasa los productos por delante de la cámara (o elige una foto) y se apuntan; la próxima vez ya se
  reconocen. Con la misma cámara se hace la foto del tique, que pone precio y fecha a lo escaneado. Lee también el precio de la etiqueta, recuerda el último y deja elegir categoría y lugar. El código del
  tique da la fecha y el total exactos si es el QR de Hacienda, y avisa si ese tique ya estaba apuntado.
- **Fotos**: al escanear un producto se guarda la de su envase, del catálogo público, o una hecha con la cámara. Se ven en
  grande en la lista y en la ficha; la que no llegue al escanear la busca la app después. Sin foto, sale una figura en 3D según
  lo que sea (`ui/src/app/item-art.css`; las imágenes, en `ui/src/art/`).
- Avisa de lo que **queda poco** y sale en el buscador de la portada de VitaTools.

Funciona de dos formas con la misma imagen:

- **Sola**, como aplicación independiente: `http://localhost:8091/`. También detrás del gateway, en `/apps/almacen/`, desde
  donde se instala como app propia en el móvil o el PC («Instalar», `ui/public/app.webmanifest`).
- **Dentro del portal**, detrás del gateway: `http://localhost:8080/apps/almacen/`.

Forma parte de la familia HomeTools de [VitaTools](https://github.com/Leined18/HealthTools). El contrato que cumple
cada app está en el ADR-001 de ese repo.

## Contrato de app enchufable

| Qué | Dónde | Acceso |
|---|---|---|
| Interfaz web | `/` | pública (el login lo hace la propia interfaz) |
| Manifiesto para el portal | `GET /manifest` | público |
| API REST | `/api/v1/...` | token de Auth0 |
| OpenAPI | `/v3/api-docs`, `/swagger-ui.html` | público |
| Salud y métricas | `:9091/actuator/health` (`/liveness`, `/readiness`), `:9091/actuator/prometheus` | puerto de gestión, solo red interna |
| Base de datos propia | PostgreSQL, migraciones Flyway | solo la app |
| Sesión dentro del portal | pide el token al portal por `postMessage` (ADR-004 del paraguas) | sin login propio ni ventanas emergentes |
| Volver donde estabas al recargar | cuenta su sección al portal con `healthtools:place` | un mensaje por cambio, solo al portal |
| Instalarse como app propia | `ui/public/app.webmanifest` e `icons/` | públicos; sin service worker: necesita conexión |

## API

Toda la API exige el rol `HOGAR`, también para leer. Quien no lo tiene puede pedirlo desde la propia app, y un
administrador lo acepta en Administración ([ADR-0005](docs/adr/0005-pedir-acceso.md)). Además, cada persona solo ve los espacios de los que es miembro:
para quien no lo es, un espacio o un objeto ajeno responde 404, como si no existiera.

| Método | Ruta | Quién | Notas |
|---|---|---|---|
| `GET`, `POST` | `/api/v1/spaces` | cualquiera | mis espacios; crear uno (quien lo crea es propietario) |
| `POST` | `/api/v1/spaces/join` | cualquiera | entrar con un código |
| `PUT`, `DELETE` | `/api/v1/spaces/{id}` | propietarios | cambiar nombre y tipo; borrar con todo su contenido |
| `POST` | `/api/v1/spaces/{id}/invitations` | propietarios | código de un solo uso, 7 días |
| `GET`, `POST` | `/api/v1/spaces/{id}/person-invitations` | propietarios | invitaciones a personas concretas, 30 días ([ADR-0009](docs/adr/0009-invitar-a-una-persona.md)) |
| `DELETE` | `/api/v1/spaces/{id}/person-invitations/{invitationId}` | propietarios | anularla |
| `GET` | `/api/v1/invitations` | cualquiera | las que he recibido |
| `POST`, `DELETE` | `/api/v1/invitations/{id}/accept`, `/api/v1/invitations/{id}` | quien la recibe | aceptar; rechazar |
| `GET` | `/api/v1/spaces/{id}/members` | miembros | |
| `PUT`, `DELETE` | `/api/v1/spaces/{id}/members/{memberId}` | propietarios | cambiar el rol; sacar. Cualquiera puede salir él mismo |
| `GET` | `/api/v1/spaces/{id}/fields` | miembros | campos propios |
| `POST`, `DELETE` | `/api/v1/spaces/{id}/fields[/{fieldId}]` | propietarios | borrar uno borra sus valores |
| `GET`, `POST` | `/api/v1/spaces/{id}/places` | miembros | lugares; también se crean solos al escribirlos en un objeto |
| `POST`, `DELETE` | `/api/v1/spaces/{id}/places/{placeId}/photos[/{photoId}]` | propietarios | fotos del lugar; con `photoId` en el `PUT` se elige cuál se ve |
| `PUT`, `DELETE` | `/api/v1/spaces/{id}/places/{placeId}` | propietarios | cambiar nombre y dibujo; borrar pasa sus cosas a `?moveTo=` o las deja sin colocar |
| `GET` | `/api/v1/spaces/{id}/items?q=&category=&location=&unplaced=&uncategorized=&low=&expiring=&page=&size=` | miembros | búsqueda sin tildes ni mayúsculas, por categoría y nombre; con `expiring`, primero lo que antes caduca |
| `GET` | `/api/v1/spaces/{id}/facets` | miembros | categorías en uso (objetos y lista de compras), lugares, cuántos objetos hay por lugar y categoría (`shelves`), cuántos quedan poco o caducan pronto, y lo que vale lo que hay |
| `DELETE` | `/api/v1/spaces/{id}/categories?name=` | propietarios | la quita de los objetos y de las listas, que quedan sin categoría; lo ya comprado la conserva |
| `POST` | `/api/v1/spaces/{id}/items` | miembros | el número del objeto lo asigna la app |
| `GET`, `PUT`, `DELETE` | `/api/v1/items/{id}` | miembros | `PUT` con `If-Match` (ETag): 412 si otra persona lo cambió antes |
| `POST` | `/api/v1/items/{id}/quantity` | miembros | `{"delta": -1}`; seguro aunque dos personas lo hagan a la vez |
| `GET` | `/api/v1/checks` | cualquiera | espacios míos con el repaso de esta semana sin terminar |
| `GET` | `/api/v1/spaces/{id}/checks` | miembros | las preguntas que quedan esta semana, cinco como mucho |
| `POST` | `/api/v1/items/{id}/check` | miembros | `{"quantity": 2}`: cuántos quedan; sin cantidad, «esta semana no» |
| `GET`, `POST` | `/api/v1/spaces/{id}/lists` | miembros | las listas del espacio; crear una, hasta doce: `{"template": "CLOTHES", "name": "Ropa", "icon": "shirt"}` |
| `PUT`, `DELETE` | `/api/v1/spaces/{id}/lists/{code}` | miembros | cambiarla; al borrarla, lo suyo pasa a la habitual, que no se borra |
| `GET`, `POST` | `/api/v1/spaces/{id}/shopping` | miembros | lo pendiente; para añadir basta `name`: lo demás se toma del objeto que se llame igual. `list`: el código de una lista del espacio, o la habitual si falta; `detail`: talla, medidas o modelo |
| `PUT`, `DELETE` | `/api/v1/shopping/{id}` | miembros | `PUT` con `If-Match`; `DELETE` lo quita sin comprarlo |
| `POST` | `/api/v1/shopping/{id}/purchase` | miembros | `{"quantity": 6, "total": 6.60, "location": "Nevera", "expiresOn": "2027-01-15"}`; devuelve el objeto |
| `GET` | `/api/v1/spaces/{id}/purchases?cleared=&page=&size=` | miembros | histórico, primero lo más reciente; con `cleared=true`, lo eliminado |
| `PUT` | `/api/v1/spaces/{id}/purchases/cleared`, `/api/v1/purchases/{id}/cleared` | miembros | limpiar todo; eliminar o recuperar una. Siguen contando en el presupuesto |
| `POST` | `/api/v1/spaces/{id}/purchases` | miembros | un tique entero, todo o nada: `{"merchant": "Mercadona", "purchasedOn": "2026-12-20", "counted": true, "lines": [{"name": "Leche", "quantity": 6, "unit": "UNIT", "total": 6.60, "service": false, "barcode": "8480000109019"}]}`; con `counted: false`, solo referencia; con `stocked: true` además, suma a lo que hay sin tocar el presupuesto. `code`: huella SHA-256 del código del tique |
| `GET` | `/api/v1/spaces/{id}/purchases/scanned?code=` | miembros | lo ya apuntado del tique con esa huella; vacío si es nuevo |
| `GET` | `/api/v1/spaces/{id}/barcodes/{código}` | miembros | qué producto es: como se guardó aquí o, si es nuevo, como lo llama el catálogo público |
| `GET` | `/api/v1/spaces/{id}/merchants?month=AAAA-MM` | miembros | gasto por comercio, de más a menos; sin mes, desde siempre |
| `PUT` | `/api/v1/purchases/{id}/total` | miembros | corrige lo pagado: `{"total": 6.60}` |
| `GET` | `/api/v1/spaces/{id}/budget?month=AAAA-MM` | miembros | cuentas del mes (por defecto, el actual): `fixed` son los gastos fijos y `spendable`, lo que queda tras ellos; de los pasados, solo el gasto |
| `GET` | `/api/v1/spaces/{id}/budget/suggestion?amount=` | miembros | qué porcentaje dar a cada lugar según lo gastado |
| `PUT`, `DELETE` | `/api/v1/spaces/{id}/budget` | propietarios | `{"amount": 400, "shares": [{"placeId": "…", "percentage": 60}]}` |
| `GET`, `POST` | `/api/v1/spaces/{id}/expenses?month=AAAA-MM` | miembros | gastos sueltos: `{"concept": "Cena fuera", "amount": 35, "kind": "EXTRA"}`; `kind` es `OTHER` si no se dice |
| `DELETE` | `/api/v1/expenses/{id}` | miembros | borra también su tique, si no es de nada más |
| `PUT`, `DELETE` | `/api/v1/items/{id}/photo` | miembros | poner, cambiar o quitar la foto de un objeto: `file` (JPEG, PNG o WebP de hasta 300 KB) y `fromCatalog` |
| `GET` | `/api/v1/photos/{id}` | miembros | la foto, con el id que trae su objeto en `photo` |
| `GET`, `POST` | `/api/v1/spaces/{id}/recurring-expenses` | miembros | gastos que se repiten: `{"concept": "Wifi", "amount": 30, "everyMonths": 1, "nextOn": "2027-01-05"}` |
| `PUT`, `DELETE` | `/api/v1/recurring-expenses/{id}` | miembros | cambiarlo vale desde el próximo cobro; lo ya apuntado se queda |
| `POST` | `/api/v1/spaces/{id}/receipts` | miembros | `multipart/form-data`: `file` (JPEG, PNG, WebP o PDF, hasta 5 MB), `purchaseIds` y `expenseIds` |
| `GET`, `DELETE` | `/api/v1/receipts/{id}` | miembros | el archivo; quitarlo no borra sus compras ni gastos |
| `GET` | `/search?q=&limit=` | cualquiera | buscador universal (ADR-006 de VitaTools), en todos mis espacios |

La cantidad es siempre un entero en la medida del objeto (`UNIT`, `GRAM`, `MILLILITER`); el precio va por unidad, kilo o
litro.

Los errores siguen Problem Details (RFC 9457), con `errors` por campo y `traceId`.

## Arrancarla sola con Docker

```bash
cp .env.example .env        # pon una contraseña
docker compose up --build
```

Abre <http://localhost:8091/>. La base de datos no publica puerto: solo la app llega a ella.

## Desarrollo

Requisitos: Java 21, Node 22 y PostgreSQL (o Docker).

```bash
# Base de datos local en el puerto 5434
docker run -d --name almacen-db -p 5434:5432 -e POSTGRES_DB=almacen \
  -e POSTGRES_USER=almacen -e POSTGRES_PASSWORD=dev postgres:16-alpine

# API en http://localhost:8091
DATABASE_PASSWORD=dev ./mvnw spring-boot:run

# Interfaz con recarga en caliente en http://localhost:4200 (redirige /api a 8091)
cd ui && npm ci && npm start
```

Pruebas:

```bash
./mvnw verify          # formato (Spotless), unitarias, API con seguridad (H2) y PostgreSQL real (Testcontainers)
./mvnw spotless:apply  # corrige el formato Java
cd ui && npm test      # interfaz (Vitest)
npm run format         # corrige el formato de la interfaz (Prettier)
```

## Operación

| Qué | Dónde |
|---|---|
| Salud | `http://<app>:9091/actuator/health/liveness` y `/readiness` (la usa el `HEALTHCHECK` de la imagen) |
| Métricas | `http://<app>:9091/actuator/prometheus`, con la etiqueta `application` e histograma de tiempos |
| Logs | salida estándar; en la imagen, JSON (ECS) con `traceId` y `spanId`. Sin nombres, códigos ni consultas: solo identificadores |
| Trazas | OpenTelemetry; se envían si se define `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT` |

El puerto de gestión (`MANAGEMENT_PORT`, 9091) no se publica ni pasa por el gateway. En el puerto público
`/actuator` no existe. El panel de Grafana y la guía de operación están en el repo paraguas
(`docs/operacion.md`).

## Publicación

La CI publica `ghcr.io/leined18/hometools-almacen` al fusionar en `main` (`sha-<commit>`, `main`) y
al etiquetar `v1.2.3` (`1.2.3`, `1.2`), tras analizar la imagen con Grype. La firma con cosign es opcional:
crea las claves con `cosign generate-key-pair` y guarda `COSIGN_PRIVATE_KEY` y `COSIGN_PASSWORD` en los
secretos del repo (detalles en `docs/operacion.md` del paraguas).

## Auth0

Usa la misma aplicación SPA que el portal, así que la sesión es la misma. En el panel de Auth0, la
aplicación necesita estas URLs además de las del portal:

- **Allowed Callback URLs** y **Allowed Logout URLs**: `http://localhost:8080/apps/almacen/`, `http://localhost:8091/`
- **Allowed Web Origins**: `http://localhost:8091`

Dentro del portal el login se abre en una ventana emergente (una redirección sacaría al usuario del marco).

## Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `DATABASE_URL` / `DATABASE_USER` / `DATABASE_PASSWORD` | `jdbc:postgresql://localhost:5434/almacen`, `almacen`, vacío | base de datos |
| `AUTH0_ISSUER_URI` | `https://leined-dev.eu.auth0.com/` | emisor de tokens (https obligatorio) |
| `AUTH0_AUDIENCE` | `https://health-tools-api` | audiencia exigida |
| `API_DOCS_ENABLED` | `true` | OpenAPI y Swagger UI; `false` en un servidor público |
| `AUTH0_ROLES_CLAIM` | `permissions` | claim con los roles |
| `AUTH0_JWK_SET_URI` | `<emisor>/.well-known/jwks.json` | otra URL para las claves públicas |
| `HOMETOOLS_CORS_ALLOWED_ORIGINS` | 4200, 8080, 8091 de localhost | orígenes permitidos |
| `HOMETOOLS_TIME_ZONE` | `Europe/Madrid` | dónde empieza y acaba cada mes del presupuesto |
| `MANAGEMENT_PORT` | `9091` | puerto interno de Actuator (salud y métricas) |
| `DATABASE_CONNECTION_TIMEOUT_MS` | `5000` | cuánto espera una conexión a la base de datos antes de fallar |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | proporción de peticiones con traza |
| `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT` | vacío (no envía) | destino OTLP de las trazas; no la definas vacía |
| `OTLP_METRICS_ENABLED` | `false` | envía también las métricas por OTLP |
| `ALMACEN_PRODUCTS_URL` | `https://world.openfoodfacts.org` | catálogo que da el nombre de un producto nuevo por su código de barras; vacío para no consultarlo |
| `ALMACEN_PUBLIC_ROUTE` | `/apps/almacen/` | ruta que anuncia el manifiesto |

## Arquitectura

Hexagonal: el dominio no depende de Spring.

```
domain/          Space, Member, InvitationCode, CustomField, Place, Item, ShoppingEntry, Purchase, Budget... y los puertos de salida
application/     SpaceService, CustomFieldService, PlaceService, ItemService, ShoppingService, BudgetService,
                 PersonInvitationService (casos de uso),
                 SpaceAccess (quién puede qué) y Restocker (qué se repone solo)
infrastructure/
  persistence/   JPA y los adaptadores de los puertos
  web/           controladores REST, buscador, manifiesto, Problem Details, ETags
  config/        seguridad OIDC, CORS, OpenAPI
ui/              Angular 22 sin router: almacen (marco), inventory (objetos), shopping* y purchase* (compras), budget* y expense* (presupuesto), space-* (espacios)
```

Decisiones: [ADR-0001](docs/adr/0001-espacios-compartidos.md) (espacios compartidos e invitaciones),
[ADR-0002](docs/adr/0002-lista-de-compras.md) (lista de compras, lugares y unidades) y [ADR-0003](docs/adr/0003-presupuesto.md) (presupuesto).
Los gastos recurrentes, en [ADR-0006](docs/adr/0006-gastos-recurrentes.md); escanear tiques, en
[ADR-0007](docs/adr/0007-escanear-tiques.md); códigos de barras, en [ADR-0008](docs/adr/0008-codigos-de-barras.md); fotos de los objetos, en
[ADR-0010](docs/adr/0010-fotos-de-los-objetos.md); invitar a una persona, en
[ADR-0009](docs/adr/0009-invitar-a-una-persona.md).

## Datos y privacidad

- Se guarda lo mínimo de cada persona: su identificador de Auth0 (`sub`) y el nombre que elija para su grupo. Al salir
  del espacio se borran los dos. El correo no se pide ni se guarda, y el `sub` no se expone en la API.
- De los códigos de invitación solo se guarda su huella SHA-256. De una invitación a una persona, su nombre y una clave
  derivada de su identificador.
- El histórico de compras y los gastos no guardan quién los hizo: no hace falta para llevar las cuentas de la casa.
- El registro de auditoría (`audit`) anota la acción, el identificador del objeto y el `sub`, nunca el contenido.
- Del código de un tique solo se guarda su huella SHA-256: puede llevar el NIF de quien vende.
- El código de barras de un producto nuevo se envía a Open Food Facts desde el servidor, sin ningún dato de quién pregunta.
  Se apaga con `ALMACEN_PRODUCTS_URL` vacía.
- Lo que se busca no se guarda ni se escribe en los logs.
- Los objetos se guardan sin cifrar por campo (no son datos de salud): cifra el disco del servidor.
- Cabeceras de seguridad: CSP estricta sin scripts en línea (`'wasm-unsafe-eval'` solo permite el WebAssembly del lector de tiques) y `frame-ancestors` limitado al portal, sin cookies de sesión.
