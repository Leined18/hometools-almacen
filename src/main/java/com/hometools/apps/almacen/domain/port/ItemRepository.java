package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemFacets;
import com.hometools.apps.almacen.domain.model.ItemSearch;
import com.hometools.apps.almacen.domain.model.Page;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: objetos de los almacenes. */
public interface ItemRepository {

    /** @throws com.hometools.apps.almacen.application.StaleVersionException si alguien lo cambió antes */
    Item save(Item item);

    Optional<Item> findById(UUID id);

    /** Como {@link #findById}, pero nadie más puede cambiarlo hasta que acabe la transacción. */
    Optional<Item> findByIdForUpdate(UUID id);

    /** @param expiryLimit hasta qué fecha «caduca pronto» */
    Page<Item> search(UUID spaceId, ItemSearch search, LocalDate expiryLimit);

    /** Objetos de esos espacios que contienen alguno de los términos, ya normalizados. */
    List<Item> findMatching(Collection<UUID> spaceIds, List<String> terms, int limit);

    /** El objeto con ese nombre, sin distinguir tildes ni mayúsculas. Si hay varios, el último que se tocó. */
    Optional<Item> findByName(UUID spaceId, String name);

    List<Item> findInPlace(UUID spaceId, String location);

    /** Sin distinguir mayúsculas, como al filtrar. */
    List<Item> findInCategory(UUID spaceId, String category);

    List<Item> findWithField(UUID fieldId);

    /** @param expiryLimit hasta qué fecha «caduca pronto» */
    ItemFacets facets(UUID spaceId, LocalDate expiryLimit);

    /** Lo que valen las cosas de cada lugar, por su nombre. Sin las que no tienen lugar o precio. */
    Map<String, BigDecimal> valueByPlace(UUID spaceId);

    /** Los que nadie ha cambiado ni repasado desde entonces, primero los que llevan más tiempo así. */
    List<Item> findUntouchedSince(UUID spaceId, Instant since, int limit);

    long countCheckedSince(UUID spaceId, Instant since);

    /** No cuenta como un cambio: no altera la versión ni la fecha del objeto. */
    void markChecked(UUID id, Instant now);

    void delete(UUID id);
}
