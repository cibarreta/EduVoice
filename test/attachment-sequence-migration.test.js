const assert = require("node:assert/strict");
const { test } = require("node:test");
const { ensureAttachmentSequence } = require("../src/scripts/migrateAttachmentSequence");

test("creates and seeds the attachment sequence above existing attachment IDs", async () => {
    const queries = [];
    const connection = {
        async query(sql, values) {
            queries.push({ sql, values });
            if (sql.includes("FROM feedback_attachments")) {
                return [[{ max_id: 17 }]];
            }
            if (sql.includes("FROM feedback_attachment_id_sequence")) {
                return [[{ max_id: 4 }]];
            }
            return [[]];
        }
    };

    const seeded = await ensureAttachmentSequence(connection);

    assert.equal(seeded, true);
    assert.match(queries[0].sql, /CREATE TABLE IF NOT EXISTS feedback_attachment_id_sequence/);
    assert.equal(
        queries[3].sql,
        "INSERT IGNORE INTO feedback_attachment_id_sequence (id) VALUES (?)"
    );
    assert.deepEqual(queries[3].values, [17]);
});

test("does not seed when the attachment sequence is already current", async () => {
    const queries = [];
    const connection = {
        async query(sql) {
            queries.push(sql);
            if (sql.includes("FROM feedback_attachments")) {
                return [[{ max_id: 17 }]];
            }
            if (sql.includes("FROM feedback_attachment_id_sequence")) {
                return [[{ max_id: 18 }]];
            }
            return [[]];
        }
    };

    const seeded = await ensureAttachmentSequence(connection);

    assert.equal(seeded, false);
    assert.equal(queries.length, 3);
});
