package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.ItemPhoto;
import com.hometools.apps.almacen.domain.model.PlacePhoto;
import com.hometools.apps.almacen.domain.port.PhotoRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Adaptador de salida: fotos en la propia base de datos, dentro de sus copias de seguridad. */
@Component
class PhotoRepositoryAdapter implements PhotoRepository {

    private final PhotoJpaRepository jpa;
    private final PlacePhotoJpaRepository places;

    PhotoRepositoryAdapter(PhotoJpaRepository jpa, PlacePhotoJpaRepository places) {
        this.jpa = jpa;
        this.places = places;
    }

    @Override
    public void add(ItemPhoto photo) {
        jpa.saveAndFlush(new PhotoJpaEntity(photo));
    }

    @Override
    public Optional<ItemPhoto> findById(UUID id) {
        return jpa.findById(id).map(PhotoJpaEntity::toDomain);
    }

    @Override
    public void add(PlacePhoto photo) {
        places.saveAndFlush(new PlacePhotoJpaEntity(photo));
    }

    @Override
    public Optional<PlacePhoto> findOfPlace(UUID id) {
        return places.findById(id).map(PlacePhotoJpaEntity::toDomain);
    }

    @Override
    public void deletePlacePhoto(UUID id) {
        places.deleteById(id);
        places.flush();
    }

    @Override
    public long usedBytes(UUID spaceId) {
        return jpa.usedBytes(spaceId) + places.usedBytes(spaceId);
    }

    @Override
    public void deleteOf(UUID itemId) {
        jpa.removeOf(itemId);
    }
}
