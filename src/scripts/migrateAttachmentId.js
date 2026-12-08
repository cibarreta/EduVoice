const db = require("../config/database");

const NUMERIC_ID_TYPE = /^(tinyint|smallint|mediumint|int|bigint)(\(\d+\))?( unsigned)?$/i;

async function ensureAttachmentIdAutoIncrement(connection) {
    const [columns] = await connection.query("SHOW COLUMNS FROM `feedback_attachments`");
    const idColumn = columns.find((column) => column.Field === "id");
    if (!idColumn) {
        throw new Error("Cannot migrate feedback_attachments: the id column does not exist.");
    }

    if (/\bauto_increment\b/i.test(idColumn.Extra)) {
        return false;
    }
    if (idColumn.Null !== "NO" || !NUMERIC_ID_TYPE.test(idColumn.Type)) {
        throw new Error(
            "Cannot migrate feedback_attachments: id must be a non-null numeric column."
        );
    }

    const [indexes] = await connection.query("SHOW INDEX FROM `feedback_attachments`");
    if (!indexes.some((index) =>
        index.Column_name === "id" && Number(index.Non_unique) === 0
    )) {
        throw new Error("Cannot migrate feedback_attachments: id must have a unique index.");
    }

    await connection.query(
        `ALTER TABLE \`feedback_attachments\`
         MODIFY COLUMN \`id\` ${idColumn.Type} NOT NULL AUTO_INCREMENT`
    );
    return true;
}

async function runMigration() {
    try {
        const migrated = await ensureAttachmentIdAutoIncrement(db);
        console.log(migrated
            ? "Enabled AUTO_INCREMENT for feedback_attachments.id."
            : "feedback_attachments.id already uses AUTO_INCREMENT.");
    } finally {
        await db.end();
    }
}

if (require.main === module) {
    runMigration().catch((error) => {
        console.error(`Attachment ID migration failed: ${error.message}`);
        process.exitCode = 1;
    });
}

module.exports = { ensureAttachmentIdAutoIncrement };
