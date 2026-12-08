const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createFeedback } = require("../src/models/Feedback");
const { createNotification } = require("../src/services/notifications");
const { recordAudit } = require("../src/services/auditLog");

test("creates feedback using the feedback table auto-increment ID", async () => {
    const calls = [];
    const executor = {
        async execute(query, values) {
            calls.push({ query, values });
            return [{ insertId: 123 }];
        }
    };

    const feedbackId = await createFeedback({
        user_id: 8,
        category_id: 3,
        title: "Test submission",
        description: "Test description",
        type: "feedback",
        student_department_id: 2
    }, executor);

    assert.equal(feedbackId, 123);
    assert.equal(calls.length, 1);
    assert.match(calls[0].query, /INSERT INTO feedback\s*\(user_id/);
    assert.deepEqual(calls[0].values, [
        8, 3, "Test submission", "Test description", "feedback",
        0, "Normal", 2, null, null
    ]);
});

test("creates notifications using the notifications table auto-increment ID", async () => {
    let query;
    let values;
    const executor = {
        async execute(statement, params) {
            query = statement;
            values = params;
            return [{ insertId: 456 }];
        }
    };

    const notificationId = await createNotification(executor, {
        userId: 4,
        feedbackId: 123,
        eventType: "submission_created",
        title: "New submission",
        message: "A new submission is ready."
    });

    assert.equal(notificationId, 456);
    assert.match(query, /INSERT INTO notifications\s*\(user_id/);
    assert.deepEqual(values, [
        4, 123, "submission_created", "New submission", "A new submission is ready."
    ]);
});

test("records audit logs using the audit_logs table auto-increment ID", async () => {
    let query;
    let values;
    const executor = {
        async execute(statement, params) {
            query = statement;
            values = params;
            return [{ insertId: 789 }];
        }
    };

    const auditId = await recordAudit(executor, {
        actorUserId: 8,
        action: "submission.created",
        entityType: "feedback",
        entityId: 123,
        details: { attachmentCount: 1 }
    });

    assert.equal(auditId, 789);
    assert.match(query, /INSERT INTO audit_logs\s*\(actor_user_id/);
    assert.deepEqual(values, [
        8, "submission.created", "feedback", 123, '{"attachmentCount":1}'
    ]);
});
