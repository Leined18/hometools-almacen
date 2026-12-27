package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.CatalogProduct;

/** Puerto de salida: catálogo público de productos. */
public interface ProductCatalog {

    /** Lo que sabe de ese producto, que puede ser nada. Nunca falla: es solo una ayuda. */
    CatalogProduct find(Barcode barcode);
}
