package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ListTemplate;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.Priority;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingEntry;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.util.UUID;

/**
 * Lleva a la lista de compras lo que empieza a escasear. Solo actúa al cruzar el aviso: si alguien lo quita de la
 * lista, no vuelve hasta que se reponga y escasee otra vez.
 */
class Restocker {

    private final ShoppingRepository shopping;
    private final ShoppingListRepository lists;
    private final PurchaseRepository purchases;
    private final SpaceRepository spaces;
    private final Clock clock;

    Restocker(
            ShoppingRepository shopping,
            ShoppingListRepository lists,
            PurchaseRepository purchases,
            SpaceRepository spaces,
            Clock clock) {
        this.shopping = shopping;
        this.lists = lists;
        this.purchases = purchases;
        this.spaces = spaces;
        this.clock = clock;
    }

    void stockChanged(boolean wasLow, Item item) {
        boolean low = item.details().isLow();
        if (low && !wasLow) {
            list(item);
        } else if (!low && wasLow) {
            shopping.deleteAutomatic(item.id());
        }
    }

    /** Se acaba de comprar: si sigue escaso, vuelve a la lista. */
    void restocked(Item item) {
        if (item.details().isLow()) {
            list(item);
        } else {
            stockChanged(true, item);
        }
    }

    void itemDeleted(UUID itemId) {
        shopping.deleteAutomatic(itemId);
    }

    /** Lo añade si no estaba ya. Con la lista llena no se añade: no debe impedir cambiar el inventario. */
    void list(Item item) {
        var pending = shopping.findBySpace(item.spaceId());
        ItemDetails d = item.details();
        boolean listed =
                pending.stream().anyMatch(entry -> item.id().equals(entry.itemId()) || entry.isNamed(d.name()));
        if (listed || pending.size() >= ShoppingEntry.MAX_PER_SPACE) {
            return;
        }
        Space space = spaces.findById(item.spaceId()).orElseThrow();
        ShoppingDetails details = new ShoppingDetails(
                d.name(),
                d.category(),
                d.location(),
                usualQuantity(item),
                d.unit(),
                d.price(),
                Priority.NORMAL,
                null,
                false,
                ShoppingListService.resolve(
                                lists.findBySpace(item.spaceId()),
                                ListTemplate.toRestock(d.category(), space.kind())
                                        .name())
                        .code(),
                null,
                d.tags());
        shopping.save(ShoppingEntry.create(item.spaceId(), item.id(), details, true, clock.instant()));
    }

    /** Lo mismo que la última vez; si nunca se compró, lo justo para dejar de escasear. */
    private int usualQuantity(Item item) {
        ItemDetails d = item.details();
        return purchases
                .findLast(item.id())
                .filter(last -> last.unit() == d.unit())
                .map(Purchase::quantity)
                .orElseGet(() -> d.unit() == MeasureUnit.UNIT
                        ? Math.clamp(d.minQuantity() + 1L - d.quantity(), 1, ItemDetails.QUANTITY_MAX)
                        : d.unit().priceQuantity());
    }
}
