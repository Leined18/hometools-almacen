package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.CatalogProduct;
import com.hometools.apps.almacen.domain.model.MissingPhoto;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Pone a lo ya escaneado la foto del catálogo que le falte, sin tocar la que haya puesto o quitado la casa. */
public class CatalogPhotos {

    private static final Logger LOG = LoggerFactory.getLogger(CatalogPhotos.class);
    /** Por vuelta: el catálogo es público y gratuito, no hay que agobiarlo. */
    private static final int BATCH = 20;

    private final BarcodeRepository barcodes;
    private final ProductCatalog catalog;
    private final PhotoService photos;

    public CatalogPhotos(BarcodeRepository barcodes, ProductCatalog catalog, PhotoService photos) {
        this.barcodes = barcodes;
        this.catalog = catalog;
        this.photos = photos;
    }

    /** Sin transacción: mientras contesta el catálogo no se retiene la base de datos. */
    public void fill() {
        int found = 0;
        for (MissingPhoto missing : barcodes.findMissingPhotos(BATCH)) {
            CatalogProduct product =
                    missing.barcode().isInternal() ? CatalogProduct.UNKNOWN : catalog.find(missing.barcode());
            if (!product.complete()) {
                barcodes.photoTried(missing.spaceId(), missing.barcode());
                continue;
            }
            if (product.photo() != null && photos.putFromCatalog(missing.itemId(), product.photo())) {
                found++;
            }
            barcodes.photoSettled(missing.spaceId(), missing.barcode());
        }
        if (found > 0) {
            LOG.info("Fotos del catálogo puestas a objetos ya escaneados: {}", found);
        }
    }
}
