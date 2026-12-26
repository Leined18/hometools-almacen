package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Receipt;
import com.hometools.apps.almacen.domain.port.ReceiptRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: tiques en la propia base de datos, dentro de sus copias de seguridad. */
@Component
class ReceiptRepositoryAdapter implements ReceiptRepository {

    private final ReceiptJpaRepository jpa;

    ReceiptRepositoryAdapter(ReceiptJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void add(Receipt receipt) {
        jpa.saveAndFlush(new ReceiptJpaEntity(receipt));
    }

    @Override
    public Optional<Receipt> findById(UUID id) {
        return jpa.findById(id).map(ReceiptJpaEntity::toDomain);
    }

    @Override
    public long usedBytes(UUID spaceId) {
        return jpa.usedBytes(spaceId);
    }

    @Override
    public void delete(UUID id) {
        jpa.remove(id);
    }

    @Override
    public void deleteIfUnused(UUID id) {
        jpa.removeIfUnused(id);
    }
}
