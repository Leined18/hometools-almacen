package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.ExpenseKind;
import com.hometools.apps.almacen.domain.model.ItemDetails;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;

/** Al guardar solo se escribe lo que cambia: poner un tique no pisa otro cambio hecho a la vez. */
@Entity
@DynamicUpdate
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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    ExpenseKind kind;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "receipt_id")
    UUID receiptId;

    protected ExpenseJpaEntity() {}

    ExpenseJpaEntity(Expense expense) {
        this.id = expense.id();
        this.spaceId = expense.spaceId();
        this.concept = expense.concept();
        this.amount = expense.amount();
        this.location = expense.location();
        this.spentOn = expense.spentOn();
        this.kind = expense.kind();
        this.createdAt = expense.createdAt();
        this.receiptId = expense.receiptId();
    }

    Expense toDomain() {
        return new Expense(id, spaceId, concept, amount, location, spentOn, kind, createdAt, receiptId);
    }
}
