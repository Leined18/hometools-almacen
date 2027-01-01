package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.Expiries;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ItemFacets;
import com.hometools.apps.almacen.domain.model.ItemMatch;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.Membership;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.port.CustomFieldRepository;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/**
 * Casos de uso del inventario. Cualquier miembro del espacio puede consultarlo y cambiarlo; eliminar una categoría
 * entera es cosa de los propietarios.
 */
@Transactional(readOnly = true)
public class ItemService {

    /** Máximo de resultados para el buscador universal. */
    public static final int MAX_MATCHES = 20;

    /** Candidatos que se puntúan en memoria; de sobra para elegir los mejores. */
    private static final int MAX_CANDIDATES = 200;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final ItemRepository items;
    private final CustomFieldRepository fields;
    private final SpaceRepository spaces;
    private final ShoppingRepository shopping;
    private final SpaceAccess access;
    private final PlaceDirectory places;
    private final Restocker restocker;
    private final Clock clock;
    private final ZoneId zone;

    /** @param zone de qué lugar es el día de hoy, para saber qué caduca */
    public ItemService(
            ItemRepository items,
            CustomFieldRepository fields,
            SpaceRepository spaces,
            PlaceRepository places,
            ShoppingRepository shopping,
            ShoppingListRepository lists,
            PurchaseRepository purchases,
            Clock clock,
            ZoneId zone) {
        this.items = items;
        this.fields = fields;
        this.spaces = spaces;
        this.shopping = shopping;
        this.access = new SpaceAccess(spaces);
        this.places = new PlaceDirectory(places, spaces);
        this.restocker = new Restocker(shopping, lists, purchases, spaces, clock);
        this.clock = clock;
        this.zone = zone;
    }

    public Page<Item> search(UUID spaceId, ItemSearch search, String userId) {
        access.requireMember(spaceId, userId);
        return items.search(spaceId, search, expiryLimit());
    }

    public ItemFacets facets(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return items.facets(spaceId, expiryLimit());
    }

    public Item get(UUID id, String userId) {
        return items.findById(id).filter(item -> isMember(item, userId)).orElseThrow(ItemService::notFound);
    }

    @Transactional
    public Item create(UUID spaceId, ItemDetails details, String userId) {
        access.requireMember(spaceId, userId);
        ItemDetails valid = resolved(spaceId, details);
        Item saved = items.save(Item.create(spaceId, spaces.nextItemNumber(spaceId), valid, clock.instant()));
        restocker.stockChanged(false, saved);
        AUDIT.info("item.created id={} space={} by={}", saved.id(), spaceId, userId);
        return saved;
    }

    /**
     * @param expectedVersion versión que la persona tenía abierta; {@code null} para no comprobarla
     */
    @Transactional
    public Item update(UUID id, ItemDetails details, Long expectedVersion, String userId) {
        Item item = get(id, userId);
        if (expectedVersion != null && expectedVersion != item.version()) {
            throw new StaleVersionException();
        }
        Item saved = items.save(item.withDetails(resolved(item.spaceId(), details), clock.instant()));
        restocker.stockChanged(item.details().isLow(), saved);
        AUDIT.info("item.updated id={} space={} by={}", id, item.spaceId(), userId);
        return saved;
    }

    /** Suma o resta unidades. Si dos personas lo hacen a la vez, cuentan los dos cambios. */
    @Transactional
    public Item adjustQuantity(UUID id, int delta, String userId) {
        Item item = locked(id, userId);
        long quantity = (long) item.details().quantity() + delta;
        if (quantity < 0) {
            throw new DomainValidationException("delta", "No hay tantas unidades");
        }
        return withQuantity(item, (int) Math.min(quantity, Integer.MAX_VALUE), userId);
    }

    /** Lo que se acaba de contar. Si ya era eso, no cambia nada. */
    @Transactional
    public Item setQuantity(UUID id, int quantity, String userId) {
        Item item = locked(id, userId);
        return quantity == item.details().quantity() ? item : withQuantity(item, quantity, userId);
    }

