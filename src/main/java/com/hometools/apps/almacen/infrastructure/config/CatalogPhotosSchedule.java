package com.hometools.apps.almacen.infrastructure.config;

import com.hometools.apps.almacen.application.CatalogPhotos;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** Al poco de arrancar y cada hora, busca las fotos que falten. */
@Configuration
@EnableScheduling
class CatalogPhotosSchedule {

    private final CatalogPhotos photos;

    CatalogPhotosSchedule(CatalogPhotos photos) {
        this.photos = photos;
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT1H")
    void fill() {
        photos.fill();
    }
}
