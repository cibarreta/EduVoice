const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
    ensureAttachmentIdAutoIncrement
} = require("../src/scripts/migrateAttachmentId");

test("enables AUTO_INCREMENT for an indexed attachment ID while preserving its type", async () => {
    const queries = [];
    const connection = {
        async query(sql) {
            queries.push(sql);
            if (sql.startsWith("SHOW COLUMNS")) {
                return [[{
                    Field: "id",
                    Type: "int(10) unsigned",
                    Null: "NO",
                    Extra: ""
                }]];
            }
            if (sql.startsWith("SHOW INDEX")) {
                return [[{ Column_name: "id", Non_unique: 0 }]];
            }
            return [[]];
        }
    };

    const migrated = await ensureAttachmentIdAutoIncrement(connection);

    assert.equal(migrated, true);
    assert.match(queries[2], /MODIFY COLUMN `id` int\(10\) unsigned NOT NULL AUTO_INCREMENT/);
});

test("skips an attachment ID that already uses AUTO_INCREMENT", async () => {
    const queries = [];
    const connection = {
        async query(sql) {
            queries.push(sql);
            return [[{
                Field: "id",
                Type: "int(10) unsigned",
                Null: "NO",
                Extra: "auto_increment"
            }]];
        }
    };

    const migrated = await ensureAttachmentIdAutoIncrement(connection);

    assert.equal(migrated, false);
    assert.equal(queries.length, 1);
});

test("refuses to modify an attachment ID without a unique index", async () => {
    const connection = {
        async query(sql) {
            if (sql.startsWith("SHOW COLUMNS")) {
                return [[{
                    Field: "id",
                    Type: "int(10) unsigned",
                    Null: "NO",
                    Extra: ""
                }]];
            }
            if (sql.startsWith("SHOW INDEX")) {
                return [[{ Column_name: "id", Non_unique: 1 }]];
            }
            throw new Error("Unexpected query.");
        }
    };

    await assert.rejects(
        ensureAttachmentIdAutoIncrement(connection),
        /id must have a unique index/
    );
});