    private Item locked(UUID id, String userId) {
        return items.findByIdForUpdate(id)
                .filter(found -> isMember(found, userId))
                .orElseThrow(ItemService::notFound);
    }

    private Item withQuantity(Item item, int quantity, String userId) {
        ItemDetails before = item.details();
        Item saved = items.save(item.withDetails(before.withQuantity(quantity), clock.instant()));
        restocker.stockChanged(before.isLow(), saved);
        AUDIT.info(
                "item.quantity id={} space={} delta={} by={}",
                item.id(),
                item.spaceId(),
                quantity - before.quantity(),
                userId);
        return saved;
    }

    @Transactional
    public void delete(UUID id, String userId) {
        Item item = get(id, userId);
        restocker.itemDeleted(id);
        items.delete(id);
        AUDIT.info("item.deleted id={} space={} by={}", id, item.spaceId(), userId);
    }

    /**
     * Quita la etiqueta, principal o no, a los objetos y a lo apuntado en las listas, y así deja de existir. Lo ya comprado la conserva:
     * es historia.
     */
    @Transactional
    public void deleteCategory(UUID spaceId, String category, String userId) {
        access.requireOwner(spaceId, userId);
        List<Item> affected = items.findInCategory(spaceId, category);
        for (Item item : affected) {
            items.save(item.withDetails(item.details().withoutLabel(category), item.updatedAt()));
        }
        for (ShoppingEntry entry : shopping.findBySpace(spaceId)) {
            ShoppingEntry cleared = entry.withoutLabel(category);
            if (!cleared.equals(entry)) {
                shopping.save(cleared);
            }
        }
        AUDIT.info("category.deleted space={} items={} by={}", spaceId, affected.size(), userId);
    }

    /** Buscador universal: en todos los espacios de la persona, primero lo que más coincide. */
    public List<ItemMatch> findMatches(String query, int limit, String userId) {
        List<String> terms = SearchText.terms(query);
        Map<UUID, Space> mine = spaces.findMemberships(userId).stream()
                .map(Membership::space)
                .collect(Collectors.toMap(Space::id, Function.identity()));
        if (terms.isEmpty() || mine.isEmpty()) {
            return List.of();
        }
        return items.findMatching(mine.keySet(), terms, MAX_CANDIDATES).stream()
                .map(item -> match(item, mine.get(item.spaceId()), terms))
                .sorted(Comparator.comparingDouble(ItemMatch::score)
                        .reversed()
                        .thenComparing(found -> found.item().searchText()))
                .limit(Math.clamp(limit, 1, MAX_MATCHES))
                .toList();
    }

    private static ItemMatch match(Item item, Space space, List<String> terms) {
        String text = item.searchText();
        List<String> matched = terms.stream().filter(text::contains).toList();
        return new ItemMatch(item, space, matched, (double) matched.size() / terms.size());
    }

    private LocalDate expiryLimit() {
        return Expiries.warningLimit(LocalDate.ofInstant(clock.instant(), zone));
    }

    private boolean isMember(Item item, String userId) {
        return spaces.findMembership(item.spaceId(), userId).isPresent();
    }

    /**
     * Comprueba cada valor con el tipo de su campo y enlaza el lugar. Un campo de otro espacio, o ya borrado, no se
     * acepta.
     */
    private ItemDetails resolved(UUID spaceId, ItemDetails details) {
        Map<UUID, CustomField> known =
                fields.findBySpace(spaceId).stream().collect(Collectors.toMap(CustomField::id, Function.identity()));
        Map<UUID, String> values = new HashMap<>();
        details.customValues().forEach((fieldId, value) -> {
            CustomField field = known.get(fieldId);
            if (field == null) {
                throw new DomainValidationException("customValues." + fieldId, "Ese campo ya no existe");
            }
            String normalized = field.normalize(value);
            if (normalized != null) {
                values.put(fieldId, normalized);
            }
        });
        return details.withCustomValues(values).withLocation(places.resolve(spaceId, details.location()));
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Este objeto no existe o ya no tienes acceso");
    }
}
