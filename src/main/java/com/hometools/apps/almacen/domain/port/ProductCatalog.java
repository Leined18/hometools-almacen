package com.hometools.apps.almacen.domain.port;

import com.hometools.apps.almacen.domain.model.Barcode;
import java.util.Optional;

/** Puerto de salida: catálogo público de productos. */
public interface ProductCatalog {

    /** El nombre del producto; vacío si no lo conoce o no responde. Nunca falla: es solo una ayuda. */
    Optional<String> findName(Barcode barcode);
}
