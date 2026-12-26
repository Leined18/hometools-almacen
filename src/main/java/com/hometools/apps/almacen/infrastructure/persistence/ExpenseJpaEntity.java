package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "expense")
class ExpenseJpaEntity {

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

    @Column(name = "spent_on", nullable = false)
    LocalDate spentOn;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    protected ExpenseJpaEntity() {}

    ExpenseJpaEntity(Expense expense) {
        this.id = expense.id();
        this.spaceId = expense.spaceId();
        this.concept = expense.concept();
        this.amount = expense.amount();
        this.location = expense.location();
        this.spentOn = expense.spentOn();
        this.createdAt = expense.createdAt();
    }

    Expense toDomain() {
        return new Expense(id, spaceId, concept, amount, location, spentOn, createdAt);
    }
}
