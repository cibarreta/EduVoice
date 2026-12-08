const db = require("../config/database");

const CREATE_SEQUENCE_TABLE = `CREATE TABLE IF NOT EXISTS feedback_attachment_id_sequence (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    PRIMARY KEY (id)
) ENGINE=InnoDB`;

async function ensureAttachmentSequence(connection) {
    await connection.query(CREATE_SEQUENCE_TABLE);

    const [attachmentRows] = await connection.query(
        "SELECT COALESCE(MAX(id), 0) AS max_id FROM feedback_attachments"
    );
    const [sequenceRows] = await connection.query(
        "SELECT COALESCE(MAX(id), 0) AS max_id FROM feedback_attachment_id_sequence"
    );
    const attachmentMaxId = Number(attachmentRows[0].max_id);
    const sequenceMaxId = Number(sequenceRows[0].max_id);
    if (
        !Number.isSafeInteger(attachmentMaxId) ||
        attachmentMaxId < 0 ||
        !Number.isSafeInteger(sequenceMaxId) ||
        sequenceMaxId < 0
    ) {
        throw new Error("Unable to determine the current attachment ID sequence.");
    }

    if (attachmentMaxId > sequenceMaxId) {
        await connection.query(
            "INSERT IGNORE INTO feedback_attachment_id_sequence (id) VALUES (?)",
            [attachmentMaxId]
        );
        return true;
    }
    return false;
}

async function runMigration() {
    try {
        const seeded = await ensureAttachmentSequence(db);
        console.log(seeded
            ? "Created and synchronized feedback_attachment_id_sequence."
            : "feedback_attachment_id_sequence is ready.");
    } finally {
        await db.end();
    }
}

if (require.main === module) {
    runMigration().catch((error) => {
        console.error(`Attachment ID sequence migration failed: ${error.message}`);
        process.exitCode = 1;
    });
}

module.exports = { ensureAttachmentSequence };
