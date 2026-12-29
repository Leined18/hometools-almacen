package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.BoughtLine;
import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.Expiries;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ListTemplate;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.MerchantTotal;
import com.hometools.apps.almacen.domain.model.Page;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.SearchText;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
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
    private final ShoppingListRepository lists;
    private final PurchaseRepository purchases;
    private final ItemRepository items;
    private final BarcodeRepository barcodes;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final PlaceDirectory places;
    private final Restocker restocker;
    private final Clock clock;
    private final ZoneId zone;

    /** @param zone de qué lugar es el día en que se compró */
    public ShoppingService(
            ShoppingRepository shopping,
            ShoppingListRepository lists,
            PurchaseRepository purchases,
            ItemRepository items,
            BarcodeRepository barcodes,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            ZoneId zone) {
        this.shopping = shopping;
        this.lists = lists;
        this.purchases = purchases;
        this.items = items;
        this.barcodes = barcodes;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.places = new PlaceDirectory(places, spaces);
        this.restocker = new Restocker(shopping, lists, purchases, spaces, clock);
        this.clock = clock;
        this.zone = zone;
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
        ShoppingDetails details = listed(spaceId, request.completedWith(known));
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
        ShoppingEntry saved =
                shopping.save(entry.edited(idOf(known), resolved(spaceId, listed(spaceId, details), known)));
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
                .orElseGet(() -> newItem(
                        spaceId,
                        entry.details().name(),
                        stockCategory(entry.details()),
                        entry.details().tags(),
                        entry.details().detail(),
                        entry.details().unit(),
                        entry.details().price(),
                        now));
        ensureSameUnit(entry.details().unit(), item);
        String place = places.resolve(spaceId, location);
        // Se crea antes de cambiar nada: valida la cantidad y el importe.
        Purchase.of(item, quantity, total, now, true, null, null);
        Item stocked = items.save(item.withDetails(item.details().restocked(quantity, total, place, expiresOn), now));
        purchases.save(Purchase.of(stocked, quantity, total, now, true, null, null));
        shopping.delete(id);
        restocker.restocked(stocked);
        AUDIT.info("shopping.purchased id={} item={} space={} by={}", id, stocked.id(), spaceId, userId);
        return stocked;
    }

    /**
     * Apunta de una vez todo lo que hay en un tique, todo o nada. Los objetos que no existían se crean; los
     * servicios solo quedan en el histórico. Un tique repetido no se rechaza: su código puede ser el mismo en todos los
     * de una tienda. Avisa la interfaz, con {@link #recordedFrom}.
     */
    @Transactional
    public List<Purchase> record(UUID spaceId, BoughtReceipt receipt, String userId) {
        access.requireMember(spaceId, userId);
        List<BoughtLine> lines = receipt.lines();
        if (lines.isEmpty() || lines.size() > BoughtLine.MAX_PER_RECEIPT) {
            throw new DomainValidationException(
                    "lines", "Indica entre 1 y " + BoughtLine.MAX_PER_RECEIPT + " cosas compradas");
        }
        Instant purchasedAt = momentOf(receipt.purchasedOn());
        spaces.lock(spaceId);
        String shop = knownMerchant(spaceId, receipt.merchant());
        List<Purchase> recorded = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            try {
                recorded.add(record(spaceId, shop, lines.get(i), purchasedAt, receipt));
            } catch (DomainValidationException e) {
                throw new DomainValidationException("lines[" + i + "]." + e.field(), e.getMessage());
            }
        }
        AUDIT.info(
                "purchases.recorded count={} counted={} space={} by={}",
                recorded.size(),
                receipt.counted(),
                spaceId,
                userId);
        return recorded;
    }

    private Purchase record(
            UUID spaceId, String merchant, BoughtLine line, Instant purchasedAt, BoughtReceipt receipt) {
        boolean counted = receipt.counted();
        if (line.service()) {
            Purchase paid = Purchase.ofService(spaceId, line, purchasedAt, counted, merchant, receipt.code());
            purchases.save(paid);
            return paid;
        }
        Instant now = clock.instant();
        Item item = items.findByName(spaceId, line.name())
                .flatMap(known -> items.findByIdForUpdate(known.id()))
                .orElseGet(() -> newItem(spaceId, line.name(), null, List.of(), null, line.unit(), null, now));
        ensureSameUnit(line.unit(), item);
        ItemDetails placed = item.details().classified(line.category(), places.resolve(spaceId, line.location()));
        ItemDetails details = receipt.stocked()
                ? placed.restocked(line.quantity(), line.total(), null, null)
                : placed.pricedIfUnknown(line.quantity(), line.total());
        Item saved = items.save(item.withDetails(details, now));
        Purchase purchase =
                Purchase.of(saved, line.quantity(), line.total(), purchasedAt, counted, merchant, receipt.code());
        purchases.save(purchase);
        if (line.barcode() != null) {
            barcodes.link(spaceId, line.barcode(), saved.id());
        }
        if (receipt.stocked()) {
            shopping.findBySpace(spaceId).stream()
                    .filter(entry -> saved.id().equals(entry.itemId()) || entry.isNamed(line.name()))
                    .forEach(entry -> shopping.delete(entry.id()));
            restocker.restocked(saved);
        }
        return purchase;
    }

    /** Lo que ya se apuntó de un tique, por la huella de su código; vacío si es nuevo. */
    public List<Purchase> recordedFrom(UUID spaceId, String receiptCode, String userId) {
        access.requireMember(spaceId, userId);
        return purchases.findByReceiptCode(spaceId, receiptCode);
    }

    /** «MERCADONA» y «Mercadona» son el mismo: se queda como se escribió la primera vez. */
    private String knownMerchant(UUID spaceId, String merchant) {
        if (merchant == null || merchant.isBlank()) {
            return null;
        }
        String wanted = SearchText.fold(merchant).strip();
        return purchases.spentByMerchant(spaceId, Instant.EPOCH, clock.instant()).stream()
                .map(MerchantTotal::name)
                .filter(name -> SearchText.fold(name).equals(wanted))
                .findFirst()
                .orElse(merchant);
    }

    /** De un día pasado no se sabe la hora: el mediodía cae siempre en ese día. */
    private Instant momentOf(LocalDate day) {
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, zone);
        if (day == null || day.equals(today)) {
            return now;
        }
        if (day.isAfter(today) || day.getYear() < 2000) {
            throw new DomainValidationException("purchasedOn", "Indica una fecha válida, que no sea futura");
        }
        return day.atTime(12, 0).atZone(zone).toInstant();
    }

    public Page<Purchase> history(UUID spaceId, boolean cleared, int page, int size, String userId) {
        access.requireMember(spaceId, userId);
        if (page < 0) {
            throw new DomainValidationException("page", "La página no puede ser negativa");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new DomainValidationException("size", "El tamaño de página debe estar entre 1 y " + MAX_PAGE_SIZE);
        }
        return purchases.findBySpace(spaceId, cleared, page, size);
    }

    /** Aparta de la vista todo lo comprado, o lo recupera. Sigue contando en el presupuesto y en los precios. */
    @Transactional
    public void clearAll(UUID spaceId, boolean cleared, String userId) {
        access.requireMember(spaceId, userId);
        purchases.markAllCleared(spaceId, cleared);
        AUDIT.info("purchases.cleared={} space={} by={}", cleared, spaceId, userId);
    }

    /** Lo mismo con una sola compra. */
    @Transactional
    public void clear(UUID purchaseId, boolean cleared, String userId) {
        Purchase purchase = purchaseOf(purchaseId, userId);
        purchases.markCleared(purchaseId, cleared);
        AUDIT.info("purchase.cleared={} id={} space={} by={}", cleared, purchaseId, purchase.spaceId(), userId);
    }

    /** Corrige lo que se pagó: cuenta en el presupuesto. No cambia el precio del objeto. */
    @Transactional
    public Purchase correctTotal(UUID purchaseId, BigDecimal total, String userId) {
        Purchase purchase = purchaseOf(purchaseId, userId);
        Purchase corrected = purchase.withTotal(total);
        purchases.save(corrected);
        AUDIT.info("purchase.corrected id={} space={} by={}", purchaseId, purchase.spaceId(), userId);
        return corrected;
    }

    private Purchase purchaseOf(UUID id, String userId) {
        return purchases
                .findById(id)
                .filter(p -> spaces.findMembership(p.spaceId(), userId).isPresent())
                .orElseThrow(() -> new NotFoundException("Esa compra ya no existe"));
    }

    private static String stockCategory(ShoppingDetails details) {
        return details.category() != null
                ? details.category()
                : ListTemplate.find(details.list())
                        .map(ListTemplate::stockCategory)
                        .orElse(null);
    }

    private Item newItem(
            UUID spaceId,
            String name,
            String category,
            List<String> tags,
            String notes,
            MeasureUnit unit,
            BigDecimal price,
            Instant now) {
        ItemDetails details =
                new ItemDetails(name, category, null, notes, 0, unit, null, price, Map.of(), Expiries.NONE, tags);
        return Item.create(spaceId, spaces.nextItemNumber(spaceId), details, now);
    }

    /** El objeto enlazado; si se borró o se creó después de apuntarlo, el que se llame igual. */
    private Optional<Item> itemOf(ShoppingEntry entry) {
        return Optional.ofNullable(entry.itemId())
                .flatMap(items::findById)
                .or(() -> items.findByName(entry.spaceId(), entry.details().name()));
    }

    private ShoppingDetails listed(UUID spaceId, ShoppingDetails details) {
        return details.listedIn(ShoppingListService.resolve(lists.findBySpace(spaceId), details.list()));
    }

    private ShoppingDetails resolved(UUID spaceId, ShoppingDetails details, Item known) {
        if (known != null) {
            ensureSameUnit(details.unit(), known);
        }
        return details.withLocation(places.resolve(spaceId, details.location()));
    }

    /** No se pueden sumar gramos a unidades. */
    private static void ensureSameUnit(MeasureUnit unit, Item item) {
        if (unit != item.details().unit()) {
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
