package com.hometools.apps.almacen.infrastructure.persistence;

import com.hometools.apps.almacen.domain.model.Budget;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "budget")
class BudgetJpaEntity {

    @Id
    @Column(name = "space_id")
    UUID spaceId;

    @Column(nullable = false, precision = 9, scale = 2)
    BigDecimal amount;

    @ElementCollection
    @CollectionTable(name = "budget_share", joinColumns = @JoinColumn(name = "space_id"))
    @MapKeyColumn(name = "place_id")
    @Column(name = "percentage", nullable = false)
    Map<UUID, Integer> shares = new HashMap<>();

    protected BudgetJpaEntity() {}

    BudgetJpaEntity(Budget budget) {
        this.spaceId = budget.spaceId();
        this.amount = budget.amount();
        this.shares = new HashMap<>(budget.shares());
    }

    Budget toDomain() {
        return new Budget(spaceId, amount, shares);
    }
}
