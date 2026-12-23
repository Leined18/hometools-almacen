package com.hometools.apps.almacen.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.almacen.application.CustomFieldService;
import com.hometools.apps.almacen.application.ItemService;
import com.hometools.apps.almacen.application.SpaceService;
import com.hometools.apps.almacen.domain.model.FieldType;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Migraciones, consultas y bloqueos contra un PostgreSQL real: H2 no garantiza la concurrencia. Se salta sin Docker.
 * La imagen sale del espejo público de AWS porque Docker Hub falla en los runners de GitHub.
 */
@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class PostgresIT {

    private static final String ANA = "auth0|ana";
    private static final int THREADS = 8;

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres =
            new PostgreSQLContainer(DockerImageName.parse("public.ecr.aws/docker/library/postgres:16-alpine")
                    .asCompatibleSubstituteFor("postgres"));

    @Autowired
    private SpaceService spaces;

    @Autowired
    private CustomFieldService fields;

    @Autowired
    private ItemService items;

    private UUID spaceId;

    @BeforeEach
    void newSpace() {
        spaceId = spaces.create("Casa", SpaceKind.HOME, "Ana", ANA).space().id();
    }

    @Test
    void searchesFiltersAndDeletesInCascade() {
        UUID serial = fields.add(spaceId, "Serie", FieldType.TEXT, ANA).id();
        items.create(spaceId, details("Jamón", 1, Map.of(serial, "SN-77")), ANA);

        assertThat(items.search(spaceId, new ItemSearch("jamon sn-77", "DESPENSA", null, true, 0, 10), ANA)
                        .totalItems())
                .isEqualTo(1);
        assertThat(items.findMatches("jamones", 5, ANA)).hasSize(1);
        assertThat(items.facets(spaceId, ANA).lowCount()).isEqualTo(1);

        fields.delete(spaceId, serial, ANA);
        assertThat(items.search(spaceId, new ItemSearch("sn-77", null, null, false, 0, 10), ANA)
                        .totalItems())
                .isZero();
        spaces.delete(spaceId, ANA);
        assertThat(items.findMatches("jamones", 5, ANA)).isEmpty();
    }

    @Test
    void simultaneousChangesAreAllCounted() throws Exception {
        Item item = items.create(spaceId, details("Pilas", 0, Map.of()), ANA);

        inParallel(() -> items.adjustQuantity(item.id(), 1, ANA));

        assertThat(items.get(item.id(), ANA).details().quantity()).isEqualTo(THREADS);
    }

    @Test
    void simultaneousItemsGetDifferentNumbers() throws Exception {
        List<Item> created = inParallel(() -> items.create(spaceId, details("Vaso", 1, Map.of()), ANA));

        assertThat(created).extracting(Item::number).containsExactlyInAnyOrder(1, 2, 3, 4, 5, 6, 7, 8);
    }

    private static ItemDetails details(String name, int quantity, Map<UUID, String> values) {
        return new ItemDetails(name, "Despensa", null, null, quantity, 1, null, values);
    }

    private static <T> List<T> inParallel(Callable<T> task) throws Exception {
        try (var pool = Executors.newFixedThreadPool(THREADS)) {
            List<T> results = new ArrayList<>();
            for (Future<T> future : pool.invokeAll(java.util.Collections.nCopies(THREADS, task))) {
                results.add(future.get());
            }
            return results;
        }
    }
}
