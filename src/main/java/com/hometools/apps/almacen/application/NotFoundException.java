package com.hometools.apps.almacen.application;

/** No existe, o la persona no tiene acceso: por fuera no se distingue. */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
