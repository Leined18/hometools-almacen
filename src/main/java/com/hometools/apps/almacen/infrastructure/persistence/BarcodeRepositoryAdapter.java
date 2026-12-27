package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Adaptador de salida: códigos de barras con Spring Data JPA. */
@Component
class BarcodeRepositoryAdapter implements BarcodeRepository {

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
        link.itemId = itemId;
        jpa.saveAndFlush(link);
    }
}
