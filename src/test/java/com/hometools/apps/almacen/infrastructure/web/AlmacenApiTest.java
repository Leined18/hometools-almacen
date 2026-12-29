package com.hometools.apps.almacen.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.hometools.apps.almacen.application.CatalogPhotos;
import com.hometools.apps.almacen.application.PhotoService;
import com.hometools.apps.almacen.application.ReceiptService;
import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.CatalogProduct;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

/** La API completa: seguridad, espacios compartidos, inventario, campos propios y buscador (H2 + Flyway). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class AlmacenApiTest {

    private static final String SPACES = "/api/v1/spaces";
    private static final String DRILL = """
            {"name": "Taladro", "category": "Herramientas", "location": "Garaje, estantería 2",
             "notes": "Con maletín", "quantity": 3, "minQuantity": 1, "price": 89.9}
            """;

    private static final ZoneId HOME = ZoneId.of("Europe/Madrid");
    private static final MockMultipartFile PDF =
            new MockMultipartFile("file", "tique.pdf", "application/pdf", "%PDF-1.7 tique".getBytes());

    private static final MockMultipartFile JPEG =
            new MockMultipartFile("file", new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 7});

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private CatalogPhotos catalogPhotos;

    @MockitoBean
    private ProductCatalog catalog;

    private String space;

    @BeforeEach
    void anaHasASpace() throws Exception {
        when(catalog.find(any())).thenReturn(CatalogProduct.UNKNOWN);
        for (String table : new String[] {"shopping_entry", "item", "space"}) {
            jdbc.update("DELETE FROM " + table);
        }
        space = SPACES + "/" + createSpace("ana", "Mi casa");
    }

    @Test
    void onlyTheHomeRoleGetsIn() throws Exception {
        for (String path : new String[] {SPACES, space + "/items", "/search?q=taladro"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            for (String role : new String[] {"ADMIN", "THERAPIST"}) {
                mvc.perform(get(path).with(user("ana", role))).andExpect(status().isForbidden());
            }
        }
    }

    @Test
    void outsidersCannotTellThatASpaceExists() throws Exception {
        String item = createItem(DRILL);
        String member = space + "/members/" + memberId("Ana");
        String entry = "/api/v1/shopping/" + addToList("{\"name\": \"Pan\"}");
        String place = space + "/places/" + placeId("Garaje, estantería 2");
        String expense = addExpense("{\"concept\": \"Fontanero\", \"amount\": 60}");
        String wifi = addRecurring(30, 1, LocalDate.now(HOME));
        purchase(addToList("{\"name\": \"Sal\"}"), "{\"quantity\": 1}");
        String bought = purchaseId("Sal");
        String receipt = addReceipt(PDF, "purchaseIds", bought);

        for (AbstractMockHttpServletRequestBuilder<?> request : new AbstractMockHttpServletRequestBuilder<?>[] {
            get(space + "/items"),
            get(space + "/facets"),
            get(space + "/checks"),
            json(post(item + "/check"), "{\"quantity\": 1}"),
            get(space + "/members"),
            get(space + "/fields"),
            get(space + "/places"),
            get(space + "/shopping"),
            get(space + "/purchases"),
            get(space + "/budget"),
            get(space + "/merchants"),
            get(space + "/barcodes/8480000109019"),
            get(space + "/purchases/scanned").param("code", "a".repeat(64)),
            get(space + "/expenses"),
            json(put(space + "/budget"), "{\"amount\": 1}"),
            delete(space + "/budget"),
            json(post(space + "/expenses"), "{\"concept\": \"X\", \"amount\": 1}"),
            delete("/api/v1/expenses/" + expense),
            get(space + "/recurring-expenses"),
            json(post(space + "/recurring-expenses"), recurring(30, 1, LocalDate.now(HOME))),
            json(put("/api/v1/recurring-expenses/" + wifi), recurring(30, 1, LocalDate.now(HOME))),
            delete("/api/v1/recurring-expenses/" + wifi),
            json(put("/api/v1/purchases/" + bought + "/total"), "{\"total\": 1}"),
            json(post(space + "/purchases"), "{\"counted\": true, \"lines\": [{\"name\": \"X\", \"quantity\": 1}]}"),
            multipart(space + "/receipts").file(PDF).param("purchaseIds", bought),
            get("/api/v1/receipts/" + receipt),
            delete("/api/v1/receipts/" + receipt),
            json(post(space + "/places"), "{\"name\": \"X\"}"),
            json(put(place), "{\"name\": \"X\"}"),
            delete(place),
            delete(space + "/categories").param("name", "Herramientas"),
            json(post(space + "/shopping"), "{\"name\": \"X\"}"),
            json(put(entry), "{\"name\": \"X\", \"quantity\": 1, \"unit\": \"UNIT\"}"),
            json(post(entry + "/purchase"), "{\"quantity\": 1}"),
            delete(entry),
            get(item),
            delete(item),
            delete(space),
            delete(member),
            post(space + "/invitations"),
            get(space + "/person-invitations"),
            json(post(space + "/person-invitations"), "{\"person\": \"%s\", \"name\": \"X\"}".formatted(key("luis"))),
            delete(space + "/person-invitations/" + UUID.randomUUID()),
            json(post(space + "/items"), DRILL),
            json(put(item), DRILL),
            json(post(item + "/quantity"), "{\"delta\": 1}"),
            json(put(member), "{\"role\": \"MEMBER\"}"),
            json(put(space), "{\"name\": \"Mía\", \"kind\": \"HOME\"}"),
            json(post(space + "/fields"), "{\"name\": \"X\", \"type\": \"TEXT\"}")
        }) {
            as("eva", request).andExpect(status().isNotFound());
        }
        as("eva", get("/search").param("q", "taladro")).andExpect(jsonPath("$", hasSize(0)));
        as("eva", get(SPACES)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void anInvitationWorksOnceAndSharesTheInventory() throws Exception {
        String item = createItem(DRILL);
        String code = invite();

        join("luis", code.toLowerCase())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Mi casa"))
                .andExpect(jsonPath("$.role").value("MEMBER"));
        join("eva", code).andExpect(status().isNotFound());

        as("luis", json(post(item + "/quantity"), "{\"delta\": -2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity").value(1))
                .andExpect(jsonPath("$.low").value(true));
        as("ana", get(item)).andExpect(jsonPath("$.quantity").value(1));
        as("ana", get(space + "/members"))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].me").value(true))
                .andExpect(jsonPath("$[0].userId").doesNotExist());
    }

    @Test
    void anInvitedPersonGetsInOnlyIfTheyAccept() throws Exception {
        String invitation = invitePerson("luis");
        invitePerson("luis", "Luis")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/already-invited"));
        as("luis", get(SPACES)).andExpect(jsonPath("$", hasSize(0)));
        as("luis", get("/api/v1/invitations"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].space").value("Mi casa"))
                .andExpect(jsonPath("$[0].invitedBy").value("Ana"));

        // Para otra persona no existe.
        String accept = "/api/v1/invitations/" + invitation + "/accept";
        as("eva", get("/api/v1/invitations")).andExpect(jsonPath("$", hasSize(0)));
        as("eva", json(post(accept), "{\"memberName\": \"Eva\"}")).andExpect(status().isNotFound());
        as("eva", delete("/api/v1/invitations/" + invitation)).andExpect(status().isNotFound());

        as("luis", json(post(accept), "{\"memberName\": \"Luis\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MEMBER"));
        as("luis", json(post(accept), "{\"memberName\": \"Luis\"}")).andExpect(status().isNotFound());
        as("ana", get(space + "/members")).andExpect(jsonPath("$[1].person").value(key("luis")));
        as("ana", get(space + "/person-invitations")).andExpect(jsonPath("$", hasSize(0)));
        as("luis", get(space + "/person-invitations")).andExpect(status().isForbidden());
        invitePerson("luis", "Luis").andExpect(status().isConflict());
    }

    @Test
    void anInvitationToAPersonCanBeDeclinedCancelledOrExpire() throws Exception {
        as("luis", delete("/api/v1/invitations/" + invitePerson("luis"))).andExpect(status().isNoContent());
        as("ana", get(space + "/person-invitations")).andExpect(jsonPath("$", hasSize(0)));

        as("ana", delete(space + "/person-invitations/" + invitePerson("luis"))).andExpect(status().isNoContent());
        as("luis", get("/api/v1/invitations")).andExpect(jsonPath("$", hasSize(0)));

        String old = invitePerson("luis");
        jdbc.update(
                "UPDATE person_invitation SET expires_at = ?",
                Timestamp.from(Instant.now().minusSeconds(1)));
        as("luis", get("/api/v1/invitations")).andExpect(jsonPath("$", hasSize(0)));
        as("luis", json(post("/api/v1/invitations/" + old + "/accept"), "{\"memberName\": \"Luis\"}"))
                .andExpect(status().isNotFound());
        invitePerson("luis", "Luis").andExpect(status().isCreated());

        as("ana", json(post(space + "/person-invitations"), "{\"person\": \"auth0|luis\", \"name\": \"Luis\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.person").exists());
    }

    @Test
    void joiningTwiceKeepsTheCodeForSomeoneElse() throws Exception {
        String code = invite();

        join("ana", code)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/already-member"));
        join("luis", code).andExpect(status().isOk());
    }

    @Test
    void expiredInvitationsDoNotWork() throws Exception {
        String code = invite();
        jdbc.update("UPDATE space_invitation SET expires_at = TIMESTAMP WITH TIME ZONE '2020-01-01 00:00:00+00'");

        join("luis", code).andExpect(status().isNotFound());
    }

    @Test
    void membersCannotManageTheSpace() throws Exception {
        createItem(DRILL);
        join("luis", invite());

        for (AbstractMockHttpServletRequestBuilder<?> request : new AbstractMockHttpServletRequestBuilder<?>[] {
            delete(space),
            post(space + "/invitations"),
            delete(space + "/members/" + memberId("Ana")),
            json(put(space + "/members/" + memberId("luis")), "{\"role\": \"OWNER\"}"),
            json(put(space), "{\"name\": \"Mía\", \"kind\": \"HOME\"}"),
            json(put(space + "/places/" + placeId("Garaje, estantería 2")), "{\"name\": \"X\"}"),
            delete(space + "/places/" + placeId("Garaje, estantería 2")),
            delete(space + "/categories").param("name", "Herramientas"),
            json(post(space + "/fields"), "{\"name\": \"X\", \"type\": \"TEXT\"}")
        }) {
            as("luis", request)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.type").value("https://hometools.org/problems/owner-required"));
        }
    }

    @Test
    void thereIsAlwaysAnOwner() throws Exception {
        String ana = space + "/members/" + memberId("Ana");
        as("ana", delete(ana))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/last-owner"));
        as("ana", json(put(ana), "{\"role\": \"MEMBER\"}")).andExpect(status().isConflict());

        join("luis", invite());
        as("ana", json(put(space + "/members/" + memberId("luis")), "{\"role\": \"OWNER\"}"))
                .andExpect(status().isNoContent());
        as("ana", delete(ana)).andExpect(status().isNoContent());

        as("ana", get(space + "/items")).andExpect(status().isNotFound());
        as("luis", get(space + "/members")).andExpect(jsonPath("$", hasSize(1)));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM space_member WHERE user_id = 'auth0|ana'", Integer.class))
                .isZero();
    }

    @Test
    void itemsRunTheWholeLifecycle() throws Exception {
        String item = createItem(DRILL);

        as("ana", get(item))
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.number").value(1))
                .andExpect(jsonPath("$.price").value(89.90))
                .andExpect(jsonPath("$.low").value(false));

        as("ana", json(put(item), DRILL.replace("Taladro", "Taladro nuevo")).header("If-Match", "\"0\""))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"1\""));
        as("ana", json(put(item), DRILL).header("If-Match", "\"0\""))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/stale-version"));

        as("ana", json(post(item + "/quantity"), "{\"delta\": -4}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.delta").exists());

        as("ana", delete(item)).andExpect(status().isNoContent());
        as("ana", get(item))
                .andExpect(status().isNotFound())
                // Con el traceId se encuentran los logs y la traza de esta petición.
                .andExpect(jsonPath("$.traceId").value(matchesPattern("[0-9a-f]{32}")));

        // Los números no se reutilizan: una etiqueta vieja nunca apunta a otra cosa.
        as("ana", get(createItem(DRILL))).andExpect(jsonPath("$.number").value(2));
    }

    @Test
    void filtersAndSuggestsWhatIsInUse() throws Exception {
        createItem(DRILL);
        createItem("{\"name\": \"Jamón\", \"category\": \"Despensa\", \"quantity\": 0, \"minQuantity\": 1}");
        createItem("{\"name\": \"Ámbar 100%\", \"quantity\": 1}");

        // Por categoría y, al final, lo que no tiene.
        assertFound("", "Jamón", "Taladro", "Ámbar 100%");
        assertFound("q=jamon", "Jamón");
        assertFound("q=ESTANTERIA taladro", "Taladro");
        assertFound("q=100%", "Ámbar 100%");
        assertFound("q=_");
        assertFound("category=herramientas", "Taladro");
        assertFound("location=garaje, estantería 2", "Taladro");
        assertFound("low=true", "Jamón");
        assertFound("unplaced=true", "Jamón", "Ámbar 100%");
        assertFound("uncategorized=true", "Ámbar 100%");
        assertFound("size=2&page=1", "Ámbar 100%");
        as("ana", get(space + "/items").param("size", "500")).andExpect(status().isBadRequest());

        // Las de la lista de compras también se ofrecen, sin repetir.
        addToList("{\"name\": \"Champú\", \"category\": \"Higiene\"}");
        addToList("{\"name\": \"Pan\", \"category\": \"Despensa\"}");
        as("ana", get(space + "/facets"))
                .andExpect(jsonPath("$.categories", contains("Despensa", "Herramientas", "Higiene")))
                .andExpect(jsonPath("$.locations", hasSize(1)))
                .andExpect(jsonPath("$.shelves", hasSize(3)))
                .andExpect(jsonPath("$.shelves[?(@.category == 'Herramientas')].location")
                        .value("Garaje, estantería 2"))
                .andExpect(jsonPath("$.shelves[?(@.category == 'Herramientas')].items")
                        .value(1))
                .andExpect(jsonPath("$.lowCount").value(1));
    }

    @Test
    void deletingACategoryKeepsItsItemsWithoutIt() throws Exception {
        String drill = createItem(DRILL);
        createItem("{\"name\": \"Llave\", \"category\": \"herramientas\", \"quantity\": 1}");
        createItem("{\"name\": \"Jamón\", \"category\": \"Despensa\", \"quantity\": 1}");
        addToList("{\"name\": \"Brocas\", \"category\": \"Herramientas\"}");
        purchase(addToList("{\"name\": \"Lija\", \"category\": \"Lijas\"}"), "{\"quantity\": 1}");
        String other = SPACES + "/" + createSpace("ana", "Taller");
        as("ana", json(post(other + "/items"), DRILL)).andExpect(status().isCreated());

        as("ana", delete(space + "/categories").param("name", "HERRAMIENTAS")).andExpect(status().isNoContent());
        as("ana", delete(space + "/categories").param("name", "Lijas")).andExpect(status().isNoContent());

        as("ana", get(drill))
                .andExpect(jsonPath("$.category").isEmpty())
                .andExpect(jsonPath("$.location").value("Garaje, estantería 2"))
                .andExpect(jsonPath("$.quantity").value(3));
        assertFound("q=herramientas");
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$[0].category").isEmpty());
        as("ana", get(space + "/facets")).andExpect(jsonPath("$.categories", contains("Despensa")));
        // Lo comprado es historia, y los demás espacios no se tocan.
        as("ana", get(space + "/purchases")).andExpect(content().string(containsString("Lijas")));
        as("ana", get(other + "/facets")).andExpect(jsonPath("$.categories", contains("Herramientas")));
        as("ana", delete(space + "/categories")).andExpect(status().isBadRequest());
    }

    @Test
    void thingsHaveAsManyTagsAsNeededAndAreFoundByAnyOfThem() throws Exception {
        String milk = createItem("""
                {"name": "Leche", "category": "Comida", "tags": ["nivel 1", " Desayuno ", "comida", ""], "quantity": 1}
                """);
        createItem("{\"name\": \"Pan\", \"tags\": [\"Desayuno\"], \"quantity\": 1}");
        String entry = addToList("{\"name\": \"Leche\"}");

        // Sin repetir ni vacías; si no hay principal, lo es la primera.
        as("ana", get(milk))
                .andExpect(jsonPath("$.category").value("Comida"))
                .andExpect(jsonPath("$.tags", contains("Desayuno", "nivel 1")));
        assertFound("category=desayuno", "Leche", "Pan");
        assertFound("q=NIVEL", "Leche");
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$[0].tags", hasSize(2)));
        as("ana", get(space + "/facets"))
                .andExpect(jsonPath("$.categories", contains("Comida", "Desayuno")))
                .andExpect(jsonPath("$.tags", contains("Desayuno", "nivel 1")));

        // Al eliminar la principal, la siguiente ocupa su sitio.
        as("ana", delete(space + "/categories").param("name", "comida")).andExpect(status().isNoContent());
        as("ana", get(milk))
                .andExpect(jsonPath("$.category").value("Desayuno"))
                .andExpect(jsonPath("$.tags", contains("nivel 1")));
        as("ana", delete(space + "/categories").param("name", "nivel 1")).andExpect(status().isNoContent());
        as("ana", get(space + "/shopping"))
                .andExpect(jsonPath("$[0].category").value("Desayuno"))
                .andExpect(jsonPath("$[0].tags", hasSize(0)));

        // Lo que se compra por primera vez entra con las suyas.
        String jam = addToList("{\"name\": \"Mermelada\", \"category\": \"Comida\", \"tags\": [\"nivel 2\"]}");
        as("ana", get(purchase(jam, "{\"quantity\": 1}"))).andExpect(jsonPath("$.tags", contains("nivel 2")));
        as("ana", delete("/api/v1/shopping/" + entry)).andExpect(status().isNoContent());
    }

    @Test
    void aPlaceShowsADrawingOrOneOfItsPhotos() throws Exception {
        as("ana", json(post(space + "/places"), "{\"name\": \"Nevera\", \"picture\": \"FRIDGE\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.picture").value("FRIDGE"));
        createItem("{\"name\": \"Leche\", \"quantity\": 1, \"location\": \"Nevera\"}");
        String fridge = space + "/places/" + placeId("Nevera");

        String first = shownPhoto(as("ana", multipart(fridge + "/photos").file(JPEG)));
        String second = shownPhoto(as("ana", multipart(fridge + "/photos").file(JPEG)));
        as("ana", get("/api/v1/photos/" + first))
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(JPEG.getBytes()));
        as("eva", get("/api/v1/photos/" + first)).andExpect(status().isNotFound());
        as("eva", multipart(fridge + "/photos").file(JPEG)).andExpect(status().isNotFound());
        as("ana", multipart(fridge + "/photos").file(PDF)).andExpect(status().isBadRequest());

        // Cambiar solo el nombre no cambia cómo se ve.
        as("ana", json(put(fridge), "{\"name\": \"Frigorífico\"}"))
                .andExpect(jsonPath("$.photoId").value(second))
                .andExpect(jsonPath("$.photos", contains(first, second)));
        as("ana", json(put(fridge), look("SAFE", first)))
                .andExpect(jsonPath("$.photoId").value(first));
        as("ana", json(put(fridge), look("SAFE", UUID.randomUUID().toString()))).andExpect(status().isBadRequest());

        // Al quitar la que se ve, vuelve el dibujo.
        as("ana", delete(fridge + "/photos/" + first))
                .andExpect(jsonPath("$.photoId").isEmpty())
                .andExpect(jsonPath("$.picture").value("SAFE"))
                .andExpect(jsonPath("$.photos", contains(second)));
        for (int i = 0; i < 5; i++) {
            as("ana", multipart(fridge + "/photos").file(JPEG)).andExpect(status().isCreated());
        }
        as("ana", multipart(fridge + "/photos").file(JPEG)).andExpect(status().isConflict());

        // Se borra con sus fotos, y lo que había queda sin colocar.
        as("ana", delete(fridge)).andExpect(status().isNoContent());
        assertFound("unplaced=true", "Leche");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM place_photo", Integer.class))
                .isZero();
    }

    private static String look(String picture, String photoId) {
        return "{\"name\": \"Frigorífico\", \"picture\": \"%s\", \"photoId\": \"%s\"}".formatted(picture, photoId);
    }

    private static String shownPhoto(ResultActions answer) throws Exception {
        return JsonPath.read(body(answer.andExpect(status().isCreated())), "$.photoId");
    }

    @Test
    void placesAreSharedRenamedAndEmptiedWithoutLosingItems() throws Exception {
        String item = createItem(DRILL);
        String kitchen = placeId(addPlace("Cocina"));
        // «cocina » es el mismo lugar que «Cocina»: se guarda como ya estaba.
        as("ana", get(createItem("{\"name\": \"Sal\", \"quantity\": 1, \"location\": \"cocina \"}")))
                .andExpect(jsonPath("$.location").value("Cocina"));
        as("ana", json(post(space + "/places"), "{\"name\": \"COCINA\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/duplicate-place"));

        String garage = placeId("Garaje, estantería 2");
        as("ana", json(put(space + "/places/" + garage), "{\"name\": \"Trastero\"}"))
                .andExpect(status().isOk());
        as("ana", get(item)).andExpect(jsonPath("$.location").value("Trastero"));
        assertFound("q=trastero", "Taladro");
        assertFound("q=garaje");
        as("ana", json(put(space + "/places/" + garage), "{\"name\": \"cocina\"}"))
                .andExpect(status().isConflict());

        addToList("{\"name\": \"Brocas\", \"location\": \"Trastero\"}");
        as("ana", delete(space + "/places/" + garage).param("moveTo", kitchen)).andExpect(status().isNoContent());
        as("ana", get(item)).andExpect(jsonPath("$.location").value("Cocina"));
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$[0].location").value("Cocina"));

        as("ana", delete(space + "/places/" + kitchen)).andExpect(status().isNoContent());
        assertFound("unplaced=true", "Taladro", "Sal");
        as("ana", get(space + "/places")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void buyingStoresTheItemWhereItWasAndKeepsTheHistory() throws Exception {
        // Nuevo y sin lugar: entra en el almacén sin colocar.
        String milk = purchase(
                addToList("{\"name\": \"Leche\", \"category\": \"Comida\"}"), "{\"quantity\": 6, \"total\": 6.6}");
        as("ana", get(milk))
                .andExpect(jsonPath("$.quantity").value(6))
                .andExpect(jsonPath("$.price").value(1.10))
                .andExpect(jsonPath("$.location").isEmpty());
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));

        String placed = "{\"name\": \"Leche\", \"category\": \"Comida\", \"location\": \"Nevera\", \"quantity\": 1,"
                + " \"price\": 1.10}";
        as("ana", json(put(milk), placed)).andExpect(status().isOk());

        // La segunda vez basta el nombre: recuerda lugar, categoría y precio, y suma al mismo objeto.
        as("ana", json(post(space + "/shopping"), "{\"name\": \"leche\", \"quantity\": 2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.location").value("Nevera"))
                .andExpect(jsonPath("$.category").value("Comida"))
                .andExpect(jsonPath("$.estimate").value(2.20))
                .andExpect(jsonPath("$.automatic").value(false));
        String again = purchase(entryId("Leche"), "{\"quantity\": 2}");

        assertThat(again).isEqualTo(milk);
        as("ana", get(milk))
                .andExpect(jsonPath("$.quantity").value(3))
                .andExpect(jsonPath("$.price").value(1.10))
                .andExpect(jsonPath("$.location").value("Nevera"));
        as("ana", delete(milk)).andExpect(status().isNoContent());
        as("ana", get(space + "/purchases"))
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[0].location").value("Nevera"))
                .andExpect(jsonPath("$.items[0].total").isEmpty())
                .andExpect(jsonPath("$.items[1].total").value(6.60));
    }

    @Test
    void aWholeReceiptCountsInItsMonthStocksAndClearsTheList() throws Exception {
        String milk = createItem("{\"name\": \"Leche\", \"location\": \"Nevera\", \"quantity\": 1, \"price\": 1}");
        addToList("{\"name\": \"Pan\"}");
        addToList("{\"name\": \"Sal\"}");

        record(true, null, """
                {"name": "leche", "quantity": 6, "total": 6.6}, {"name": "Pan", "quantity": 1, "total": 0.9},
                {"name": "Pan", "quantity": 1, "total": 0.9},
                {"name": "Plátano", "quantity": 842, "unit": "GRAM", "total": 1.68}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].name").value("Leche"))
                .andExpect(jsonPath("$[0].location").value("Nevera"))
                .andExpect(jsonPath("$[0].counted").value(true));

        as("ana", get(milk))
                .andExpect(jsonPath("$.quantity").value(7))
                .andExpect(jsonPath("$.price").value(1.10));
        as("ana", get(space + "/items").param("q", "pan"))
                .andExpect(jsonPath("$.items[0].quantity").value(2));
        as("ana", get(space + "/shopping"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Sal"));
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.spent").value(10.08));

        // Un tique del mes pasado cuenta en ese mes, no en este.
        LocalDate before = YearMonth.now(HOME).minusMonths(1).atEndOfMonth();
        record(true, before, "{\"name\": \"Aceite\", \"quantity\": 1, \"total\": 5}")
                .andExpect(status().isCreated());
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.spent").value(10.08));
        as("ana", get(space + "/budget").param("month", YearMonth.from(before).toString()))
                .andExpect(jsonPath("$.spent").value(5.0));
    }

    @Test
    void aReferenceChangesNeitherTheStockNorTheListNorTheBudget() throws Exception {
        String milk = createItem("{\"name\": \"Leche\", \"quantity\": 2, \"price\": 1.2}");
        addToList("{\"name\": \"Pan\"}");

        record(false, null, """
                {"name": "Leche", "quantity": 6, "total": 6}, {"name": "Pan", "quantity": 2, "total": 1.8},
                {"name": "Sal", "quantity": 1}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$[1].counted").value(false));

        as("ana", get(milk))
                .andExpect(jsonPath("$.quantity").value(2))
                .andExpect(jsonPath("$.price").value(1.2));
        as("ana", get(space + "/items").param("q", "pan"))
                .andExpect(jsonPath("$.items[0].quantity").value(0))
                .andExpect(jsonPath("$.items[0].price").value(0.9));
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(1)));
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.spent").value(0))
                .andExpect(jsonPath("$.unpricedBought").value(0));
        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.totalItems").value(3));
    }

    @Test
    void whatWasAlreadyAtHomeIsStockedWithoutTouchingTheBudget() throws Exception {
        addToList("{\"name\": \"Arroz\"}");
        as("ana", json(post(space + "/purchases"), """
                                {"counted": false, "stocked": true, "lines": [
                                  {"name": "Arroz", "quantity": 3, "total": 3, "category": "Comida", "location": "Cocina"}]}""")).andExpect(status().isCreated());

        as("ana", get(space + "/items").param("location", "cocina"))
                .andExpect(jsonPath("$.items[0].quantity").value(3))
                .andExpect(jsonPath("$.items[0].category").value("Comida"));
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.spent").value(0));
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void eachWeekAsksAboutWhatNobodyHasTouched() throws Exception {
        for (int i = 1; i <= 7; i++) {
            createItem("{\"name\": \"Cosa %d\", \"quantity\": 3, \"minQuantity\": 1}".formatted(i));
        }
        as("ana", get("/api/v1/checks")).andExpect(jsonPath("$", hasSize(0)));
        // La 7 es la que lleva más tiempo sin tocarse.
        jdbc.update("UPDATE item SET updated_at = DATEADD('DAY', -20 - item_number, updated_at)");

        as("ana", get("/api/v1/checks"))
                .andExpect(jsonPath("$[0].space").value("Mi casa"))
                .andExpect(jsonPath("$[0].pending").value(5));
        as("bea", get("/api/v1/checks")).andExpect(jsonPath("$", hasSize(0)));
        ResultActions questions = as("ana", get(space + "/checks"))
                .andExpect(jsonPath("$[0].name").value("Cosa 7"));
        List<String> ids = JsonPath.read(body(questions), "$[*].id");

        // Sigue igual: ni cambia el objeto ni su versión.
        answer(ids.get(0), "3").andExpect(jsonPath("$.version").value(0));
        // Quedaba menos: también entra en la lista de compras.
        answer(ids.get(1), "1").andExpect(jsonPath("$.quantity").value(1));
        assertLists("GROCERIES");
        // No se sabe: no se insiste esta semana.
        answer(ids.get(2), "null").andExpect(jsonPath("$.quantity").value(3));
        answer(ids.get(3), "-1").andExpect(status().isBadRequest());

        as("ana", get(space + "/checks")).andExpect(jsonPath("$", hasSize(2)));
        answer(ids.get(3), "3");
        answer(ids.get(4), "3");
        as("ana", get("/api/v1/checks")).andExpect(jsonPath("$", hasSize(0)));

        // A la semana siguiente vuelve, y empieza por lo que quedó sin preguntar.
        jdbc.update("UPDATE item SET checked_at = DATEADD('DAY', -7, checked_at)");
        as("ana", get(space + "/checks"))
                .andExpect(jsonPath("$", hasSize(5)))
                .andExpect(jsonPath("$[0].name").value("Cosa 2"));
    }

    private ResultActions answer(String item, String quantity) throws Exception {
        return as("ana", json(post("/api/v1/items/" + item + "/check"), "{\"quantity\": " + quantity + "}"));
    }

    @Test
    void servicesArePaidButNotStoredAndMerchantsAddUp() throws Exception {
        recordAt(
                        "Taller Paco",
                        true,
                        "{\"name\": \"Cambio de aceite\", \"quantity\": 1, \"total\": 40, \"service\": true},"
                                + " {\"name\": \"Filtro\", \"quantity\": 1, \"total\": 12}")
                .andExpect(jsonPath("$[0].service").value(true))
                .andExpect(jsonPath("$[0].itemId").isEmpty())
                .andExpect(jsonPath("$[1].service").value(false));
        recordAt("TALLER PACO", true, "{\"name\": \"Filtro\", \"quantity\": 1, \"total\": 10}")
                .andExpect(jsonPath("$[0].merchant").value("Taller Paco"));
        recordAt("Ikea", false, "{\"name\": \"Mesa\", \"quantity\": 1, \"total\": 90}");

        as("ana", get(space + "/items")).andExpect(jsonPath("$.totalItems").value(2));
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.spent").value(62.0));
        as("ana", get(space + "/merchants").param("month", YearMonth.now(HOME).toString()))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name").value("Taller Paco"))
                .andExpect(jsonPath("$[0].total").value(62.0))
                .andExpect(jsonPath("$[1].total").value(0));
        as("ana", get(space + "/merchants")).andExpect(jsonPath("$", hasSize(2)));
        as(
                        "ana",
                        get(space + "/merchants")
                                .param(
                                        "month",
                                        YearMonth.now(HOME).minusMonths(1).toString()))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void aProductIsRecognisedByItsBarcodeOnceBought() throws Exception {
        String milk = space + "/barcodes/8480000109019";
        when(catalog.find(new Barcode("8480000109019")))
                .thenReturn(new CatalogProduct("Leche entera Hacendado", new byte[] {1, 2, 3}, true));
        as("ana", get(milk))
                .andExpect(jsonPath("$.name").value("Leche entera Hacendado"))
                .andExpect(jsonPath("$.catalogPhoto").value("AQID"))
                .andExpect(jsonPath("$.known").value(false));

        record(true, null, "{\"name\": \"Leche\", \"quantity\": 1, \"barcode\": \"8480000109019\"}")
                .andExpect(status().isCreated());
        as("ana", get(milk))
                .andExpect(jsonPath("$.name").value("Leche"))
                .andExpect(jsonPath("$.unit").value("UNIT"))
                .andExpect(jsonPath("$.known").value(true));

        // Si resulta que era otra cosa, manda lo último; al borrar el objeto se olvida.
        record(true, null, "{\"name\": \"Nata\", \"quantity\": 1, \"barcode\": \"8480000109019\"}");
        as("ana", get(milk)).andExpect(jsonPath("$.name").value("Nata"));
        jdbc.update("DELETE FROM item WHERE name = 'Nata'");
        as("ana", get(milk)).andExpect(jsonPath("$.known").value(false));
    }

    @Test
    void aScannedProductKeepsItsCategoryPlaceAndPrice() throws Exception {
        String line = "{\"name\": \"Leche\", \"quantity\": 2, \"total\": 1.8, \"barcode\": \"8480000109019\"%s}";
        String milk = space + "/barcodes/8480000109019";
        record(true, null, line.formatted(", \"category\": \"Comida\", \"location\": \"Despensa\""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$[0].location").value("Despensa"));
        as("ana", get(milk))
                .andExpect(jsonPath("$.category").value("Comida"))
                .andExpect(jsonPath("$.location").value("Despensa"))
                .andExpect(jsonPath("$.price").value(0.9));

        // Sin decir nada se queda como estaba; un lugar que ya existe no se duplica.
        record(true, null, line.formatted("")).andExpect(status().isCreated());
        as("ana", get(milk)).andExpect(jsonPath("$.location").value("Despensa"));
        record(false, null, line.formatted(", \"category\": \"Bebidas\", \"location\": \"DESPENSA\""));
        as("ana", get(milk))
                .andExpect(jsonPath("$.category").value("Bebidas"))
                .andExpect(jsonPath("$.location").value("Despensa"));
        as("ana", get(space + "/places")).andExpect(jsonPath("$", hasSize(1)));

        record(true, null, line.formatted(", \"category\": \"" + "x".repeat(81) + "\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['lines[0].category']").exists());
    }

    @Test
    void anItemHasOnePhotoThatOnlyItsSpaceSees() throws Exception {
        String item = createItem("{\"name\": \"Leche\", \"quantity\": 1}");
        String first = photoId(
                as("ana", putPhoto(item, JPEG).param("fromCatalog", "true")).andExpect(status().isOk()));
        as("ana", get("/api/v1/photos/" + first))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(header().string("Cache-Control", containsString("private")))
                .andExpect(content().bytes(JPEG.getBytes()));
        as("ana", get(item)).andExpect(jsonPath("$.photo.fromCatalog").value(true));
        for (var request : List.of(get("/api/v1/photos/" + first), putPhoto(item, JPEG), delete(item + "/photo"))) {
            as("eva", request).andExpect(status().isNotFound());
        }

        // Otra foto es otro id; editar o gastar el objeto no la pierde.
        String second = photoId(as("ana", putPhoto(item, JPEG)));
        as("ana", get("/api/v1/photos/" + first)).andExpect(status().isNotFound());
        as("ana", json(post(item + "/quantity"), "{\"delta\": 1}"))
                .andExpect(jsonPath("$.photo.id").value(second))
                .andExpect(jsonPath("$.photo.fromCatalog").value(false));

        // La del catálogo no quita la que puso la casa.
        as("ana", putPhoto(item, JPEG).param("fromCatalog", "true"))
                .andExpect(jsonPath("$.photo.id").value(second));

        as("ana", putPhoto(item, PDF)).andExpect(status().isBadRequest());
        var big = new MockMultipartFile("file", Arrays.copyOf(JPEG.getBytes(), 300 * 1024 + 1));
        as("ana", putPhoto(item, big)).andExpect(status().isBadRequest());

        as("ana", delete(item + "/photo")).andExpect(jsonPath("$.photo").isEmpty());
        as("ana", putPhoto(item, JPEG)).andExpect(status().isOk());
        as("ana", delete(item)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM item_photo", Integer.class))
                .isZero();
    }

    @Test
    void whatWasScannedGetsItsCatalogPhotoLater() throws Exception {
        record(true, null, "{\"name\": \"Leche\", \"quantity\": 1, \"barcode\": \"8480000109019\"}");
        String milk = "/api/v1/items/" + jdbc.queryForObject("SELECT id FROM item WHERE name = 'Leche'", String.class);

        // El catálogo no contesta: no se da por perdida.
        when(catalog.find(any())).thenReturn(CatalogProduct.UNAVAILABLE);
        catalogPhotos.fill();
        as("ana", get(milk)).andExpect(jsonPath("$.photo").isEmpty());

        when(catalog.find(any())).thenReturn(new CatalogProduct("Leche", JPEG.getBytes(), true));
        catalogPhotos.fill();
        as("ana", get(milk)).andExpect(jsonPath("$.photo.fromCatalog").value(true));

        // Quien la quita no la vuelve a ver.
        as("ana", delete(milk + "/photo")).andExpect(jsonPath("$.photo").isEmpty());
        catalogPhotos.fill();
        as("ana", get(milk)).andExpect(jsonPath("$.photo").isEmpty());
    }

    @Test
    void theSearchForAPhotoEnds() throws Exception {
        record(true, null, "{\"name\": \"Leche\", \"quantity\": 1, \"barcode\": \"8480000109019\"}");
        when(catalog.find(any())).thenReturn(CatalogProduct.UNAVAILABLE);
        for (int i = 0; i < 9; i++) {
            catalogPhotos.fill();
        }
        verify(catalog, times(5)).find(any());
    }

    @Test
    void aSpaceCannotFillUpWithPhotos() throws Exception {
        String item = createItem("{\"name\": \"Leche\", \"quantity\": 1}");
        String other = createItem("{\"name\": \"Pan\", \"quantity\": 1}");
        as("ana", putPhoto(item, JPEG)).andExpect(status().isOk());
        jdbc.update("UPDATE item_photo SET size_bytes = ?", PhotoService.MAX_SPACE_BYTES);
        as("ana", putPhoto(other, JPEG)).andExpect(status().isConflict());
        // Cambiar la que ocupa el sitio sí se puede.
        as("ana", putPhoto(item, JPEG)).andExpect(status().isOk());
    }

    private static MockMultipartHttpServletRequestBuilder putPhoto(String item, MockMultipartFile file) {
        return multipart(HttpMethod.PUT, item + "/photo").file(file);
    }

    private static String photoId(ResultActions answer) throws Exception {
        return JsonPath.read(answer.andReturn().getResponse().getContentAsString(), "$.photo.id");
    }

    @Test
    void barcodesAreCheckedAndShopOnesStayHome() throws Exception {
        as("ana", get(space + "/barcodes/123")).andExpect(status().isBadRequest());
        record(true, null, "{\"name\": \"Pan\", \"quantity\": 1, \"barcode\": \"x\"}")
                .andExpect(status().isBadRequest());
        as("ana", get(space + "/barcodes/2412345012345"))
                .andExpect(jsonPath("$.name").isEmpty());
        verify(catalog, never()).find(any());
    }

    @Test
    void aReceiptAlreadyRecordedIsFoundByItsCode() throws Exception {
        String code = "0f".repeat(32);
        String receipt = "{\"counted\": true, \"merchant\": \"Lidl\", \"code\": \"%s\","
                + " \"lines\": [{\"name\": \"Pan\", \"quantity\": 1},"
                + " {\"name\": \"Envío\", \"quantity\": 1, \"service\": true}]}";
        as("ana", get(space + "/purchases/scanned").param("code", code)).andExpect(jsonPath("$", hasSize(0)));

        as("ana", json(post(space + "/purchases"), receipt.formatted(code))).andExpect(status().isCreated());
        // Corregir una compra no olvida de qué tique era.
        as("ana", json(put("/api/v1/purchases/" + purchaseId("Pan") + "/total"), "{\"total\": 1}"));

        as("ana", get(space + "/purchases/scanned").param("code", code))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].merchant").value("Lidl"));
        as("ana", json(post(space + "/purchases"), receipt.formatted("https://ejemplo")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aReceiptWithAMistakeSavesNothingAndSaysWhere() throws Exception {
        createItem("{\"name\": \"Harina\", \"quantity\": 500, \"unit\": \"GRAM\"}");

        record(true, null, "{\"name\": \"Pan\", \"quantity\": 1}, {\"name\": \"Harina\", \"quantity\": 1}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['lines[1].unit']").exists());
        record(true, null, "{\"name\": \"Pan\", \"quantity\": 1}, {\"name\": \" \", \"quantity\": 0, \"total\": 1.234}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['lines[1].name']").exists())
                .andExpect(jsonPath("$.errors['lines[1].quantity']").exists())
                .andExpect(jsonPath("$.errors['lines[1].total']").exists());
        record(true, LocalDate.now(HOME).plusDays(1), "{\"name\": \"Pan\", \"quantity\": 1}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.purchasedOn").exists());
        record(true, null, "").andExpect(status().isBadRequest());

        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.totalItems").value(0));
        as("ana", get(space + "/items")).andExpect(jsonPath("$.totalItems").value(1));
    }

    @Test
    void theListRejectsDuplicatesStaleEditsAndImpossiblePurchases() throws Exception {
        createItem("{\"name\": \"Harina\", \"quantity\": 500, \"unit\": \"GRAM\", \"price\": 1.2}");
        as("ana", json(post(space + "/shopping"), "{\"name\": \"Harina\", \"quantity\": 2, \"unit\": \"UNIT\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.unit").exists());
        String flour = addToList("{\"name\": \"Harina\"}");
        as("ana", get(space + "/shopping"))
                .andExpect(jsonPath("$[0].quantity").value(1000))
                .andExpect(jsonPath("$[0].unit").value("GRAM"))
                .andExpect(jsonPath("$[0].estimate").value(1.20));
        as("ana", json(post(space + "/shopping"), "{\"name\": \"HARINA\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/already-listed"));

        String edit = "{\"name\": \"Harina\", \"quantity\": 250, \"unit\": \"GRAM\", \"priority\": \"HIGH\","
                + " \"neededBy\": \"2027-01-05\", \"later\": true}";
        as("ana", json(put("/api/v1/shopping/" + flour), edit).header("If-Match", "\"0\""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.neededBy").value("2027-01-05"))
                .andExpect(jsonPath("$.estimate").isEmpty());
        as("ana", json(put("/api/v1/shopping/" + flour), edit).header("If-Match", "\"0\""))
                .andExpect(status().isPreconditionFailed());

        for (String bad : new String[] {"{\"quantity\": 0}", "{\"quantity\": 1, \"total\": -1}", "{}"}) {
            as("ana", json(post("/api/v1/shopping/" + flour + "/purchase"), bad))
                    .andExpect(status().isBadRequest());
        }
        String bought = purchase(flour, "{\"quantity\": 250, \"total\": 0.5}");
        as("ana", get(bought))
                .andExpect(jsonPath("$.quantity").value(750))
                .andExpect(jsonPath("$.price").value(2.00));
        as("ana", json(post("/api/v1/shopping/" + flour + "/purchase"), "{\"quantity\": 1}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void aSpaceStartsWithOneListAndCreatesTheOthers() throws Exception {
        as("ana", get(space + "/lists"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code").value("GROCERIES"))
                .andExpect(jsonPath("$[0].usual").value(true));
        addList("CLOTHES", "Ropa");
        String pets = addList(null, "Mascotas");

        addToList("{\"name\": \"Pan\"}");
        String shirt = addToList("{\"name\": \"Camisa blanca\", \"list\": \"CLOTHES\", \"detail\": \" Talla M \"}");
        addToList("{\"name\": \"Pienso\", \"list\": \"%s\"}".formatted(pets));
        // Una propuesta que este espacio no tiene va a la habitual; lo que no es ninguna, se rechaza.
        addToList("{\"name\": \"Sartén\", \"list\": \"KITCHENWARE\"}");
        assertLists("GROCERIES", "CLOTHES", pets, "GROCERIES");
        as("ana", json(post(space + "/shopping"), "{\"name\": \"Silla\", \"list\": \"CARS\"}"))
                .andExpect(status().isBadRequest());

        // Al comprarla entra en el almacén con su clase y su talla, aunque no se clasificara.
        as("ana", get(purchase(shirt, "{\"quantity\": 1}")))
                .andExpect(jsonPath("$.category").value("Ropa"))
                .andExpect(jsonPath("$.notes").value("Talla M"));

        as("ana", json(put(space + "/lists/" + pets), "{\"name\": \"Gato\", \"icon\": \"drop\"}"))
                .andExpect(jsonPath("$.name").value("Gato"));
        as("ana", json(put(space + "/lists/" + pets), "{\"name\": \"ropa\", \"icon\": \"drop\"}"))
                .andExpect(status().isConflict());
        as("ana", json(put(space + "/lists/" + pets), "{\"name\": \"Gato\", \"icon\": \"<b>\"}"))
                .andExpect(status().isBadRequest());

        // Al borrarla, lo apuntado pasa a la habitual, que no se puede borrar.
        as("ana", delete(space + "/lists/" + pets)).andExpect(status().isNoContent());
        assertLists("GROCERIES", "GROCERIES", "GROCERIES");
        as("ana", delete(space + "/lists/GROCERIES")).andExpect(status().isConflict());
        as("ana", delete(space + "/lists/" + pets)).andExpect(status().isNotFound());
        as("eva", get(space + "/lists")).andExpect(status().isNotFound());

        for (int i = 3; i <= 12; i++) {
            addList(null, "Lista " + i);
        }
        as("ana", json(post(space + "/lists"), "{\"name\": \"Otra\", \"icon\": \"gift\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void aBusinessHasItsOwnUsualList() throws Exception {
        addToList("{\"name\": \"Harina\"}");
        addList("CLOTHES", "Ropa");
        addToList("{\"name\": \"Delantal\", \"list\": \"CLOTHES\"}");
        as("ana", json(put(space), "{\"name\": \"Panadería\", \"kind\": \"BUSINESS\"}"))
                .andExpect(status().isOk());

        // Cambia la habitual, con lo que tenía; las demás son de la persona.
        as("ana", get(space + "/lists")).andExpect(jsonPath("$[*].name", contains("Mercancía", "Ropa")));
        assertLists("STOCK", "CLOTHES");
        addToList("{\"name\": \"Levadura\"}");
        assertLists("STOCK", "CLOTHES", "STOCK");

        // Lo que escasea se repone desde la lista de su categoría, si la hay.
        createItem("{\"name\": \"Folios\", \"category\": \"papelería\", \"quantity\": 1, \"minQuantity\": 2}");
        addList("OFFICE", "Oficina");
        createItem("{\"name\": \"Sobres\", \"category\": \"papelería\", \"quantity\": 1, \"minQuantity\": 2}");
        assertLists("STOCK", "CLOTHES", "STOCK", "STOCK", "OFFICE");

        // Un nombre propio se conserva.
        as("ana", json(put(space + "/lists/STOCK"), "{\"name\": \"Obrador\", \"icon\": \"pot\"}"))
                .andExpect(status().isOk());
        as("ana", json(put(space), "{\"name\": \"Mi casa\", \"kind\": \"HOME\"}"))
                .andExpect(status().isOk());
        as("ana", get(space + "/lists"))
                .andExpect(jsonPath("$[0].code").value("GROCERIES"))
                .andExpect(jsonPath("$[0].name").value("Obrador"));
    }

    @Test
    void whatWasBoughtCanBeClearedAndRecovered() throws Exception {
        purchase(addToList("{\"name\": \"Pan\"}"), "{\"quantity\": 1, \"total\": 2}");
        purchase(addToList("{\"name\": \"Sal\"}"), "{\"quantity\": 1, \"total\": 3}");
        String bread = "/api/v1/purchases/" + purchaseId("Pan") + "/cleared";
        as("eva", json(put(space + "/purchases/cleared"), "{\"cleared\": true}"))
                .andExpect(status().isNotFound());
        as("eva", json(put(bread), "{\"cleared\": true}")).andExpect(status().isNotFound());

        as("ana", json(put(bread), "{\"cleared\": true}")).andExpect(status().isNoContent());
        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.items[*].name", contains("Sal")));
        as("ana", json(put(space + "/purchases/cleared"), "{\"cleared\": true}"))
                .andExpect(status().isNoContent());
        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.items", hasSize(0)));
        as("ana", get(space + "/purchases").param("cleared", "true")).andExpect(jsonPath("$.items", hasSize(2)));
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.spent").value(5.0));

        as("ana", json(put(bread), "{\"cleared\": false}")).andExpect(status().isNoContent());
        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.items[*].name", contains("Pan")));
        as("ana", json(put(space + "/purchases/cleared"), "{}")).andExpect(status().isBadRequest());
    }

    @Test
    void aNewMonthRepeatsTheBudgetAndKeepsWhatEachPlaceSaved() throws Exception {
        String kitchen = placeId(addPlace("Cocina"));
        String shares = "{\"amount\": 100, \"shares\": [{\"placeId\": \"%s\", \"percentage\": 50}]}".formatted(kitchen);
        as("ana", json(put(space + "/budget"), shares)).andExpect(status().isNoContent());
        YearMonth month = YearMonth.now(HOME);
        jdbc.update("UPDATE budget SET month_start = ?", month.minusMonths(2).atDay(1));
        addExpense("{\"concept\": \"Horno\", \"amount\": 20, \"location\": \"Cocina\", \"spentOn\": \"%s\"}"
                .formatted(month.minusMonths(1).atDay(3)));

        for (int visit = 0; visit < 2; visit++) {
            as("ana", get(space + "/budget"))
                    .andExpect(jsonPath("$.budget").value(100.0))
                    .andExpect(jsonPath("$.confirmed").value(false))
                    .andExpect(jsonPath("$.saved").value(180.0))
                    .andExpect(jsonPath("$.shares[0].saved").value(80.0))
                    .andExpect(jsonPath("$.shares[0].disposable").value(130.0))
                    .andExpect(jsonPath("$.shares[1].saved").value(100.0));
        }
        as("ana", get(space + "/budget").param("month", month.minusMonths(1).toString()))
                .andExpect(jsonPath("$.budget").value(100.0))
                .andExpect(jsonPath("$.confirmed").value(true))
                .andExpect(jsonPath("$.shares[0].available").value(30.0));

        as("ana", json(put(space + "/budget"), shares)).andExpect(status().isNoContent());
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.confirmed").value(true));
        as("ana", get(space + "/budget/suggestion").param("amount", "200"))
                .andExpect(jsonPath("$[0].placeId").value(kitchen))
                .andExpect(jsonPath("$[0].percentage").value(10));
        as("ana", get(space + "/budget/suggestion").param("amount", "0")).andExpect(status().isBadRequest());

        // Sin el lugar, lo que ahorró es de todos.
        as("ana", delete(space + "/places/" + kitchen)).andExpect(status().isNoContent());
        as("ana", get(space + "/budget")).andExpect(jsonPath("$.saved").value(180.0));
    }

    @Test
    void theStockIsWorthWhatItsItemsCost() throws Exception {
        as("ana", get(space + "/facets")).andExpect(jsonPath("$.stockValue").value(0.0));
        createItem(DRILL);
        createItem("{\"name\": \"Harina\", \"quantity\": 1500, \"unit\": \"GRAM\", \"price\": 1.25}");
        createItem("{\"name\": \"Cajas\", \"quantity\": 4}");
        createItem("{\"name\": \"Bolsas\", \"quantity\": 0}");
        as("ana", get(space + "/facets"))
                .andExpect(jsonPath("$.stockValue").value(271.58))
                .andExpect(jsonPath("$.unpricedCount").value(1));
    }

    @Test
    void whatRunsLowGoesToTheListByItselfOnlyOnce() throws Exception {
        String item = createItem("{\"name\": \"Pilas\", \"quantity\": 5, \"minQuantity\": 3}");
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));

        changeQuantity(item, -3);
        changeQuantity(item, -1);
        as("ana", get(space + "/shopping"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].automatic").value(true))
                .andExpect(jsonPath("$[0].quantity").value(2));

        // Reponerlo a mano lo quita; quitarlo de la lista a mano se respeta mientras siga quedando poco.
        changeQuantity(item, 4);
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));
        changeQuantity(item, -3);
        as("ana", delete("/api/v1/shopping/" + entryId("Pilas"))).andExpect(status().isNoContent());
        changeQuantity(item, -1);
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));

        // Si se compra menos de lo necesario, sigue haciendo falta. Propone lo mismo que la última vez.
        purchase(addToList("{\"name\": \"Pilas\"}"), "{\"quantity\": 2}");
        as("ana", get(space + "/shopping"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].quantity").value(2))
                .andExpect(jsonPath("$[0].automatic").value(true));

        as("ana", delete(item)).andExpect(status().isNoContent());
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void theBudgetCountsPurchasesExpensesAndTheList() throws Exception {
        String kitchen = placeId(addPlace("Cocina"));
        as("ana", get(space + "/budget"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.budget").isEmpty())
                .andExpect(jsonPath("$.available").isEmpty())
                .andExpect(jsonPath("$.average").isEmpty());

        as("ana", json(put(space + "/budget"), """
                {"amount": 400, "shares": [{"placeId": "%s", "percentage": 60}]}""".formatted(kitchen))).andExpect(status().isNoContent());
        purchase(addToList("{\"name\": \"Aceite\"}"), "{\"quantity\": 1, \"total\": 150, \"location\": \"cocina\"}");
        purchase(addToList("{\"name\": \"Sal\"}"), "{\"quantity\": 1}");
        String expense = addExpense("{\"concept\": \"Fontanero\", \"amount\": 60.5, \"location\": \"Baño\"}");
        addToList("{\"name\": \"Harina\", \"unit\": \"GRAM\", \"quantity\": 500, \"price\": 140,"
                + " \"location\": \"Cocina\"}");
        addToList("{\"name\": \"Mesa\", \"price\": 900, \"later\": true}");
        addToList("{\"name\": \"Pan\"}");

        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.spent").value(210.5))
                .andExpect(jsonPath("$.unpricedBought").value(1))
                .andExpect(jsonPath("$.listed").value(70.0))
                .andExpect(jsonPath("$.unpricedListed").value(1))
                .andExpect(jsonPath("$.available").value(189.5))
                .andExpect(jsonPath("$.afterList").value(119.5))
                .andExpect(jsonPath("$.shares", hasSize(2)))
                .andExpect(jsonPath("$.shares[0].name").value("Cocina"))
                .andExpect(jsonPath("$.shares[0].available").value(90.0))
                .andExpect(jsonPath("$.shares[0].afterList").value(20.0))
                .andExpect(jsonPath("$.shares[1].name").isEmpty())
                .andExpect(jsonPath("$.shares[1].percentage").value(40))
                .andExpect(jsonPath("$.shares[1].available").value(99.5))
                .andExpect(jsonPath("$.places[1].name").value("Baño"));

        as("ana", json(put("/api/v1/purchases/" + purchaseId("Sal") + "/total"), "{\"total\": 0.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(0.5));
        as("ana", get(space + "/expenses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].concept").value("Fontanero"));
        as("ana", delete("/api/v1/expenses/" + expense)).andExpect(status().isNoContent());
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.spent").value(150.5))
                .andExpect(jsonPath("$.unpricedBought").value(0));

        as("ana", delete(space + "/budget")).andExpect(status().isNoContent());
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.budget").isEmpty())
                .andExpect(jsonPath("$.spent").value(150.5));
    }

    @Test
    void spendingFollowsItsPlaceWhenRenamedOrMerged() throws Exception {
        String kitchen = placeId(addPlace("Cocina"));
        String pantry = placeId(addPlace("Despensa"));
        as("ana", json(put(space + "/budget"), """
                {"amount": 100, "shares": [{"placeId": "%s", "percentage": 50}]}""".formatted(kitchen))).andExpect(status().isNoContent());
        purchase(addToList("{\"name\": \"Pan\"}"), "{\"quantity\": 1, \"total\": 2, \"location\": \"Despensa\"}");
        addExpense("{\"concept\": \"Grifo\", \"amount\": 20, \"location\": \"Cocina\"}");

        as("ana", json(put(space + "/places/" + kitchen), "{\"name\": \"Office\"}"))
                .andExpect(status().isOk());
        as("ana", delete(space + "/places/" + pantry).param("moveTo", kitchen)).andExpect(status().isNoContent());
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.shares[0].name").value("Office"))
                .andExpect(jsonPath("$.shares[0].spent").value(22.0));

        // Sin el lugar no hay reparto, pero lo gastado sigue contando.
        as("ana", delete(space + "/places/" + kitchen)).andExpect(status().isNoContent());
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.shares", hasSize(0)))
                .andExpect(jsonPath("$.available").value(78.0));
    }

    @Test
    void eachMonthStartsAtHomeMidnightAndTheAverageUsesFullMonths() throws Exception {
        ZoneId home = ZoneId.of("Europe/Madrid");
        YearMonth month = YearMonth.now(home);
        Instant start = month.atDay(1).atStartOfDay(home).toInstant();
        for (String name : new String[] {"Primera", "Anterior"}) {
            purchase(addToList("{\"name\": \"%s\"}".formatted(name)), "{\"quantity\": 1, \"total\": 10}");
        }
        jdbc.update("UPDATE purchase SET purchased_at = ? WHERE name = 'Primera'", Timestamp.from(start));
        jdbc.update(
                "UPDATE purchase SET purchased_at = ? WHERE name = 'Anterior'", Timestamp.from(start.minusMillis(1)));
        addExpense("{\"concept\": \"Seguro\", \"amount\": 50, \"spentOn\": \"%s\"}"
                .formatted(month.minusMonths(2).atEndOfMonth()));

        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.spent").value(10.0))
                .andExpect(jsonPath("$.average").value(30.0));
        as("ana", get(space + "/budget").param("month", month.minusMonths(1).toString()))
                .andExpect(jsonPath("$.month").value(month.minusMonths(1).toString()))
                .andExpect(jsonPath("$.spent").value(10.0))
                .andExpect(jsonPath("$.average").value(50.0));
        as("ana", get(space + "/expenses").param("month", month.minusMonths(2).toString()))
                .andExpect(jsonPath("$", hasSize(1)));
        for (String bad : new String[] {month.plusMonths(1).toString(), "1999-01", "ayer"}) {
            as("ana", get(space + "/budget").param("month", bad)).andExpect(status().isBadRequest());
        }
    }

    @Test
    void recurringExpensesAreRecordedWhenTheirDayComes() throws Exception {
        LocalDate today = LocalDate.now(HOME);
        as("ana", json(put(space + "/budget"), "{\"amount\": 100}")).andExpect(status().isNoContent());
        String wifi = addRecurring(30, 1, today);

        for (int visit = 0; visit < 2; visit++) {
            as("ana", get(space + "/expenses"))
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].concept").value("Wifi"))
                    .andExpect(jsonPath("$[0].spentOn").value(today.toString()));
        }
        as("ana", get(space + "/budget"))
                .andExpect(jsonPath("$.spent").value(30.0))
                .andExpect(jsonPath("$.fixed").value(30.0))
                .andExpect(jsonPath("$.spendable").value(70.0))
                .andExpect(jsonPath("$.available").value(70.0))
                .andExpect(jsonPath("$.upcoming").value(0));

        // El servidor estuvo apagado: al volver se apuntan los dos meses que faltan, cada uno en su fecha.
        LocalDate missed = YearMonth.from(today).minusMonths(2).atDay(1);
        jdbc.update("UPDATE recurring_expense SET next_on = ?, charge_day = 1", missed);
        as("ana", get(space + "/expenses").param("month", YearMonth.from(missed).toString()))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].spentOn").value(missed.toString()));
        as("ana", get(space + "/recurring-expenses"))
                .andExpect(jsonPath("$[0].nextOn")
                        .value(YearMonth.from(today).plusMonths(1).atDay(1).toString()));

        as("ana", delete("/api/v1/recurring-expenses/" + wifi)).andExpect(status().isNoContent());
        as("ana", get(space + "/recurring-expenses")).andExpect(jsonPath("$", hasSize(0)));
        as("ana", get(space + "/expenses")).andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void treatsAreMarkedAndFixedOnesOnlyComeFromTheRecurring() throws Exception {
        addRecurring(30, 1, LocalDate.now(HOME));
        addExpense("{\"concept\": \"Cena\", \"amount\": 25, \"kind\": \"EXTRA\"}");
        addExpense("{\"concept\": \"Fontanero\", \"amount\": 60}");

        as("ana", get(space + "/expenses"))
                .andExpect(jsonPath("$[?(@.concept == 'Wifi')].kind").value("FIXED"))
                .andExpect(jsonPath("$[?(@.concept == 'Cena')].kind").value("EXTRA"))
                .andExpect(jsonPath("$[?(@.concept == 'Fontanero')].kind").value("OTHER"));
        as("ana", json(post(space + "/expenses"), "{\"concept\": \"X\", \"amount\": 1, \"kind\": \"FIXED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.kind").exists());
    }

    @Test
    void aNewPriceAppliesFromTheNextCharge() throws Exception {
        LocalDate today = LocalDate.now(HOME);
        String wifi = addRecurring(30, 1, today);
        join("luis", invite()).andExpect(status().isOk());

        as("luis", json(put("/api/v1/recurring-expenses/" + wifi), recurring(35, 12, today.plusDays(1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amount").value(35.0))
                .andExpect(jsonPath("$.everyMonths").value(12));

        as("ana", get(space + "/expenses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].amount").value(30.0));
        as("ana", json(put("/api/v1/recurring-expenses/" + wifi), recurring(35, 1, today)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.nextOn").isNotEmpty());
    }

    @Test
    void recurringExpensesFollowTheirPlace() throws Exception {
        String office = placeId(addPlace("Despacho"));
        as("ana", json(post(space + "/recurring-expenses"), """
                {"concept": "Wifi", "amount": 30, "location": "despacho", "everyMonths": 1, "nextOn": "%s"}""".formatted(
                                LocalDate.now(HOME).plusDays(1))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.location").value("Despacho"));

        as("ana", json(put(space + "/places/" + office), "{\"name\": \"Estudio\"}"))
                .andExpect(status().isOk());
        as("ana", get(space + "/recurring-expenses"))
                .andExpect(jsonPath("$[0].location").value("Estudio"));
        as("ana", delete(space + "/places/" + office)).andExpect(status().isNoContent());
        as("ana", get(space + "/recurring-expenses"))
                .andExpect(jsonPath("$[0].location").isEmpty());
    }

    @Test
    void recurringExpensesNeedAFrequencyAndANearDate() throws Exception {
        LocalDate today = LocalDate.now(HOME);
        for (String bad : new String[] {
            recurring(0, 1, today),
            recurring(30, 5, today),
            recurring(30, 1, today.minusDays(1)),
            recurring(30, 1, today.minusWeeks(1)),
            recurring(30, 1, today.plusYears(1).plusDays(1)),
            "{\"concept\": \"Wifi\", \"amount\": 30}"
        }) {
            as("ana", json(post(space + "/recurring-expenses"), bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors").isNotEmpty());
        }
        as("ana", get(space + "/expenses")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void onlyOwnersSetAValidBudget() throws Exception {
        join("luis", invite()).andExpect(status().isOk());
        as("luis", json(put(space + "/budget"), "{\"amount\": 100}")).andExpect(status().isForbidden());
        as("luis", delete(space + "/budget")).andExpect(status().isForbidden());
        as("luis", get(space + "/budget")).andExpect(status().isOk());
        as("luis", json(post(space + "/expenses"), "{\"concept\": \"Luz\", \"amount\": 40}"))
                .andExpect(status().isCreated());

        String unknown =
                "{\"amount\": 10, \"shares\": [{\"placeId\": \"%s\", \"percentage\": 5}]}".formatted(UUID.randomUUID());
        for (String bad : new String[] {"{}", "{\"amount\": 0}", "{\"amount\": 1.234}", unknown}) {
            as("ana", json(put(space + "/budget"), bad)).andExpect(status().isBadRequest());
        }
        for (String bad : new String[] {
            "{\"concept\": \" \", \"amount\": 1}",
            "{\"concept\": \"Luz\"}",
            "{\"concept\": \"Luz\", \"amount\": -1}",
            "{\"concept\": \"Luz\", \"amount\": 1, \"spentOn\": \"2999-01-01\"}",
            "{\"concept\": \"Luz\", \"amount\": 1, \"spentOn\": \"0026-01-01\"}"
        }) {
            as("ana", json(post(space + "/expenses"), bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors").isNotEmpty());
        }
    }

    @Test
    void whatExpiresFirstIsUsedFirstAndShownFirst() throws Exception {
        String milk = createItem("{\"name\": \"Leche\", \"quantity\": 1}");
        LocalDate today = LocalDate.now(HOME);
        buy("Leche", 2, today.plusDays(7));
        buy("Leche", 3, today.plusDays(20));
        buy("Yogur", 1, today.minusDays(1));
        createItem("{\"name\": \"Arroz\", \"quantity\": 1, \"expiries\": [{\"expiresOn\": \"%s\", \"quantity\": 1}]}"
                .formatted(today.plusDays(8)));

        as("ana", get(space + "/items").param("expiring", "true"))
                .andExpect(jsonPath("$.items[*].name", contains("Yogur", "Leche")));
        as("ana", get(space + "/facets")).andExpect(jsonPath("$.expiringCount").value(2));

        changeQuantity(milk, -3);
        as("ana", get(milk))
                .andExpect(jsonPath("$.quantity").value(3))
                .andExpect(jsonPath("$.expiries", hasSize(1)))
                .andExpect(jsonPath("$.expiries[0].expiresOn")
                        .value(today.plusDays(20).toString()))
                .andExpect(jsonPath("$.expiries[0].quantity").value(2));
        as("ana", get(space + "/facets")).andExpect(jsonPath("$.expiringCount").value(1));
    }

    @Test
    void theDatesCannotAddUpToMoreThanThereIs() throws Exception {
        for (String expiries : new String[] {
            "[{\"expiresOn\": \"2027-01-15\", \"quantity\": 2}, {\"expiresOn\": \"2027-02-15\", \"quantity\": 2}]",
            "[{\"expiresOn\": \"2027-01-15\", \"quantity\": 0}]",
            "[{\"expiresOn\": \"0027-01-15\", \"quantity\": 1}]"
        }) {
            as(
                            "ana",
                            json(
                                    post(space + "/items"),
                                    "{\"name\": \"Leche\", \"quantity\": 3, \"expiries\": " + expiries + "}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors.expiries").exists());
        }
        as(
                        "ana",
                        json(
                                post(space + "/items"),
                                "{\"name\": \"Leche\", \"quantity\": 3, \"expiries\": [{\"quantity\": 1}]}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void oneReceiptCoversSeveralPurchasesAndExpenses() throws Exception {
        buy("Pan", 1, null);
        buy("Sal", 1, null);
        String expense = addExpense("{\"concept\": \"Bolsa\", \"amount\": 0.10}");

        String receipt = addReceipt(
                PDF, "purchaseIds", purchaseId("Pan"), "purchaseIds", purchaseId("Sal"), "expenseIds", expense);

        as("ana", get("/api/v1/receipts/" + receipt))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"))
                .andExpect(content().bytes(PDF.getBytes()))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"tique.pdf\""))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
        as("ana", get(space + "/purchases")).andExpect(jsonPath("$.items[*].receiptId", contains(receipt, receipt)));
        as("ana", json(put("/api/v1/purchases/" + purchaseId("Pan") + "/total"), "{\"total\": 1}"))
                .andExpect(jsonPath("$.receiptId").value(receipt));
        as("ana", multipart(space + "/receipts").file(PDF).param("purchaseIds", purchaseId("Pan")))
                .andExpect(status().isConflict());

        // Aún es de las compras: borrar el gasto no se lo lleva.
        as("ana", delete("/api/v1/expenses/" + expense)).andExpect(status().isNoContent());
        as("ana", get("/api/v1/receipts/" + receipt)).andExpect(status().isOk());
        as("ana", delete("/api/v1/receipts/" + receipt)).andExpect(status().isNoContent());
        as("ana", get(space + "/purchases"))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].receiptId").isEmpty());
    }

    @Test
    void anExpenseTakesItsOwnReceiptWithIt() throws Exception {
        String expense = addExpense("{\"concept\": \"Fontanero\", \"amount\": 60}");
        String receipt = addReceipt(PDF, "expenseIds", expense);
        as("ana", get(space + "/expenses")).andExpect(jsonPath("$[0].receiptId").value(receipt));

        as("ana", delete("/api/v1/expenses/" + expense)).andExpect(status().isNoContent());

        as("ana", get("/api/v1/receipts/" + receipt)).andExpect(status().isNotFound());
    }

    @Test
    void onlyPhotosAndPdfsOfThisSpaceAreKept() throws Exception {
        String expense = addExpense("{\"concept\": \"Fontanero\", \"amount\": 60}");
        var page = new MockMultipartFile("file", "tique.pdf", "application/pdf", "<script>".getBytes());
        as("ana", multipart(space + "/receipts").file(page).param("expenseIds", expense))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.file", containsString("PDF")));
        as("ana", multipart(space + "/receipts").file(PDF)).andExpect(status().isBadRequest());
        as("ana", multipart(space + "/receipts").param("expenseIds", expense)).andExpect(status().isBadRequest());

        String other = SPACES + "/" + createSpace("ana", "Otra");
        as("ana", multipart(other + "/receipts").file(PDF).param("expenseIds", expense))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM receipt", Integer.class))
                .isZero();

        jdbc.update(
                "INSERT INTO receipt (id, space_id, content_type, size_bytes, content, created_at)"
                        + " SELECT ?, id, 'application/pdf', ?, ?, created_at FROM space WHERE name = 'Mi casa'",
                UUID.randomUUID(),
                ReceiptService.MAX_SPACE_BYTES,
                new byte[] {1});
        as("ana", multipart(space + "/receipts").file(PDF).param("expenseIds", expense))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", containsString("No caben más tiques")));
    }

    @Test
    void customFieldsAreValidatedSearchedAndRemovedEverywhere() throws Exception {
        String field = JsonPath.read(
                body(as("ana", json(post(space + "/fields"), "{\"name\": \"Garantía\", \"type\": \"DATE\"}"))
                        .andExpect(status().isCreated())),
                "$.id");
        as("ana", json(post(space + "/fields"), "{\"name\": \"garantía\", \"type\": \"TEXT\"}"))
                .andExpect(status().isConflict());

        String withDate = "{\"name\": \"Horno\", \"quantity\": 1, \"customValues\": {\"%s\": \"%s\"}}";
        as("ana", json(post(space + "/items"), withDate.formatted(field, "ayer")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['customValues." + field + "']").value("Debe ser una fecha"));
        as("ana", json(post(space + "/items"), withDate.formatted("6f1c4a8e-0000-4000-8000-000000000001", "x")))
                .andExpect(status().isBadRequest());

        String item = createItem(withDate.formatted(field, "2028-05-01"));
        assertFound("q=2028-05", "Horno");

        as("ana", delete(space + "/fields/" + field)).andExpect(status().isNoContent());
        as("ana", get(item)).andExpect(jsonPath("$.customValues").isEmpty());
        assertFound("q=2028-05");
    }

    @Test
    void theUniversalSearchLooksInAllMySpaces() throws Exception {
        createItem(DRILL);
        String office = SPACES + "/" + createSpace("ana", "Oficina");
        as("ana", json(post(office + "/items"), "{\"name\": \"Brocas de taladro\", \"quantity\": 1}"));

        as("ana", get("/search").param("q", "¿Dónde están los taladros del garaje?"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].module").value("almacen"))
                .andExpect(jsonPath("$[0].title").value("Taladro"))
                .andExpect(jsonPath("$[0].summary").value("Garaje, estantería 2 · 3 uds. · Mi casa"))
                .andExpect(jsonPath("$[0].score").value(1.0))
                .andExpect(jsonPath("$[0].link").value(matchesPattern("#objeto/[0-9a-f-]{36}")))
                .andExpect(jsonPath("$[1].summary").value("1 ud. · Oficina"));
        as("ana", get("/search").param("q", "taladro").param("limit", "1")).andExpect(jsonPath("$", hasSize(1)));
        as("ana", get("/search").param("q", "x".repeat(201))).andExpect(status().isBadRequest());
    }

    @Test
    void editingASpaceKeepsItsNumbering() throws Exception {
        createItem(DRILL);

        as("ana", json(put(space), "{\"name\": \"Casa nueva\", \"kind\": \"BUSINESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Casa nueva"));

        as("ana", get(createItem(DRILL))).andExpect(jsonPath("$.number").value(2));
    }

    @Test
    void deletingASpaceDeletesEverythingInIt() throws Exception {
        String item = createItem(DRILL);
        invite();
        invitePerson("luis");
        purchase(addToList("{\"name\": \"Leche\"}"), "{\"quantity\": 1, \"location\": \"Nevera\"}");
        addToList("{\"name\": \"Pan\", \"location\": \"Despensa\"}");

        as("ana", delete(space)).andExpect(status().isNoContent());

        as("ana", get(item)).andExpect(status().isNotFound());
        for (String table : new String[] {
            "item", "place", "shopping_entry", "purchase", "space_member", "space_invitation", "person_invitation"
        }) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class))
                    .isZero();
        }
    }

    @Test
    void returnsFieldErrorsAsProblemDetails() throws Exception {
        as("ana", json(post(space + "/items"), "{\"name\": \" \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(header().string("Content-Type", containsString("application/problem+json")))
                .andExpect(jsonPath("$.type").value("https://hometools.org/problems/validation"))
                .andExpect(jsonPath("$.errors.name").value("Este campo es obligatorio"))
                .andExpect(jsonPath("$.errors.quantity").value("Este campo es obligatorio"));
        as("ana", get("/api/v1/items/no-es-un-uuid")).andExpect(status().isBadRequest());
    }

    @Test
    void buildsLinksWithThePublicUrlWhenBehindTheGateway() throws Exception {
        as(
                        "ana",
                        json(post(space + "/items"), DRILL)
                                .header("X-Forwarded-Host", "vitatools.example")
                                .header("X-Forwarded-Proto", "https")
                                .header("X-Forwarded-Prefix", "/apps/almacen"))
                .andExpect(header().string(
                                "Location", startsWith("https://vitatools.example/apps/almacen/api/v1/items/")));
    }

    @Test
    void exposesPublicManifestAndDocsWithSecureHeaders() throws Exception {
        mvc.perform(get("/manifest"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("almacen"))
                .andExpect(jsonPath("$.route").value("/apps/almacen/"))
                .andExpect(jsonPath("$.family").value("home"))
                .andExpect(jsonPath("$.search").value(true))
                .andExpect(header().string("Content-Security-Policy", containsString("script-src 'self'")))
                // El portal web y las apps instaladas pueden abrirla en su iframe; nadie más.
                .andExpect(header().string(
                                "Content-Security-Policy",
                                containsString("frame-ancestors 'self' tauri://localhost http://tauri.localhost"
                                        + " capacitor://localhost https://localhost")))
                .andExpect(header().doesNotExist("X-Frame-Options"));
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/v1/spaces/{spaceId}/items']").exists())
                .andExpect(jsonPath("$.components.securitySchemes.bearer").exists());
        // Las métricas solo se leen en el puerto de gestión (ver ManagementPortTest), nunca en el público.
        as("ana", get("/actuator/metrics")).andExpect(status().isForbidden());
    }

    private void assertFound(String query, String... names) throws Exception {
        MockHttpServletRequestBuilder request = get(space + "/items");
        for (String param : query.split("&")) {
            if (!param.isEmpty()) {
                request.param(param.split("=")[0], param.split("=", 2)[1]);
            }
        }
        java.util.List<String> found =
                JsonPath.read(body(as("ana", request).andExpect(status().isOk())), "$.items[*].name");
        assertThat(found).as(query).containsExactly(names);
    }

    /** Las listas de lo apuntado, de lo más antiguo a lo más nuevo. */
    private void assertLists(String... lists) throws Exception {
        as("ana", get(space + "/shopping")).andExpect(jsonPath("$[*].list", contains(lists)));
    }

    /** @return su código */
    private String addList(String template, String name) throws Exception {
        String from = template == null ? "null" : "\"" + template + "\"";
        String request = "{\"template\": %s, \"name\": \"%s\", \"icon\": \"gift\"}".formatted(from, name);
        return JsonPath.read(
                body(as("ana", json(post(space + "/lists"), request)).andExpect(status().isCreated())), "$.code");
    }

    private String createSpace(String person, String name) throws Exception {
        String request = "{\"name\": \"%s\", \"kind\": \"HOME\", \"memberName\": \"Ana\"}".formatted(name);
        return JsonPath.read(body(as(person, json(post(SPACES), request)).andExpect(status().isCreated())), "$.id");
    }

    private String createItem(String request) throws Exception {
        String location = as("ana", json(post(space + "/items"), request))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getHeader("Location");
        return location.substring(location.indexOf("/api/v1/"));
    }

    private String addPlace(String name) throws Exception {
        as("ana", json(post(space + "/places"), "{\"name\": \"%s\"}".formatted(name)))
                .andExpect(status().isCreated());
        return name;
    }

    private String placeId(String name) {
        return jdbc.queryForObject("SELECT CAST(id AS VARCHAR) FROM place WHERE name = ?", String.class, name);
    }

    private String entryId(String name) {
        return jdbc.queryForObject("SELECT CAST(id AS VARCHAR) FROM shopping_entry WHERE name = ?", String.class, name);
    }

    /** @return el id de lo apuntado */
    private String addToList(String request) throws Exception {
        return JsonPath.read(
                body(as("ana", json(post(space + "/shopping"), request)).andExpect(status().isCreated())), "$.id");
    }

    /** @return el id del gasto */
    private String addRecurring(int amount, int everyMonths, LocalDate nextOn) throws Exception {
        return JsonPath.read(
                body(as("ana", json(post(space + "/recurring-expenses"), recurring(amount, everyMonths, nextOn)))
                        .andExpect(status().isCreated())),
                "$.id");
    }

    private static String recurring(int amount, int everyMonths, LocalDate nextOn) {
        return "{\"concept\": \"Wifi\", \"amount\": %d, \"everyMonths\": %d, \"nextOn\": \"%s\"}"
                .formatted(amount, everyMonths, nextOn);
    }

    private String addExpense(String request) throws Exception {
        return JsonPath.read(
                body(as("ana", json(post(space + "/expenses"), request)).andExpect(status().isCreated())), "$.id");
    }

    private void buy(String name, int quantity, LocalDate expiresOn) throws Exception {
        String date = expiresOn == null ? "null" : "\"" + expiresOn + "\"";
        purchase(
                addToList("{\"name\": \"" + name + "\"}"),
                "{\"quantity\": " + quantity + ", \"expiresOn\": " + date + "}");
    }

    private ResultActions record(boolean counted, LocalDate day, String lines) throws Exception {
        String date = day == null ? "null" : "\"" + day + "\"";
        return as(
                "ana",
                json(
                        post(space + "/purchases"),
                        "{\"counted\": %s, \"purchasedOn\": %s, \"lines\": [%s]}".formatted(counted, date, lines)));
    }

    private ResultActions recordAt(String merchant, boolean counted, String lines) throws Exception {
        String request = "{\"merchant\": \"%s\", \"counted\": %s, \"lines\": [%s]}".formatted(merchant, counted, lines);
        return as("ana", json(post(space + "/purchases"), request)).andExpect(status().isCreated());
    }

    private String addReceipt(MockMultipartFile file, String... links) throws Exception {
        var request = multipart(space + "/receipts").file(file);
        for (int i = 0; i < links.length; i += 2) {
            request.param(links[i], links[i + 1]);
        }
        return JsonPath.read(body(as("ana", request).andExpect(status().isCreated())), "$.id");
    }

    private String purchaseId(String name) {
        return jdbc.queryForObject("SELECT CAST(id AS VARCHAR) FROM purchase WHERE name = ?", String.class, name);
    }

    /** @return la ruta del objeto del almacén */
    private String purchase(String entry, String request) throws Exception {
        String id = JsonPath.read(
                body(as("ana", json(post("/api/v1/shopping/" + entry + "/purchase"), request))
                        .andExpect(status().isOk())),
                "$.id");
        return "/api/v1/items/" + id;
    }

    private void changeQuantity(String item, int delta) throws Exception {
        as("ana", json(post(item + "/quantity"), "{\"delta\": %d}".formatted(delta)))
                .andExpect(status().isOk());
    }

    private String invite() throws Exception {
        return JsonPath.read(body(as("ana", post(space + "/invitations")).andExpect(status().isCreated())), "$.code");
    }

    /** @return el id de la invitación */
    private String invitePerson(String person) throws Exception {
        return JsonPath.read(body(invitePerson(person, person).andExpect(status().isCreated())), "$.id");
    }

    private ResultActions invitePerson(String person, String name) throws Exception {
        return as(
                "ana",
                json(
                        post(space + "/person-invitations"),
                        "{\"person\": \"%s\", \"name\": \"%s\"}".formatted(key(person), name)));
    }

    private static String key(String person) {
        return PersonKey.of("auth0|" + person).value();
    }

    private ResultActions join(String person, String code) throws Exception {
        return as(
                person,
                json(post(SPACES + "/join"), "{\"code\": \"%s\", \"memberName\": \"%s\"}".formatted(code, person)));
    }

    private String memberId(String name) {
        return jdbc.queryForObject("SELECT CAST(id AS VARCHAR) FROM space_member WHERE name = ?", String.class, name);
    }

    private ResultActions as(String person, AbstractMockHttpServletRequestBuilder<?> request) throws Exception {
        return mvc.perform(request.with(user(person, "HOGAR")));
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static String body(ResultActions result) throws Exception {
        return result.andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
    }

    private static JwtRequestPostProcessor user(String person, String role) {
        return jwt().jwt(j -> j.subject("auth0|" + person)).authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }
}
