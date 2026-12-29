package com.hometools.apps.almacen.infrastructure.config;

import com.hometools.apps.almacen.application.BarcodeService;
import com.hometools.apps.almacen.application.BudgetService;
import com.hometools.apps.almacen.application.CatalogPhotos;
import com.hometools.apps.almacen.application.CustomFieldService;
import com.hometools.apps.almacen.application.ItemService;
import com.hometools.apps.almacen.application.PersonInvitationService;
import com.hometools.apps.almacen.application.PhotoService;
import com.hometools.apps.almacen.application.PlaceService;
import com.hometools.apps.almacen.application.ReceiptService;
import com.hometools.apps.almacen.application.RecurringExpenseService;
import com.hometools.apps.almacen.application.ShoppingListService;
import com.hometools.apps.almacen.application.ShoppingService;
import com.hometools.apps.almacen.application.SpaceService;
import com.hometools.apps.almacen.application.WeeklyCheckService;
import com.hometools.apps.almacen.domain.port.BarcodeRepository;
import com.hometools.apps.almacen.domain.port.BudgetRepository;
import com.hometools.apps.almacen.domain.port.CustomFieldRepository;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.ItemRepository;
import com.hometools.apps.almacen.domain.port.PersonInvitationRepository;
import com.hometools.apps.almacen.domain.port.PhotoRepository;
import com.hometools.apps.almacen.domain.port.PlaceRepository;
import com.hometools.apps.almacen.domain.port.ProductCatalog;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ReceiptRepository;
import com.hometools.apps.almacen.domain.port.RecurringExpenseRepository;
import com.hometools.apps.almacen.domain.port.ShoppingListRepository;
import com.hometools.apps.almacen.domain.port.ShoppingRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Cablea los casos de uso (que no dependen de Spring para instanciarse) y la descripción OpenAPI. */
@Configuration
class ApplicationConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    SpaceService spaceService(SpaceRepository spaces, ShoppingListRepository lists, Clock clock) {
        return new SpaceService(spaces, lists, clock);
    }

    @Bean
    PersonInvitationService personInvitationService(
            PersonInvitationRepository invitations, SpaceRepository spaces, Clock clock) {
        return new PersonInvitationService(invitations, spaces, clock);
    }

    @Bean
    CustomFieldService customFieldService(
            CustomFieldRepository fields, ItemRepository items, SpaceRepository spaces, Clock clock) {
        return new CustomFieldService(fields, items, spaces, clock);
    }

    @Bean
    ItemService itemService(
            ItemRepository items,
            CustomFieldRepository fields,
            SpaceRepository spaces,
            PlaceRepository places,
            ShoppingRepository shopping,
            ShoppingListRepository lists,
            PurchaseRepository purchases,
            Clock clock,
            @Value("${hometools.time-zone}") ZoneId zone) {
        return new ItemService(items, fields, spaces, places, shopping, lists, purchases, clock, zone);
    }

    @Bean
    WeeklyCheckService weeklyCheckService(
            ItemRepository items,
            SpaceRepository spaces,
            ItemService inventory,
            Clock clock,
            @Value("${hometools.time-zone}") ZoneId zone) {
        return new WeeklyCheckService(items, spaces, inventory, clock, zone);
    }

    @Bean
    PlaceService placeService(
            PlaceRepository places,
            ItemRepository items,
            ShoppingRepository shopping,
            PurchaseRepository purchases,
            ExpenseRepository expenses,
            RecurringExpenseRepository recurring,
            SpaceRepository spaces) {
        return new PlaceService(places, items, shopping, purchases, expenses, recurring, spaces);
    }

    @Bean
    ShoppingService shoppingService(
            ShoppingRepository shopping,
            ShoppingListRepository lists,
            PurchaseRepository purchases,
            ItemRepository items,
            BarcodeRepository barcodes,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            @Value("${hometools.time-zone}") ZoneId zone) {
        return new ShoppingService(shopping, lists, purchases, items, barcodes, places, spaces, clock, zone);
    }

    @Bean
    ShoppingListService shoppingListService(ShoppingListRepository lists, SpaceRepository spaces) {
        return new ShoppingListService(lists, spaces);
    }

    @Bean
    BarcodeService barcodeService(BarcodeRepository barcodes, ProductCatalog catalog, SpaceRepository spaces) {
        return new BarcodeService(barcodes, catalog, spaces);
    }

    @Bean
    BudgetService budgetService(
            BudgetRepository budgets,
            ItemRepository items,
            ExpenseRepository expenses,
            RecurringExpenseRepository recurring,
            PurchaseRepository purchases,
            ReceiptRepository receipts,
            ShoppingRepository shopping,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            @Value("${hometools.time-zone}") ZoneId zone) {
        return new BudgetService(
                budgets, items, expenses, recurring, purchases, receipts, shopping, places, spaces, clock, zone);
    }

    @Bean
    RecurringExpenseService recurringExpenseService(
            RecurringExpenseRepository recurring,
            ExpenseRepository expenses,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock,
            @Value("${hometools.time-zone}") ZoneId zone) {
        return new RecurringExpenseService(recurring, expenses, places, spaces, clock, zone);
    }

    @Bean
    ReceiptService receiptService(
            ReceiptRepository receipts,
            PurchaseRepository purchases,
            ExpenseRepository expenses,
            SpaceRepository spaces,
            Clock clock) {
        return new ReceiptService(receipts, purchases, expenses, spaces, clock);
    }

    @Bean
    PhotoService photoService(
            PhotoRepository photos,
            ItemRepository items,
            BarcodeRepository barcodes,
            PlaceRepository places,
            SpaceRepository spaces,
            Clock clock) {
        return new PhotoService(photos, items, barcodes, places, spaces, clock);
    }

    @Bean
    CatalogPhotos catalogPhotos(BarcodeRepository barcodes, ProductCatalog catalog, PhotoService photos) {
        return new CatalogPhotos(barcodes, catalog, photos);
    }

    @Bean
    OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("HomeTools Almacén API")
                        .version("v1")
                        .description("Inventario compartido por una casa o una empresa. Exige el rol HOGAR; cada"
                                + " persona solo ve los espacios de los que es miembro."))
                .components(new Components()
                        .addSecuritySchemes(
                                "bearer",
                                new SecurityScheme()
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")));
    }
}
