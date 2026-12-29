package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.Item;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.MeasureUnit;
import com.hometools.apps.almacen.domain.model.Priority;
import com.hometools.apps.almacen.domain.model.ShoppingDetails;
import com.hometools.apps.almacen.domain.model.ShoppingList;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Algo que se añade a la lista. Basta el nombre: lo que falte se toma del objeto del almacén que se llame igual. */
public record NewShoppingEntry(
        String name,
        String category,
        String location,
        Integer quantity,
        MeasureUnit unit,
        BigDecimal price,
        Priority priority,
        LocalDate neededBy,
        boolean later,
        ShoppingList list,
        String detail,
        List<String> tags) {

    /** @param known objeto con el mismo nombre, o {@code null} */
    ShoppingDetails completedWith(Item known) {
        ItemDetails item = known == null ? null : known.details();
        MeasureUnit measured = unit != null ? unit : item != null ? item.unit() : MeasureUnit.UNIT;
        return new ShoppingDetails(
                item == null ? name : item.name(),
                category == null && item != null ? item.category() : category,
                location == null && item != null ? item.location() : location,
                quantity == null ? measured.priceQuantity() : quantity,
                measured,
                price == null && item != null ? item.price() : price,
                priority,
                neededBy,
                later,
                list,
                detail,
                category == null && item != null ? item.tags() : tags);
    }
}
