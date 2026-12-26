package com.hometools.apps.almacen.infrastructure.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface BudgetJpaRepository extends JpaRepository<BudgetJpaEntity, UUID> {}
