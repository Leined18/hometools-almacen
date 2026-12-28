package com.hometools.apps.almacen.infrastructure.catalog;

import com.hometools.apps.almacen.domain.model.Barcode;
import com.hometools.apps.almacen.domain.model.CatalogProduct;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.ItemPhoto;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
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
 * Adaptador de salida: Open Food Facts, catálogo público y gratuito (datos ODbL, fotos CC BY-SA) de comida, higiene y otros productos.
 * Solo se le envía el código de barras, nunca quién pregunta. Se apaga dejando vacía {@code hometools.products.url}.
 */
@Component
class OpenFoodFactsCatalog implements ProductCatalog {

    private static final Logger LOG = LoggerFactory.getLogger(OpenFoodFactsCatalog.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(3);
    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};

    /** El catálogo y sus hermanos de higiene, mascotas y otros productos. */
    private static final Pattern IMAGE_URL = Pattern.compile(
            "https://(?:images|static|world)\\.open(?:food|beauty|petfood|products)facts\\.org/[\\w./-]+");

    private final RestClient client;
    /** Sin redirecciones: solo se descarga de la dirección comprobada. */
    private final RestClient photos;

    private final String baseUrl;

    OpenFoodFactsCatalog(@Value("${hometools.products.url}") String url) {
        this.baseUrl = url.strip();
        // Los productos que no son comida están en catálogos hermanos: llega una redirección.
        this.client = url.isBlank() ? null : client(HttpClient.Redirect.NORMAL);
        this.photos = client(HttpClient.Redirect.NEVER);
    }

    private RestClient client(HttpClient.Redirect redirect) {
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(TIMEOUT)
                .followRedirects(redirect)
                .build());
        requests.setReadTimeout(TIMEOUT);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requests)
                .defaultHeader(HttpHeaders.USER_AGENT, "Almacen/1.0")
                .build();
    }

    @Override
    public CatalogProduct find(Barcode barcode) {
        if (client == null) {
            return CatalogProduct.UNAVAILABLE;
        }
        try {
            Map<String, Object> found = client.get()
                    .uri(
                            "/api/v3/product/{code}?product_type=all&fields=product_name_es,product_name,image_front_url",
                            barcode.value())
                    .retrieve()
                    .body(JSON);
            return found != null && found.get("product") instanceof Map<?, ?> product
                    ? describe(product)
                    : CatalogProduct.UNKNOWN;
        } catch (HttpClientErrorException.NotFound e) {
            return CatalogProduct.UNKNOWN;
        } catch (RestClientException e) {
            LOG.warn("El catálogo de productos no responde: {}", e.getClass().getSimpleName());
            return CatalogProduct.UNAVAILABLE;
        }
    }

    /** La foto la descarga el servidor: así el navegador de la persona no se conecta con nadie más. */
    private CatalogProduct describe(Map<?, ?> product) {
        String name = nameOf(product).orElse(null);
        if (!(product.get("image_front_url") instanceof String url) || !isCatalogImage(url)) {
            return new CatalogProduct(name, null, true);
        }
        try {
            byte[] bytes = photos.get().uri(URI.create(url)).exchange((request, response) -> {
                if (!response.getStatusCode().is2xxSuccessful()) {
                    return null;
                }
                try (InputStream body = response.getBody()) {
                    return body.readNBytes(ItemPhoto.MAX_BYTES + 1);
                }
            });
            boolean usable = bytes != null && bytes.length <= ItemPhoto.MAX_BYTES && isJpeg(bytes);
            return new CatalogProduct(name, usable ? bytes : null, bytes != null);
        } catch (RestClientException | IllegalArgumentException e) {
            LOG.warn("No se pudo traer la foto del catálogo: {}", e.getClass().getSimpleName());
            return new CatalogProduct(name, null, false);
        }
    }

    /** Lo que diga el catálogo no puede llevar al servidor a otra parte. */
    private boolean isCatalogImage(String url) {
        return url.startsWith(baseUrl + "/") || IMAGE_URL.matcher(url).matches();
    }

    private static boolean isJpeg(byte[] bytes) {
        return bytes.length > 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8;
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
