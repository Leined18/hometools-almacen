package com.hometools.apps.almacen.application;

/** Otra persona (u otra pestaña) modificó el objeto desde que se leyó. */
public class StaleVersionException extends RuntimeException {

    public StaleVersionException() {
        super("El objeto ha cambiado desde que lo abriste. Vuelve a abrirlo e inténtalo de nuevo");
    }
}
