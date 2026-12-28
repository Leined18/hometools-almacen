package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.model.WeeklyCheck;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/**
 * El repaso de la semana. Se calcula al preguntar, sin tareas programadas: el módulo puede estar dormido. Las preguntas
 * son del espacio: si una persona contesta, a las demás ya no les salen.
 */
@Transactional(readOnly = true)
public class WeeklyCheckService {

    private final ItemRepository items;
    private final SpaceRepository spaces;
    private final ItemService inventory;
    private final SpaceAccess access;
    private final Clock clock;
    private final ZoneId zone;

    /** @param zone de qué lugar es el lunes en que empieza la semana */
    public WeeklyCheckService(
            ItemRepository items, SpaceRepository spaces, ItemService inventory, Clock clock, ZoneId zone) {
        this.items = items;
        this.spaces = spaces;
        this.inventory = inventory;
        this.access = new SpaceAccess(spaces);
        this.clock = clock;
        this.zone = zone;
    }

    /** Los espacios de la persona en los que queda algo por repasar. */
    public List<WeeklyCheck> pending(String userId) {
        Instant since = weekStart();
        return spaces.findMemberships(userId).stream()
                .map(membership -> check(membership.space(), since))
                .filter(check -> check.pending() > 0)
                .toList();
    }

    /** Lo que falta por repasar en un espacio, primero lo que lleva más tiempo sin tocarse. */
    public List<Item> questions(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return questions(spaceId, weekStart());
    }

    /** @param quantity cuánto queda; {@code null} si no se sabe: no se vuelve a preguntar esta semana */
    @Transactional
    public Item answer(UUID itemId, Integer quantity, String userId) {
        Item item = quantity == null ? inventory.get(itemId, userId) : inventory.setQuantity(itemId, quantity, userId);
        items.markChecked(itemId, clock.instant());
        return item;
    }

    private WeeklyCheck check(Space space, Instant since) {
        return new WeeklyCheck(
                space.id(), space.name(), questions(space.id(), since).size(), since);
    }

    private List<Item> questions(UUID spaceId, Instant since) {
        long left = WeeklyCheck.QUESTIONS - items.countCheckedSince(spaceId, since);
        return left <= 0 ? List.of() : items.findUntouchedSince(spaceId, since, (int) left);
    }

    private Instant weekStart() {
        return WeeklyCheck.weekStart(clock.instant(), zone);
    }
}
