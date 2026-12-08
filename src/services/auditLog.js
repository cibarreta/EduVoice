
async function recordAudit(executor, {
    actorUserId,
    action,
    entityType,
    entityId = null,
    details = null
}) {
    const [result] = await executor.execute(
        `INSERT INTO audit_logs
            (actor_user_id, action, entity_type, entity_id, details)
         VALUES (?, ?, ?, ?, ?)`,
        [
            actorUserId || null,
            action,
            entityType,
            entityId,
            details === null ? null : JSON.stringify(details)
        ]
    );

    const auditId = result.insertId;
    if (!auditId) {
        throw new Error("Failed to generate audit log ID.");
    }

    return auditId;
}

module.exports = { recordAudit };