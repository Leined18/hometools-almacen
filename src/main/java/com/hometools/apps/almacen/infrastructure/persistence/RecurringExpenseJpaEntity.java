package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import com.hometools.apps.almacen.domain.model.RecurringExpense;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "recurring_expense")
class RecurringExpenseJpaEntity {

    @Id
    UUID id;

    @Column(name = "space_id", nullable = false)
    UUID spaceId;

    @Column(nullable = false, length = Expense.CONCEPT_MAX)
    String concept;

    @Column(nullable = false, precision = 9, scale = 2)
    BigDecimal amount;

    @Column(length = ItemDetails.LOCATION_MAX)
    String location;

    @Column(name = "every_months", nullable = false)
    int everyMonths;

    @Column(name = "charge_day", nullable = false)
    int chargeDay;

    @Column(name = "next_on", nullable = false)
    LocalDate nextOn;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    protected RecurringExpenseJpaEntity() {}

    RecurringExpenseJpaEntity(RecurringExpense expense) {
        this.id = expense.id();
        this.spaceId = expense.spaceId();
        this.concept = expense.concept();
        this.amount = expense.amount();
        this.location = expense.location();
        this.everyMonths = expense.everyMonths();
        this.chargeDay = expense.chargeDay();
        this.nextOn = expense.nextOn();
        this.createdAt = expense.createdAt();
    }

    RecurringExpense toDomain() {
        return new RecurringExpense(id, spaceId, concept, amount, location, everyMonths, chargeDay, nextOn, createdAt);
    }
}
