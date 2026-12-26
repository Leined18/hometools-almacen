package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de la lista de compras: apuntar, comprar y consultar lo comprado. La usa cualquier miembro. */
@Transactional(readOnly = true)
public class ShoppingService {

    public static final int MAX_PAGE_SIZE = 100;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final ShoppingRepository shopping;
    private final PurchaseRepository purchases;
    private final ItemRepository items;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final PlaceDirectory places;
    private final Restocker restocker;
    private final Clock clock;

    public ShoppingService(
            ShoppingRepository shopping,
            PurchaseRepository purchases,
            ItemRepository items,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock) {
        this.shopping = shopping;
        this.purchases = purchases;
        this.items = items;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.places = new PlaceDirectory(places, spaces);
        this.restocker = new Restocker(shopping, purchases, clock);
        this.clock = clock;
    }

    public List<ShoppingEntry> list(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return shopping.findBySpace(spaceId);
    }

    @Transactional
    public ShoppingEntry add(UUID spaceId, NewShoppingEntry request, String userId) {
        access.requireMember(spaceId, userId);
        spaces.lock(spaceId);
        Item known = items.findByName(spaceId, request.name()).orElse(null);
        ShoppingDetails details = request.completedWith(known);
        List<ShoppingEntry> pending = shopping.findBySpace(spaceId);
        if (pending.size() >= ShoppingEntry.MAX_PER_SPACE) {
            throw new ConflictException(
                    "list-full", "La lista admite como máximo " + ShoppingEntry.MAX_PER_SPACE + " cosas");
        }
        ensureNotListed(pending, details.name());
        ShoppingEntry saved = shopping.save(
                ShoppingEntry.create(spaceId, idOf(known), resolved(spaceId, details, known), false, clock.instant()));
        AUDIT.info("shopping.added id={} space={} by={}", saved.id(), spaceId, userId);
        return saved;
    }

    /** @param expectedVersion versión que la persona tenía abierta; {@code null} para no comprobarla */
    @Transactional
    public ShoppingEntry update(UUID id, ShoppingDetails details, Long expectedVersion, String userId) {
        ShoppingEntry entry =
                shopping.findById(id).filter(e -> isMember(e, userId)).orElseThrow(ShoppingService::notFound);
        if (expectedVersion != null && expectedVersion != entry.version()) {
            throw new StaleVersionException();
        }
        UUID spaceId = entry.spaceId();
        spaces.lock(spaceId);
        ensureNotListed(
                shopping.findBySpace(spaceId).stream()
                        .filter(other -> !other.id().equals(id))
                        .toList(),
                details.name());
        Item known = entry.isNamed(details.name())
                ? itemOf(entry).orElse(null)
                : items.findByName(spaceId, details.name()).orElse(null);
        ShoppingEntry saved = shopping.save(entry.edited(idOf(known), resolved(spaceId, details, known)));
        AUDIT.info("shopping.updated id={} space={} by={}", id, spaceId, userId);
        return saved;
    }

    @Transactional
    public void delete(UUID id, String userId) {
        ShoppingEntry entry =
                shopping.findById(id).filter(e -> isMember(e, userId)).orElseThrow(ShoppingService::notFound);
        shopping.delete(id);
        AUDIT.info("shopping.deleted id={} space={} by={}", id, entry.spaceId(), userId);
    }

