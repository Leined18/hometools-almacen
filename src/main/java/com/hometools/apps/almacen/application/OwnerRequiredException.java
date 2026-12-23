package com.hometools.apps.almacen.application;

/** La acción es solo para propietarios del espacio. */
public class OwnerRequiredException extends RuntimeException {

    public OwnerRequiredException() {
        super("Solo un propietario del espacio puede hacer esto");
    }
}
