package com.hometools.apps.almacen.application;

/** El estado actual no permite la acción. El mensaje es apto para mostrarse a la persona. */
public class ConflictException extends RuntimeException {

    private final String code;

    public ConflictException(String code, String message) {
        super(message);
        this.code = code;
    }

    /** Motivo estable para los clientes, p. ej. {@code last-owner}. */
    public String code() {
        return code;
    }
}
