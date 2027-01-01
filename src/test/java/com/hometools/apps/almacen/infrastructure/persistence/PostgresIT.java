package com.hometools.apps.almacen.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hometools.apps.almacen.application.BoughtReceipt;
import com.hometools.apps.almacen.application.BudgetService;
import com.hometools.apps.almacen.application.ConflictException;
import com.hometools.apps.almacen.application.CustomFieldService;
import com.hometools.apps.almacen.application.ItemService;
import com.hometools.apps.almacen.application.NewShoppingEntry;
import com.hometools.apps.almacen.application.NotFoundException;
import com.hometools.apps.almacen.application.PersonInvitationService;
import com.hometools.apps.almacen.application.PlaceService;
import com.hometools.apps.almacen.application.ReceiptService;
import com.hometools.apps.almacen.application.RecurringExpenseService;
import com.hometools.apps.almacen.application.ShoppingService;
import com.hometools.apps.almacen.application.SpaceService;
import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.BoughtLine;
import com.hometools.apps.almacen.domain.model.FieldType;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.MonthSummary;
import com.hometools.apps.almacen.domain.model.PersonKey;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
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
    private PersonInvitationService invitations;

    @Autowired
    private CustomFieldService fields;

    @Autowired
    private ItemService items;

    @Autowired
    private ShoppingService shopping;

    @Autowired
    private PlaceService places;

    @Autowired
    private BudgetService budgets;

    @Autowired
    private RecurringExpenseService recurring;

    @Autowired
    private ReceiptService receipts;

    private UUID spaceId;

    @BeforeEach
    void newSpace() {
        spaceId = spaces.create("Casa", SpaceKind.HOME, "Ana", ANA).space().id();
    }

    @Test
    void searchesFiltersAndDeletesInCascade() {
        UUID serial = fields.add(spaceId, "Serie", FieldType.TEXT, ANA).id();
        items.create(spaceId, details("Jamón", 1, Map.of(serial, "SN-77")), ANA);

        assertThat(items.search(
                                spaceId,
                                new ItemSearch("jamon sn-77", "DESPENSA", null, false, false, true, false, 0, 10),
                                ANA)
                        .totalItems())
                .isEqualTo(1);
        assertThat(items.findMatches("jamones", 5, ANA)).hasSize(1);
        assertThat(items.facets(spaceId, ANA).lowCount()).isEqualTo(1);

        fields.delete(spaceId, serial, ANA);
        assertThat(items.search(spaceId, new ItemSearch("sn-77", null, null, false, false, false, false, 0, 10), ANA)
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

    @Test
    void buyingTheSameEntryTwiceAtOnceCountsOnce() throws Exception {
        UUID entry = shopping.add(
                        spaceId,
                        new NewShoppingEntry(
                                "Pan", null, "Cocina", 2, null, null, null, null, false, null, null, List.of()),
                        ANA)
                .id();

        List<Boolean> bought = inParallel(() -> {
            try {
                shopping.purchase(entry, 2, null, "Cocina", null, ANA);
                return true;
            } catch (NotFoundException e) {
                return false;
            }
        });

        assertThat(bought).containsOnlyOnce(true);
        assertThat(shopping.history(spaceId, false, 0, 10, ANA).totalItems()).isEqualTo(1);
        assertThat(items.search(spaceId, new ItemSearch("pan", null, "cocina", false, false, false, false, 0, 10), ANA)
                        .items())
                .singleElement()
                .satisfies(item -> assertThat(item.details().quantity()).isEqualTo(2));
    }

    @Test
    void usingAndBuyingAtOnceNeitherBlocksNorLosesUnits() throws Exception {
        Item item = items.create(spaceId, details("Café", 20, Map.of()), ANA);
        AtomicInteger turn = new AtomicInteger();

        inParallel(() -> {
            int n = turn.getAndIncrement();
            if (n % 2 == 0) {
                return items.adjustQuantity(item.id(), -5, ANA);
            }
            UUID entry = shopping.add(
                            spaceId,
                            new NewShoppingEntry(
                                    "Otro " + n,
                                    null,
                                    "Sitio " + n,
                                    1,
                                    null,
                                    null,
                                    null,
                                    null,
                                    false,
                                    null,
                                    null,
                                    List.of()),
                            ANA)
                    .id();
            return shopping.purchase(entry, 1, null, null, null, ANA);
        });

        assertThat(items.get(item.id(), ANA).details().quantity()).isZero();
        assertThat(shopping.list(spaceId, ANA)).hasSize(1);
        spaces.delete(spaceId, ANA);
    }

    @Test
    void simultaneousItemsShareTheNewPlace() throws Exception {
        inParallel(() -> items.create(spaceId, details("Vaso", 5, Map.of()).withLocation("Cocina"), ANA));

        assertThat(items.facets(spaceId, ANA).locations()).containsExactly("Cocina");
    }

    @Test
    void addsUpTheMonthAndDeletesTheBudgetWithTheSpace() {
        UUID kitchen = places.add(spaceId, "Cocina", null, ANA).id();
        budgets.save(spaceId, new BigDecimal("100"), Map.of(kitchen, 50), ANA);
        budgets.save(spaceId, new BigDecimal("200"), Map.of(kitchen, 60), ANA);
        budgets.addExpense(spaceId, "Grifo", new BigDecimal("20.50"), "cocina", null, null, ANA);
        UUID entry = shopping.add(
                        spaceId,
                        new NewShoppingEntry(
                                "Pan", null, null, 1, null, null, null, null, false, null, null, List.of()),
                        ANA)
                .id();
        shopping.purchase(entry, 1, null, "Cocina", null, ANA);

        MonthSummary summary = budgets.summary(spaceId, null, ANA);

        assertThat(summary.unpricedBought()).isEqualTo(1);
        assertThat(summary.shares().getFirst().balance().available()).isEqualByComparingTo("99.50");
        spaces.delete(spaceId, ANA);
        assertThatThrownBy(() -> budgets.summary(spaceId, null, ANA)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void wholeReceiptsAtOnceAllCount() throws Exception {
        List<BoughtLine> lines = List.of(
                new BoughtLine(
                        "Pan",
                        1,
                        MeasureUnit.UNIT,
                        new BigDecimal("0.90"),
                        false,
                        "Comida",
                        "Despensa",
                        new Barcode("8480000109019")),
                new BoughtLine("Corte de pelo", 1, MeasureUnit.UNIT, new BigDecimal("12"), true, null, null, null));

        inParallel(() -> shopping.record(spaceId, new BoughtReceipt("Barrio", lines, null, true, true, null), ANA));
        shopping.record(spaceId, new BoughtReceipt("barrio", lines, null, false, false, null), ANA);

        assertThat(items.search(spaceId, new ItemSearch("pan", null, null, false, false, false, false, 0, 10), ANA)
                        .items())
                .singleElement()
                .satisfies(item -> assertThat(item.details().quantity()).isEqualTo(THREADS));
        assertThat(budgets.summary(spaceId, null, ANA).balance().spent()).isEqualByComparingTo("103.20");
        assertThat(budgets.merchants(spaceId, null, ANA))
                .singleElement()
                .satisfies(merchant -> assertThat(merchant.total()).isEqualByComparingTo("103.20"));
        spaces.delete(spaceId, ANA);
    }

    @Test
    void whatHasNoCategoryComesLast() {
        items.create(spaceId, new ItemDetails("Azada", null, null, null, 1, null, null, null, Map.of()), ANA);
        items.create(spaceId, details("Zumo", 1, Map.of()), ANA);
        shopping.add(
                spaceId,
                new NewShoppingEntry("Gel", "Higiene", null, 1, null, null, null, null, false, null, null, List.of()),
                ANA);

        assertThat(items.search(spaceId, new ItemSearch(null, null, null, false, false, false, false, 0, 10), ANA)
                        .items())
                .extracting(item -> item.details().name())
                .containsExactly("Zumo", "Azada");
        assertThat(items.facets(spaceId, ANA).categories()).containsExactly("Despensa", "Higiene");

        items.deleteCategory(spaceId, "DESPENSA", ANA);
        items.deleteCategory(spaceId, "higiene", ANA);
        assertThat(items.facets(spaceId, ANA).categories()).isEmpty();
        assertThat(shopping.list(spaceId, ANA))
                .extracting(entry -> entry.details().category())
                .containsOnlyNulls();
        spaces.delete(spaceId, ANA);
    }

    @Test
    void acceptingTwiceAtOnceJoinsOnce() throws Exception {
        String luis = "auth0|luis";
        UUID invitation =
                invitations.invite(spaceId, PersonKey.of(luis), "Luis", ANA).id();

        List<Boolean> accepted = inParallel(() -> {
            try {
                invitations.accept(invitation, "Luis", luis);
                return true;
            } catch (NotFoundException e) {
                return false;
            }
        });

        assertThat(accepted).containsOnlyOnce(true);
        assertThat(spaces.members(spaceId, ANA)).hasSize(2);
        spaces.delete(spaceId, ANA);
    }

    @Test
    void lookingAtOnceRecordsARecurringExpenseOnlyOnce() throws Exception {
        recurring.add(spaceId, "Wifi", new BigDecimal("30"), null, 1, LocalDate.now(ZoneId.of("Europe/Madrid")), ANA);

        inParallel(() -> budgets.summary(spaceId, null, ANA));

        assertThat(budgets.expenses(spaceId, null, ANA)).hasSize(1);
        assertThat(budgets.summary(spaceId, null, ANA).balance().fixed()).isEqualByComparingTo("30");
        spaces.delete(spaceId, ANA);
    }

    @Test
    void keepsReceiptsAndExpiryDatesThroughSimultaneousChanges() throws Exception {
        UUID entry = shopping.add(
                        spaceId,
                        new NewShoppingEntry(
                                "Leche", null, null, 6, null, null, null, null, false, null, null, List.of()),
                        ANA)
                .id();
        LocalDate soon = LocalDate.now().plusDays(2);
        Item milk = shopping.purchase(entry, 20, null, "Nevera", soon, ANA);
        UUID purchase =
                shopping.history(spaceId, false, 0, 10, ANA).items().getFirst().id();
        ReceiptFile file = ReceiptFile.of("%PDF-1.7 tique".getBytes(StandardCharsets.US_ASCII));
        AtomicInteger turn = new AtomicInteger();

        List<Boolean> attached = inParallel(() -> {
            items.adjustQuantity(milk.id(), -1, ANA);
            if (turn.getAndIncrement() % 2 == 0) {
                shopping.correctTotal(purchase, new BigDecimal("5"), ANA);
                return false;
            }
            try {
                receipts.add(spaceId, file, Set.of(purchase), Set.of(), ANA);
                return true;
            } catch (ConflictException e) {
                return false;
            }
        });

        assertThat(attached).containsOnlyOnce(true);
        var bought = shopping.history(spaceId, false, 0, 10, ANA).items().getFirst();
        assertThat(bought.total()).isEqualByComparingTo("5");
        assertThat(receipts.get(bought.receiptId(), ANA).file()).isEqualTo(file);
        assertThat(items.get(milk.id(), ANA).details().expiries().byDate()).containsExactly(Map.entry(soon, 12));
        assertThat(items.facets(spaceId, ANA).expiringCount()).isEqualTo(1);
        assertThat(items.search(spaceId, new ItemSearch(null, null, null, false, false, false, true, 0, 10), ANA)
                        .totalItems())
                .isEqualTo(1);
        spaces.delete(spaceId, ANA);
        assertThatThrownBy(() -> receipts.get(bought.receiptId(), ANA)).isInstanceOf(NotFoundException.class);
    }

    private static ItemDetails details(String name, int quantity, Map<UUID, String> values) {
        return new ItemDetails(name, "Despensa", null, null, quantity, null, 1, null, values);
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
