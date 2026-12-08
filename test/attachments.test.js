const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

const uploadDirectory = path.join(
    os.tmpdir(),
    `eduvoice-attachments-${process.pid}-${Date.now()}`
);
process.env.UPLOAD_DIR = uploadDirectory;

const { storeAttachments, deleteStoredFiles } = require("../src/services/attachments");

test("stores uploaded files with IDs from the attachment sequence", async (t) => {
    const calls = [];
    const executor = {
        async execute(query, values) {
            calls.push({ query, values });
            return [{ insertId: calls.length === 1 ? 14 : 0 }];
        }
    };

    t.after(async () => {
        await fs.rm(uploadDirectory, { recursive: true, force: true });
    });

    const result = await storeAttachments(executor, [{
        originalname: "photo.jpg",
        mimetype: "image/jpeg",
        buffer: Buffer.from([0xff, 0xd8, 0xff]),
        size: 3
    }], 42, 7);

    assert.equal(result.attachments.length, 1);
    assert.match(calls[0].query, /INSERT INTO feedback_attachment_id_sequence/);
    assert.match(calls[1].query, /INSERT INTO feedback_attachments\s*\(id, feedback_id/);
    assert.equal(calls[1].values[0], 14);
    assert.equal(calls[1].values[1], 42);
    assert.equal(calls[1].values[2], 7);
    assert.equal(calls[1].values[4], "photo.jpg");
    await deleteStoredFiles(result.storedPaths);
});
