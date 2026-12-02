const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");
const { hasValidSignature } = require("./attachments");

const PROFILE_PICTURE_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
};
const MAX_PROFILE_PICTURE_SIZE = 2 * 1024 * 1024;
const PROFILE_PICTURE_KEY_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

class ProfilePictureValidationError extends Error {}

function getProfilePictureDirectory() {
    if (process.env.NODE_ENV === "production" && !process.env.PROFILE_PICTURE_DIR) {
        throw new Error("PROFILE_PICTURE_DIR must point to persistent storage in production.");
    }

    return path.resolve(
        process.env.PROFILE_PICTURE_DIR ||
        path.join(__dirname, "../../storage/profile-pictures")
    );
}

async function storeProfilePicture(file) {
    const extension = PROFILE_PICTURE_EXTENSIONS[file.mimetype];
    const originalExtension = path.extname(file.originalname).toLowerCase();
    if (
        !extension ||
        originalExtension !== extension &&
            !(extension === ".jpg" && originalExtension === ".jpeg") ||
        file.buffer.length > MAX_PROFILE_PICTURE_SIZE ||
        !hasValidSignature(file)
    ) {
        throw new ProfilePictureValidationError(
            "Choose a valid JPEG, PNG, or WebP profile picture no larger than 2 MB."
        );
    }

    const storageKey = `${randomUUID()}${extension}`;
    const directory = getProfilePictureDirectory();
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, storageKey), file.buffer, {
        flag: "wx",
        mode: 0o600
    });
    return storageKey;
}

async function getProfilePicturePath(storageKey) {
    if (typeof storageKey !== "string" || !PROFILE_PICTURE_KEY_PATTERN.test(storageKey)) {
        return null;
    }

    const directory = getProfilePictureDirectory();
    const filePath = path.resolve(directory, storageKey);
    if (!filePath.startsWith(`${directory}${path.sep}`)) {
        return null;
    }

    try {
        await fs.access(filePath);
        return filePath;
    } catch (error) {
        if (error.code === "ENOENT") {
            return null;
        }
        throw error;
    }
}

async function deleteProfilePicture(storageKey) {
    const filePath = await getProfilePicturePath(storageKey);
    if (filePath) {
        await fs.rm(filePath, { force: true });
    }
}

module.exports = {
    MAX_PROFILE_PICTURE_SIZE,
    PROFILE_PICTURE_EXTENSIONS,
    ProfilePictureValidationError,
    storeProfilePicture,
    getProfilePicturePath,
    deleteProfilePicture
};
