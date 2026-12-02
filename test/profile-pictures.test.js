const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const {
    ProfilePictureValidationError,
    storeProfilePicture,
    getProfilePicturePath,
    deleteProfilePicture
} = require("../src/services/profilePictures");

const originalDirectory = process.env.PROFILE_PICTURE_DIR;
const originalNodeEnv = process.env.NODE_ENV;
let temporaryDirectory;

afterEach(async () => {
    if (originalDirectory === undefined) {
        delete process.env.PROFILE_PICTURE_DIR;
    } else {
        process.env.PROFILE_PICTURE_DIR = originalDirectory;
    }
    if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
    } else {
        process.env.NODE_ENV = originalNodeEnv;
    }
    if (temporaryDirectory) {
        await fs.rm(temporaryDirectory, { recursive: true, force: true });
        temporaryDirectory = undefined;
    }
});

test("stores and deletes a validated profile picture", async () => {
    temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "eduvoice-profile-picture-"));
    process.env.PROFILE_PICTURE_DIR = temporaryDirectory;
    process.env.NODE_ENV = "test";

    const imageBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
    ]);
    const storageKey = await storeProfilePicture({
        mimetype: "image/png",
        originalname: "avatar.png",
        buffer: imageBuffer
    });

    const filePath = await getProfilePicturePath(storageKey);
    assert.ok(filePath);
    assert.deepEqual(await fs.readFile(filePath), imageBuffer);

    await deleteProfilePicture(storageKey);
    assert.equal(await getProfilePicturePath(storageKey), null);
});

test("rejects images with invalid signatures and unsafe storage keys", async () => {
    temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "eduvoice-profile-picture-"));
    process.env.PROFILE_PICTURE_DIR = temporaryDirectory;
    process.env.NODE_ENV = "test";

    await assert.rejects(
        storeProfilePicture({
            mimetype: "image/png",
            originalname: "avatar.png",
            buffer: Buffer.from("not a png")
        }),
        ProfilePictureValidationError
    );
    assert.equal(await getProfilePicturePath("../avatar.png"), null);
});
