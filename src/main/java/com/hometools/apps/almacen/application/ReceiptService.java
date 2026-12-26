package com.hometools.apps.almacen.application;

import com.hometools.apps.almacen.domain.model.DomainValidationException;
import com.hometools.apps.almacen.domain.model.Expense;
import com.hometools.apps.almacen.domain.model.Purchase;
import com.hometools.apps.almacen.domain.model.Receipt;
import com.hometools.apps.almacen.domain.model.ReceiptFile;
import com.hometools.apps.almacen.domain.port.ExpenseRepository;
import com.hometools.apps.almacen.domain.port.PurchaseRepository;
import com.hometools.apps.almacen.domain.port.ReceiptRepository;
import com.hometools.apps.almacen.domain.port.SpaceRepository;
import java.time.Clock;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de los tiques. Solo los ven y los cambian los miembros del espacio. */
@Transactional(readOnly = true)
public class ReceiptService {

    /** Van en la copia de seguridad diaria: sin tope, las copias crecerían sin control. */
    public static final long MAX_SPACE_BYTES = 100L * 1024 * 1024;

    /** Compras y gastos que puede cubrir un tique. */
    public static final int MAX_LINKS = 100;

    private static final Logger AUDIT = LoggerFactory.getLogger("audit");

    private final ReceiptRepository receipts;
    private final PurchaseRepository purchases;
    private final ExpenseRepository expenses;
    private final SpaceRepository spaces;
    private final SpaceAccess access;
    private final Clock clock;

    public ReceiptService(
            ReceiptRepository receipts,
            PurchaseRepository purchases,
            ExpenseRepository expenses,
            SpaceRepository spaces,
            Clock clock) {
        this.receipts = receipts;
        this.purchases = purchases;
        this.expenses = expenses;
        this.spaces = spaces;
        this.access = new SpaceAccess(spaces);
        this.clock = clock;
    }

    /** Guarda el tique y lo une a esas compras y gastos, todo o nada. Al menos uno. */
    @Transactional
    public Receipt add(UUID spaceId, ReceiptFile file, Set<UUID> purchaseIds, Set<UUID> expenseIds, String userId) {
        access.requireMember(spaceId, userId);
        int links = purchaseIds.size() + expenseIds.size();
        if (links == 0 || links > MAX_LINKS) {
            throw new DomainValidationException("purchaseIds", "Elige entre 1 y " + MAX_LINKS + " compras o gastos");
        }
        spaces.lock(spaceId);
        List<Purchase> bought = purchaseIds.stream()
                .map(id -> purchaseWithoutReceipt(spaceId, id))
                .toList();
        List<Expense> spent = expenseIds.stream()
                .map(id -> expenseWithoutReceipt(spaceId, id))
                .toList();
        if (receipts.usedBytes(spaceId) + file.bytes().length > MAX_SPACE_BYTES) {
            throw new ConflictException(
                    "receipts-full", "No caben más tiques en este espacio. Quita alguno antiguo para guardar otro");
        }
        Receipt receipt = new Receipt(UUID.randomUUID(), spaceId, file, clock.instant());
        receipts.add(receipt);
        bought.forEach(purchase -> purchases.save(purchase.withReceipt(receipt.id())));
        spent.forEach(expense -> expenses.save(expense.withReceipt(receipt.id())));
        AUDIT.info("receipt.added id={} space={} by={}", receipt.id(), spaceId, userId);
        return receipt;
    }

    public Receipt get(UUID id, String userId) {
        return receipts.findById(id)
                .filter(receipt ->
                        spaces.findMembership(receipt.spaceId(), userId).isPresent())
                .orElseThrow(() -> new NotFoundException("Ese tique ya no existe"));
    }

    @Transactional
    public void delete(UUID id, String userId) {
        Receipt receipt = get(id, userId);
        receipts.delete(id);
        AUDIT.info("receipt.deleted id={} space={} by={}", id, receipt.spaceId(), userId);
    }

    private Purchase purchaseWithoutReceipt(UUID spaceId, UUID id) {
        Purchase purchase = purchases
                .findById(id)
                .filter(p -> p.spaceId().equals(spaceId))
                .orElseThrow(() -> new NotFoundException("Esa compra ya no existe"));
        ensureNoReceipt(purchase.receiptId());
        return purchase;
    }

    private Expense expenseWithoutReceipt(UUID spaceId, UUID id) {
        Expense expense = expenses.findById(id)
                .filter(e -> e.spaceId().equals(spaceId))
                .orElseThrow(() -> new NotFoundException("Ese gasto ya no existe"));
        ensureNoReceipt(expense.receiptId());
        return expense;
    }

    private static void ensureNoReceipt(UUID receiptId) {
        if (receiptId != null) {
            throw new ConflictException("has-receipt", "Ya tiene un tique. Quítalo antes de poner otro");
        }
    }
}
