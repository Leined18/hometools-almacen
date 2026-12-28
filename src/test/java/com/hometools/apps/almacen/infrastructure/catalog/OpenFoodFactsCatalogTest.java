package com.hometools.apps.almacen.infrastructure.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.CatalogProduct;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** El catálogo contra un servidor de mentira que responde como el de verdad. */
class OpenFoodFactsCatalogTest {

    private static final Barcode MILK = new Barcode("8480000109019");

    private HttpServer server;
    private OpenFoodFactsCatalog catalog;
    private String asked;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.start();
        catalog = new OpenFoodFactsCatalog(url());
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void prefersTheSpanishName() {
        answer(200, "{\"product\": {\"product_name\": \"Milk\", \"product_name_es\": \" Leche  entera \"}}");
        assertThat(catalog.find(MILK).name()).isEqualTo("Leche entera");
        assertThat(asked).startsWith("/api/v3/product/8480000109019?product_type=all&fields=");
    }

    @Test
    void usesTheGeneralNameAndCutsIt() {
        answer(200, "{\"product\": {\"product_name\": \"" + "x".repeat(200) + "\", \"product_name_es\": \"\"}}");
        assertThat(catalog.find(MILK).name()).hasSize(120);
    }

    @Test
    void followsTheRedirectToASisterCatalog() {
        server.createContext("/api", exchange -> {
            exchange.getResponseHeaders().add("Location", url() + "/otro");
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
        });
        answerAt("/otro", 200, "{\"product\": {\"product_name\": \"Champú\"}}");
        assertThat(catalog.find(MILK).name()).isEqualTo("Champú");
    }

    @Test
    void neverFails() {
        answer(404, "{\"status\": \"failure\"}");
        assertThat(catalog.find(MILK)).isEqualTo(CatalogProduct.UNKNOWN);
        server.removeContext("/api");
        answer(503, "ocupado");
        assertThat(catalog.find(MILK)).isEqualTo(CatalogProduct.UNAVAILABLE);
        server.removeContext("/api");
        answer(200, "esto no es JSON");
        assertThat(catalog.find(MILK)).isEqualTo(CatalogProduct.UNAVAILABLE);
        assertThat(new OpenFoodFactsCatalog("").find(MILK)).isEqualTo(CatalogProduct.UNAVAILABLE);
    }

    @Test
    void bringsThePhotoOnlyFromTheCatalog() {
        String jpeg = "\u00FF\u00D8\u00FF foto";
        answer(200, "{\"product\": {\"image_front_url\": \"" + url() + "/foto.jpg\"}}");
        answerAt("/foto.jpg", 200, jpeg, StandardCharsets.ISO_8859_1);
        assertThat(catalog.find(MILK).photo()).isEqualTo(jpeg.getBytes(StandardCharsets.ISO_8859_1));

        server.removeContext("/foto.jpg");
        answerAt("/foto.jpg", 200, "<html>");
        assertThat(catalog.find(MILK).photo()).isNull();

        server.removeContext("/foto.jpg");
        server.createContext("/foto.jpg", exchange -> {
            exchange.getResponseHeaders().add("Location", url() + "/otra.jpg");
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
        });
        answerAt("/otra.jpg", 200, jpeg, StandardCharsets.ISO_8859_1);
        assertThat(catalog.find(MILK).photo()).isNull();
        assertThat(catalog.find(MILK).complete()).isFalse();

        for (String other :
                new String[] {"http://10.0.0.1/a.jpg", "https://images.openfoodfacts.org.malo.es/a.jpg", "x"}) {
            server.removeContext("/api");
            answer(200, "{\"product\": {\"product_name\": \"Pan\", \"image_front_url\": \"" + other + "\"}}");
            assertThat(catalog.find(MILK)).isEqualTo(new CatalogProduct("Pan", null, true));
        }
    }

    private void answer(int status, String body) {
        answerAt("/api", status, body);
    }

    private void answerAt(String path, int status, String body) {
        answerAt(path, status, body, StandardCharsets.UTF_8);
    }

    private void answerAt(String path, int status, String body, Charset charset) {
        server.createContext(path, exchange -> {
            asked = exchange.getRequestURI().toString();
            byte[] bytes = body.getBytes(charset);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
    }

    private String url() {
        return "http://" + server.getAddress().getHostString() + ":"
                + server.getAddress().getPort();
    }
}
