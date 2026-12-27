package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemPhoto;
import com.hometools.apps.almacen.domain.model.PhotoRef;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PhotoRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de las fotos de los objetos. Solo las ven y las cambian los miembros del espacio. */
@Transactional(readOnly = true)
public class PhotoService {

    /** Van en la copia de seguridad diaria: caben unas mil. */
    public static final long MAX_SPACE_BYTES = 50L * 1024 * 1024;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final PhotoRepository photos;
    private final ItemRepository items;
    private final SpaceRepository spaces;
    private final Clock clock;

    public PhotoService(PhotoRepository photos, ItemRepository items, SpaceRepository spaces, Clock clock) {
        this.photos = photos;
        this.items = items;
        this.spaces = spaces;
        this.clock = clock;
    }

    /** Pone la foto del objeto en lugar de la que tuviera. La del catálogo solo cubre la que falte. */
    @Transactional
    public Item put(UUID itemId, ReceiptFile file, boolean fromCatalog, String userId) {
        Item item = itemOf(itemId, userId);
        if (fromCatalog && item.photo() != null) {
            return item;
        }
        ItemPhoto photo = new ItemPhoto(UUID.randomUUID(), item.spaceId(), itemId, file);
        photos.deleteOf(itemId);
        if (photos.usedBytes(item.spaceId()) + file.bytes().length > MAX_SPACE_BYTES) {
            throw new ConflictException(
                    "photos-full", "No caben más fotos en este espacio. Quita alguna para guardar otra");
        }
        photos.add(photo);
        AUDIT.info("photo.saved item={} space={} by={}", itemId, item.spaceId(), userId);
        return items.save(item.withPhoto(new PhotoRef(photo.id(), fromCatalog), clock.instant()));
    }

    @Transactional
    public Item remove(UUID itemId, String userId) {
        Item item = itemOf(itemId, userId);
        photos.deleteOf(itemId);
        AUDIT.info("photo.deleted item={} space={} by={}", itemId, item.spaceId(), userId);
        return items.save(item.withPhoto(null, clock.instant()));
    }

    public ReceiptFile get(UUID id, String userId) {
        return photos.findById(id)
                .filter(photo -> spaces.findMembership(photo.spaceId(), userId).isPresent())
                .map(ItemPhoto::file)
                .orElseThrow(() -> new NotFoundException("Esa foto ya no existe"));
    }

    private Item itemOf(UUID id, String userId) {
        return items.findByIdForUpdate(id)
                .filter(item -> spaces.findMembership(item.spaceId(), userId).isPresent())
                .orElseThrow(() -> new NotFoundException("Este objeto no existe o ya no tienes acceso"));
    }
}
