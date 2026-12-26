package com.hometools.apps.almacen.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

class SecurityConfigTest {

    @Test
    void validatesTheAudience() {
        var validator = SecurityConfig.audienceValidator("https://health-tools-api");

        assertThat(validator
                        .validate(jwtWithAudience("https://health-tools-api"))
                        .hasErrors())
                .isFalse();
        assertThat(validator.validate(jwtWithAudience("https://otra-api")).hasErrors())
                .isTrue();
    }

    private static Jwt jwtWithAudience(String audience) {
        return Jwt.withTokenValue("t")
                .header("alg", "RS256")
                .subject("auth0|x")
                .audience(List.of(audience))
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
    }

    @Test
    void framesOnlyFromTheConfiguredAncestors() {
        assertThat(SecurityConfig.csp("'self' tauri://localhost"))
                .startsWith(SecurityConfig.CSP_BASE)
                .endsWith("; frame-ancestors 'self' tauri://localhost");
        assertThat(SecurityConfig.csp("  ")).endsWith("; frame-ancestors 'self'");
    }

    @Test
    void rejectsAncestorsThatWouldInjectDirectives() {
        assertThatThrownBy(() -> SecurityConfig.csp("'self'; script-src *")).isInstanceOf(IllegalStateException.class);
    }
}
