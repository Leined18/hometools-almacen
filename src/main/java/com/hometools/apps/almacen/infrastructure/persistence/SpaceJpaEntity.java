package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Space;
import com.hometools.apps.almacen.domain.model.SpaceKind;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "space")
class SpaceJpaEntity {

    @Id
    UUID id;

    @Column(nullable = false, length = Space.NAME_MAX)
    String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    SpaceKind kind;

    /** Solo la cambia {@link SpaceJpaRepository#reserveItemNumber}, para no pisar números reservados a la vez. */
    @Column(name = "last_item_number", nullable = false, updatable = false)
    int lastItemNumber;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    protected SpaceJpaEntity() {}

    static SpaceJpaEntity from(Space space) {
        SpaceJpaEntity entity = new SpaceJpaEntity();
        entity.id = space.id();
        entity.name = space.name();
        entity.kind = space.kind();
        entity.createdAt = space.createdAt();
        return entity;
    }

    Space toDomain() {
        return new Space(id, name, kind, createdAt);
    }
}
