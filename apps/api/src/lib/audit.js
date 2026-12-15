// One row in the audit log, written with the transaction (tx) of the change it describes: both are saved, or neither
export function audit(tx, userId, action, entity, entityId, before, after) {
    return tx.auditLog.create({ data: { userId, action, entity, entityId, before, after } });
}
