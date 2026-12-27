package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.ScannedProduct;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.util.Optional;
import java.util.UUID;

/**
 * Reconoce un producto por su código de barras. Sin transacción: no se retiene una conexión a la base de datos mientras
 * responde el catálogo.
 */
public class BarcodeService {

    private final BarcodeRepository barcodes;
    private final ProductCatalog catalog;
    private final SpaceAccess access;

    public BarcodeService(BarcodeRepository barcodes, ProductCatalog catalog, SpaceRepository spaces) {
        this.barcodes = barcodes;
        this.catalog = catalog;
        this.access = new SpaceAccess(spaces);
    }

    /** Primero, como lo llaman en casa; si es nuevo, como lo llama el catálogo. */
    public ScannedProduct identify(UUID spaceId, Barcode barcode, String userId) {
        access.requireMember(spaceId, userId);
        Optional<Item> known = barcodes.findItem(spaceId, barcode);
        if (known.isPresent()) {
            return new ScannedProduct(
                    known.get().details().name(), known.get().details().unit(), true);
        }
        String name = barcode.isInternal() ? null : catalog.findName(barcode).orElse(null);
        return new ScannedProduct(name, MeasureUnit.UNIT, false);
    }
}
