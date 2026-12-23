package com.hometools.apps.almacen.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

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

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    private String space;

    @BeforeEach
    void anaHasASpace() throws Exception {
        jdbc.update("DELETE FROM space");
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

        for (MockHttpServletRequestBuilder request : new MockHttpServletRequestBuilder[] {
            get(space + "/items"),
            get(space + "/facets"),
            get(space + "/members"),
            get(space + "/fields"),
            get(item),
            delete(item),
            delete(space),
            delete(member),
            post(space + "/invitations"),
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
        join("luis", invite());

        for (MockHttpServletRequestBuilder request : new MockHttpServletRequestBuilder[] {
            delete(space),
            post(space + "/invitations"),
            delete(space + "/members/" + memberId("Ana")),
            json(put(space + "/members/" + memberId("luis")), "{\"role\": \"OWNER\"}"),
            json(put(space), "{\"name\": \"Mía\", \"kind\": \"HOME\"}"),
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

        assertFound("", "Ámbar 100%", "Jamón", "Taladro");
        assertFound("q=jamon", "Jamón");
        assertFound("q=ESTANTERIA taladro", "Taladro");
        assertFound("q=100%", "Ámbar 100%");
        assertFound("q=_");
        assertFound("category=herramientas", "Taladro");
        assertFound("location=garaje, estantería 2", "Taladro");
        assertFound("low=true", "Jamón");
        assertFound("size=2&page=1", "Taladro");
        as("ana", get(space + "/items").param("size", "500")).andExpect(status().isBadRequest());

        as("ana", get(space + "/facets"))
                .andExpect(jsonPath("$.categories[0]").value("Despensa"))
                .andExpect(jsonPath("$.categories[1]").value("Herramientas"))
                .andExpect(jsonPath("$.locations", hasSize(1)))
                .andExpect(jsonPath("$.lowCount").value(1));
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

        as("ana", delete(space)).andExpect(status().isNoContent());

        as("ana", get(item)).andExpect(status().isNotFound());
        for (String table : new String[] {"item", "space_member", "space_invitation"}) {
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

    private String invite() throws Exception {
        return JsonPath.read(body(as("ana", post(space + "/invitations")).andExpect(status().isCreated())), "$.code");
    }

    private ResultActions join(String person, String code) throws Exception {
        return as(
                person,
                json(post(SPACES + "/join"), "{\"code\": \"%s\", \"memberName\": \"%s\"}".formatted(code, person)));
    }

    private String memberId(String name) {
        return jdbc.queryForObject("SELECT CAST(id AS VARCHAR) FROM space_member WHERE name = ?", String.class, name);
    }

    private ResultActions as(String person, MockHttpServletRequestBuilder request) throws Exception {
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
