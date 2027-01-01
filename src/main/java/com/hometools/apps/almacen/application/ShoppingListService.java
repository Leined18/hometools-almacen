package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.ListTemplate;
import com.hometools.apps.almacen.domain.model.ShoppingList;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de las listas de compras de un espacio. Las ordena cualquier miembro: nada de lo apuntado se pierde. */
@Transactional(readOnly = true)
public class ShoppingListService {

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final ShoppingListRepository lists;
    private final SpaceRepository spaces;
    private final SpaceAccess access;

    public ShoppingListService(ShoppingListRepository lists, SpaceRepository spaces) {
        this.lists = lists;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
    }

    public List<ShoppingList> list(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return lists.findBySpace(spaceId);
    }

    /** @param template de cuál propuesta sale; {@code null} si la inventa la persona */
    @Transactional
    public ShoppingList add(UUID spaceId, ListTemplate template, String name, String icon, String userId) {
        List<ShoppingList> existing = locked(spaceId, userId);
        if (existing.size() >= ShoppingList.MAX_PER_SPACE) {
            throw new ConflictException(
                    "too-many-lists", "Puedes tener como máximo " + ShoppingList.MAX_PER_SPACE + " listas");
        }
        if (template != null && template.isUsual()) {
            throw new DomainValidationException("template", "La lista habitual ya existe");
        }
        String code = template == null ? UUID.randomUUID().toString() : template.name();
        ensureFree(existing, code, name);
        ShoppingList list =
                new ShoppingList(spaceId, code, name, icon, existing.getLast().position() + 1);
        lists.add(list);
        AUDIT.info("list.created code={} space={} by={}", code, spaceId, userId);
        return list;
    }

    @Transactional
    public ShoppingList edit(UUID spaceId, String code, String name, String icon, String userId) {
        List<ShoppingList> existing = locked(spaceId, userId);
        ShoppingList edited = require(existing, code).edited(name, icon);
        ensureFree(existing.stream().filter(list -> !list.code().equals(code)).toList(), code, name);
        lists.update(edited);
        AUDIT.info("list.updated code={} space={} by={}", code, spaceId, userId);
        return edited;
    }

    /** Borra la lista, nunca lo apuntado en ella: pasa a la habitual. */
    @Transactional
    public void delete(UUID spaceId, String code, String userId) {
        List<ShoppingList> existing = locked(spaceId, userId);
        ShoppingList list = require(existing, code);
        if (list.isUsual()) {
            throw new ConflictException(
                    "usual-list", "La lista habitual no se puede borrar, pero sí cambiar de nombre");
        }
        lists.delete(list, usualOf(existing));
        AUDIT.info("list.deleted code={} space={} by={}", code, spaceId, userId);
    }

    static ShoppingList usualOf(List<ShoppingList> lists) {
        return lists.stream().filter(ShoppingList::isUsual).findFirst().orElseThrow();
    }

    /**
     * La lista con ese código. Sin código, o con el de una propuesta que este espacio no tiene, la habitual: así aciertan
     * Cocina y las versiones anteriores de la aplicación.
     */
    static ShoppingList resolve(List<ShoppingList> lists, String code) {
        return lists.stream()
                .filter(list -> list.code().equals(code))
                .findFirst()
                .orElseGet(() -> {
                    if (code != null && ListTemplate.find(code).isEmpty()) {
                        throw new DomainValidationException("list", "Esa lista ya no existe");
                    }
                    return usualOf(lists);
                });
    }

    private List<ShoppingList> locked(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        spaces.lock(spaceId);
        return lists.findBySpace(spaceId);
    }

    private static ShoppingList require(List<ShoppingList> lists, String code) {
        return lists.stream()
                .filter(list -> list.code().equals(code))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Esa lista ya no existe"));
    }

    private static void ensureFree(List<ShoppingList> others, String code, String name) {
        if (others.stream().anyMatch(list -> list.code().equals(code) || list.isNamed(name))) {
            throw new ConflictException("duplicate-list", "Ya hay una lista con ese nombre");
        }
    }
}