    /**
     * Pasa algo de la lista al almacén y lo apunta en el histórico, todo o nada. Si dos personas lo marcan a la vez,
     * solo cuenta una.
     *
     * @param total    lo pagado en total; {@code null} si no se sabe
     * @param location dónde se guarda; {@code null} para dejarlo donde ya estaba
     * @param expiresOn cuándo caduca lo comprado; {@code null} si no se sabe
     */
    @Transactional
    public Item purchase(UUID id, int quantity, BigDecimal total, String location, LocalDate expiresOn, String userId) {
        UUID spaceId = shopping.findById(id)
                .filter(e -> isMember(e, userId))
                .map(ShoppingEntry::spaceId)
                .orElseThrow(ShoppingService::notFound);
        spaces.lock(spaceId);
        ShoppingEntry entry = shopping.findByIdForUpdate(id).orElseThrow(ShoppingService::notFound);
        Instant now = clock.instant();
        Item item = itemOf(entry)
                .flatMap(known -> items.findByIdForUpdate(known.id()))
                .orElseGet(() -> newItem(entry, now));
        ensureSameUnit(entry.details(), item);
        String place = places.resolve(spaceId, location);
        // Se crea antes de cambiar nada: valida la cantidad y el importe.
        Purchase.of(item, quantity, total, now);
        Item stocked = items.save(item.withDetails(item.details().restocked(quantity, total, place, expiresOn), now));
        purchases.save(Purchase.of(stocked, quantity, total, now));
        shopping.delete(id);
        if (stocked.details().isLow()) {
            restocker.list(stocked);
        } else {
            restocker.stockChanged(true, stocked);
        }
        AUDIT.info("shopping.purchased id={} item={} space={} by={}", id, stocked.id(), spaceId, userId);
        return stocked;
    }

    public Page<Purchase> history(UUID spaceId, int page, int size, String userId) {
        access.requireMember(spaceId, userId);
        if (page < 0) {
            throw new DomainValidationException("page", "La página no puede ser negativa");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new DomainValidationException("size", "El tamaño de página debe estar entre 1 y " + MAX_PAGE_SIZE);
        }
        return purchases.findBySpace(spaceId, page, size);
    }

    /** Corrige lo que se pagó: cuenta en el presupuesto. No cambia el precio del objeto. */
    @Transactional
    public Purchase correctTotal(UUID purchaseId, BigDecimal total, String userId) {
        Purchase purchase = purchases
                .findById(purchaseId)
                .filter(p -> spaces.findMembership(p.spaceId(), userId).isPresent())
                .orElseThrow(() -> new NotFoundException("Esa compra ya no existe"));
        Purchase corrected = purchase.withTotal(total);
        purchases.save(corrected);
        AUDIT.info("purchase.corrected id={} space={} by={}", purchaseId, purchase.spaceId(), userId);
        return corrected;
    }

    private Item newItem(ShoppingEntry entry, Instant now) {
        ShoppingDetails d = entry.details();
        ItemDetails details =
                new ItemDetails(d.name(), d.category(), null, null, 0, d.unit(), null, d.price(), Map.of());
        return Item.create(entry.spaceId(), spaces.nextItemNumber(entry.spaceId()), details, now);
    }

    /** El objeto enlazado; si se borró o se creó después de apuntarlo, el que se llame igual. */
    private Optional<Item> itemOf(ShoppingEntry entry) {
        return Optional.ofNullable(entry.itemId())
                .flatMap(items::findById)
                .or(() -> items.findByName(entry.spaceId(), entry.details().name()));
    }

    private ShoppingDetails resolved(UUID spaceId, ShoppingDetails details, Item known) {
        if (known != null) {
            ensureSameUnit(details, known);
        }
        return details.withLocation(places.resolve(spaceId, details.location()));
    }

    /** No se pueden sumar gramos a unidades. */
    private static void ensureSameUnit(ShoppingDetails details, Item item) {
        if (details.unit() != item.details().unit()) {
            throw new DomainValidationException(
                    "unit", "En el almacén se mide de otra forma. Usa la misma medida o cámbiala en su ficha");
        }
    }

    private static void ensureNotListed(List<ShoppingEntry> pending, String name) {
        if (pending.stream().anyMatch(entry -> entry.isNamed(name))) {
            throw new ConflictException("already-listed", "«" + name + "» ya está en la lista");
        }
    }

    private boolean isMember(ShoppingEntry entry, String userId) {
        return spaces.findMembership(entry.spaceId(), userId).isPresent();
    }

    private static UUID idOf(Item item) {
        return item == null ? null : item.id();
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Ya no está en la lista: alguien lo compró o lo quitó");
    }
}
