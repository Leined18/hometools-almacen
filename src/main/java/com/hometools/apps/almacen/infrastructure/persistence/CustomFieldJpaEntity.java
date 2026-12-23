package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.model.FieldType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "custom_field")
class CustomFieldJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(nullable = false, length = CustomField.NAME_MAX)
    String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "field_type", nullable = false, length = 20)
    FieldType type;

    @Column(name = "sort_position", nullable = false)
    long position;

    protected CustomFieldJpaEntity() {}

    CustomFieldJpaEntity(CustomField field, long position) {
        this.id = field.id();
        this.spaceId = field.spaceId();
        this.name = field.name();
        this.type = field.type();
        this.position = position;
    }

    CustomField toDomain() {
        return new CustomField(id, spaceId, name, type);
    }
}
