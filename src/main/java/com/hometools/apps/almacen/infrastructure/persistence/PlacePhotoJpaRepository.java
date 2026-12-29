package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PlacePhotoJpaRepository extends JpaRepository<PlacePhotoJpaEntity, UUID> {

    /** Qué fotos tiene cada lugar, sin leer su contenido. */
    record PhotoOfPlace(UUID placeId, UUID id) {}

    @Query("select new com.hometools.apps.almacen.infrastructure.persistence.PlacePhotoJpaRepository$PhotoOfPlace("
            + "p.placeId, p.id) from PlacePhotoJpaEntity p where p.spaceId = :spaceId order by p.createdAt, p.id")
    List<PhotoOfPlace> findRefs(UUID spaceId);

    @Query("select coalesce(sum(p.size), 0L) from PlacePhotoJpaEntity p where p.spaceId = :spaceId")
    long usedBytes(UUID spaceId);
}
