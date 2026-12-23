package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.port.CustomFieldRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: campos propios con Spring Data JPA. */
@Component
class CustomFieldRepositoryAdapter implements CustomFieldRepository {

    private final CustomFieldJpaRepository jpa;

    CustomFieldRepositoryAdapter(CustomFieldJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public List<CustomField> findBySpace(UUID spaceId) {
        return jpa.findBySpaceIdOrderByPosition(spaceId).stream()
                .map(CustomFieldJpaEntity::toDomain)
                .toList();
    }

    @Override
    public void add(CustomField field, long position) {
        jpa.saveAndFlush(new CustomFieldJpaEntity(field, position));
    }

    @Override
    public void delete(UUID fieldId) {
        jpa.deleteById(fieldId);
    }
}
