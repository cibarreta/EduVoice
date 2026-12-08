const mysql = require("mysql2/promise");
const db = require("../config/database");

const TABLES = ["feedback", "notifications", "audit_logs"];
const NUMERIC_ID_TYPE = /^(tinyint|smallint|mediumint|int|bigint)(\(\d+\))?( unsigned)?$/i;

async function ensureAutoIncrementId(connection, tableName) {
    const [columns] = await connection.query(`SHOW COLUMNS FROM \`${tableName}\``);
    const idColumn = columns.find((column) => column.Field === "id");
    if (!idColumn) {
        throw new Error(`Cannot migrate ${tableName}: the id column does not exist.`);
    }

    if (/\bauto_increment\b/i.test(idColumn.Extra)) {
        return false;
    }
    if (idColumn.Null !== "NO" || !NUMERIC_ID_TYPE.test(idColumn.Type)) {
        throw new Error(
            `Cannot migrate ${tableName}: id must be a non-null numeric column.`
        );
    }

    const [indexes] = await connection.query(`SHOW INDEX FROM \`${tableName}\``);
    if (!indexes.some((index) =>
        index.Column_name === "id" && Number(index.Non_unique) === 0
    )) {
        throw new Error(`Cannot migrate ${tableName}: id must have a unique index.`);
    }

    await connection.query(
        `ALTER TABLE \`${tableName}\`
         MODIFY COLUMN \`id\` ${idColumn.Type} NOT NULL AUTO_INCREMENT`
    );
    return true;
}

async function migrateAutoIncrementIds(connection) {
    const migratedTables = [];
    for (const tableName of TABLES) {
        if (await ensureAutoIncrementId(connection, tableName)) {
            migratedTables.push(tableName);
        }
    }
    return migratedTables;
}

async function runMigration() {
    try {
        const migratedTables = await migrateAutoIncrementIds(db);
        if (migratedTables.length === 0) {
            console.log("All submission-related IDs already use AUTO_INCREMENT.");
            return;
        }
        console.log(`Enabled AUTO_INCREMENT for: ${migratedTables.join(", ")}.`);
    } finally {
        await db.end();
    }
}

if (require.main === module) {
    runMigration().catch((error) => {
        console.error(`Database ID migration failed: ${error.message}`);
        process.exitCode = 1;
    });
}

module.exports = { ensureAutoIncrementId, migrateAutoIncrementIds };
