package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.CustomField;
import com.hometools.apps.almacen.domain.model.FieldType;
import com.hometools.apps.almacen.domain.port.CustomFieldRepository;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de los campos propios. Los definen los propietarios; todos los miembros los rellenan. */
@Transactional(readOnly = true)
public class CustomFieldService {

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final CustomFieldRepository fields;
    private final ItemRepository items;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final Clock clock;

    public CustomFieldService(CustomFieldRepository fields, ItemRepository items, SpaceRepository spaces, Clock clock) {
        this.fields = fields;
        this.items = items;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.clock = clock;
    }

    public List<CustomField> list(UUID spaceId, String userId) {
        access.requireMember(spaceId, userId);
        return fields.findBySpace(spaceId);
    }

    @Transactional
    public CustomField add(UUID spaceId, String name, FieldType type, String userId) {
        access.requireOwner(spaceId, userId);
        spaces.lock(spaceId);
        CustomField field = new CustomField(UUID.randomUUID(), spaceId, name, type);
        List<CustomField> existing = fields.findBySpace(spaceId);
        if (existing.size() >= CustomField.MAX_PER_SPACE) {
            throw new ConflictException(
                    "too-many-fields", "Puedes tener como máximo " + CustomField.MAX_PER_SPACE + " campos propios");
        }
        if (existing.stream().anyMatch(other -> other.name().equalsIgnoreCase(field.name()))) {
            throw new ConflictException("duplicate-field", "Ya hay un campo con ese nombre");
        }
        fields.add(field, clock.instant().toEpochMilli());
        AUDIT.info("field.created id={} space={} by={}", field.id(), spaceId, userId);
        return field;
    }

    /** Borra el campo y su valor en todos los objetos. */
    @Transactional
    public void delete(UUID spaceId, UUID fieldId, String userId) {
        access.requireOwner(spaceId, userId);
        if (fields.findBySpace(spaceId).stream().noneMatch(field -> field.id().equals(fieldId))) {
            throw new NotFoundException("Ese campo ya no existe");
        }
        items.findWithField(fieldId)
                .forEach(item -> items.save(item.withDetails(item.details().withoutField(fieldId), clock.instant())));
        fields.delete(fieldId);
        AUDIT.info("field.deleted id={} space={} by={}", fieldId, spaceId, userId);
    }
}
