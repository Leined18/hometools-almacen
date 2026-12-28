package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.MissingPhoto;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Adaptador de salida: códigos de barras con Spring Data JPA. */
@Component
class BarcodeRepositoryAdapter implements BarcodeRepository {

    /** Al llegar aquí se deja de buscar su foto. */
    private static final short MAX_PHOTO_TRIES = 5;

    private final BarcodeJpaRepository jpa;
    private final ItemJpaRepository items;

    BarcodeRepositoryAdapter(BarcodeJpaRepository jpa, ItemJpaRepository items) {
        this.jpa = jpa;
        this.items = items;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Item> findItem(UUID spaceId, Barcode barcode) {
        return jpa.findBySpaceIdAndCode(spaceId, barcode.value())
                .flatMap(link -> items.findById(link.itemId))
                .map(ItemJpaEntity::toDomain);
    }

    @Override
    @Transactional
    public void link(UUID spaceId, Barcode barcode, UUID itemId) {
        BarcodeJpaEntity link = jpa.findBySpaceIdAndCode(spaceId, barcode.value())
                .orElseGet(() -> new BarcodeJpaEntity(spaceId, barcode.value()));
        if (!itemId.equals(link.itemId)) {
            link.itemId = itemId;
            link.photoTries = 0;
        }
        jpa.saveAndFlush(link);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissingPhoto> findMissingPhotos(int limit) {
        return jpa.findMissingPhotos(MAX_PHOTO_TRIES, Limit.of(limit)).stream()
                .map(link -> new MissingPhoto(link.itemId, link.spaceId, new Barcode(link.code)))
                .toList();
    }

    @Override
    @Transactional
    public void photoTried(UUID spaceId, Barcode barcode) {
        jpa.findBySpaceIdAndCode(spaceId, barcode.value()).ifPresent(link -> link.photoTries++);
    }

    @Override
    @Transactional
    public void photoSettled(UUID spaceId, Barcode barcode) {
        jpa.findBySpaceIdAndCode(spaceId, barcode.value()).ifPresent(link -> link.photoTries = MAX_PHOTO_TRIES);
    }

    @Override
    @Transactional
    public void photoDeclined(UUID itemId) {
        jpa.setTriesOf(itemId, MAX_PHOTO_TRIES);
    }
}
