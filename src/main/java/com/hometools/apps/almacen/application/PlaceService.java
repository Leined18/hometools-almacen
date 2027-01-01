package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.Place;
import com.hometools.apps.almacen.domain.model.PlacePicture;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de los lugares. Cualquier miembro los crea al usarlos; ordenarlos es cosa de los propietarios. */
@Transactional(readOnly = true)
public class PlaceService {

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final PlaceRepository places;
    private final ItemRepository items;
    private final ShoppingRepository shopping;
    private final PurchaseRepository purchases;
    private final ExpenseRepository expenses;
    private final RecurringExpenseRepository recurring;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final PlaceDirectory directory;

    public PlaceService(
            PlaceRepository places,
            ItemRepository items,
            ShoppingRepository shopping,
            PurchaseRepository purchases,
            ExpenseRepository expenses,
            RecurringExpenseRepository recurring,
            SpaceRepository spaces) {
        this.places = places;
        this.items = items;
        this.shopping = shopping;
        this.purchases = purchases;
        this.expenses = expenses;
        this.recurring = recurring;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.directory = new PlaceDirectory(places, spaces);
    }

    public List<Place> list(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return places.findBySpace(spaceId);
    }

    @Transactional
    public Place add(UUID spaceId, String name, PlacePicture picture, String userId) {
        access.requireMember(spaceId, userId);
        spaces.lock(spaceId);
        List<Place> existing = places.findBySpace(spaceId);
        ensureFree(existing, name);
        Place place = directory.create(spaceId, name, existing).showing(picture, null);
        places.save(place);
        AUDIT.info("place.created id={} space={} by={}", place.id(), spaceId, userId);
        return place;
    }

    /**
     * Cambia el nombre y cómo se ve.
     *
     * @param picture {@code null} para dejarlo como se ve
     * @param photoId la foto que se enseña; {@code null} para el dibujo
     */
    @Transactional
    public Place edit(UUID spaceId, UUID placeId, String name, PlacePicture picture, UUID photoId, String userId) {
        access.requireOwner(spaceId, userId);
        spaces.lock(spaceId);
        List<Place> existing = places.findBySpace(spaceId);
        Place current = require(existing, placeId);
        Place renamed = (picture == null ? current : current.showing(picture, photoId)).renamed(name);
        ensureFree(existing.stream().filter(p -> !p.id().equals(placeId)).toList(), name);
        places.save(renamed);
        if (renamed.name().equals(current.name())) {
            return renamed;
        }
        moveSpending(spaceId, current.name(), renamed.name());
        recurring.movePlace(spaceId, current.name(), renamed.name());
        // El lugar también se busca: hay que rehacer el texto de búsqueda de sus objetos.
        items.findInPlace(spaceId, renamed.name()).forEach(items::save);
        AUDIT.info("place.renamed id={} space={} by={}", placeId, spaceId, userId);
        return renamed;
    }

    /**
     * Borra el lugar, nunca lo que hay en él.
     *
     * @param moveTo lugar al que pasan sus cosas; {@code null} para dejarlas sin colocar
     */
    @Transactional
    public void delete(UUID spaceId, UUID placeId, UUID moveTo, String userId) {
        access.requireOwner(spaceId, userId);
        spaces.lock(spaceId);
        List<Place> existing = places.findBySpace(spaceId);
        Place place = require(existing, placeId);
        if (placeId.equals(moveTo)) {
            throw new ConflictException("same-place", "Elige otro lugar para sus cosas");
        }
        String target = moveTo == null ? null : require(existing, moveTo).name();
        for (Item item : items.findInPlace(spaceId, place.name())) {
            items.save(item.withDetails(item.details().withLocation(target), item.updatedAt()));
        }
        shopping.movePlace(spaceId, place.name(), target);
        recurring.movePlace(spaceId, place.name(), target);
        if (target != null) {
            moveSpending(spaceId, place.name(), target);
        }
        places.delete(placeId);
        AUDIT.info("place.deleted id={} space={} by={}", placeId, spaceId, userId);
    }

    /** Lo ya gastado sigue contando en el presupuesto del mismo lugar. */
    private void moveSpending(UUID spaceId, String location, String newLocation) {
        purchases.movePlace(spaceId, location, newLocation);
        expenses.movePlace(spaceId, location, newLocation);
    }

    private static Place require(List<Place> places, UUID id) {
        return places.stream()
                .filter(place -> place.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Ese lugar ya no existe"));
    }

    private static void ensureFree(List<Place> others, String name) {
        if (PlaceDirectory.find(others, name).isPresent()) {
            throw new ConflictException("duplicate-place", "Ya hay un lugar con ese nombre");
        }
    }
}
