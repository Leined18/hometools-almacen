package com.hometools.apps.almacen.infrastructure.catalog;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Adaptador de salida: Open Food Facts, catálogo público y gratuito (licencia ODbL) de comida, higiene y otros productos.
 * Solo se le envía el código de barras, nunca quién pregunta. Se apaga dejando vacía {@code hometools.products.url}.
 */
@Component
class OpenFoodFactsCatalog implements ProductCatalog {

    private static final Logger LOG = LoggerFactory.getLogger(OpenFoodFactsCatalog.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(3);
    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};

    private final RestClient client;

    OpenFoodFactsCatalog(@Value("${hometools.products.url}") String url) {
        // Los productos que no son comida están en catálogos hermanos: llega una redirección.
        HttpClient http = HttpClient.newBuilder()
                .connectTimeout(TIMEOUT)
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(TIMEOUT);
        this.client = url.isBlank()
                ? null
                : RestClient.builder()
                        .baseUrl(url.strip())
                        .requestFactory(requests)
                        .defaultHeader(HttpHeaders.USER_AGENT, "Almacen/1.0")
                        .build();
    }

    @Override
    public Optional<String> findName(Barcode barcode) {
        if (client == null) {
            return Optional.empty();
        }
        try {
            Map<String, Object> found = client.get()
                    .uri("/api/v3/product/{code}?product_type=all&fields=product_name_es,product_name", barcode.value())
                    .retrieve()
                    .body(JSON);
            return found != null && found.get("product") instanceof Map<?, ?> product
                    ? nameOf(product)
                    : Optional.empty();
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            LOG.warn("El catálogo de productos no responde: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    private static Optional<String> nameOf(Map<?, ?> product) {
        return Stream.of("product_name_es", "product_name")
                .map(product::get)
                .filter(String.class::isInstance)
                .map(name -> ((String) name).strip().replaceAll("\\s+", " "))
                .filter(name -> !name.isEmpty())
                .map(name -> name.length() > ItemDetails.NAME_MAX ? name.substring(0, ItemDetails.NAME_MAX) : name)
                .findFirst();
    }
}
