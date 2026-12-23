package com.hometools.apps.almacen.domain.model;

import java.time.Instant;
import java.util.UUID;

/** Un almacén compartido por una casa o una empresa. Nadie de fuera sabe que existe. */
public record Space(UUID id, String name, SpaceKind kind, Instant createdAt) {

    public static final int NAME_MAX = 80;

    public Space {
        name = Text.required("name", name, NAME_MAX);
        if (kind == null) {
            throw new DomainValidationException("kind", "Elige si es una casa o una empresa");
        }
    }

    public Space edited(String newName, SpaceKind newKind) {
        return new Space(id, newName, newKind, createdAt);
    }
}
