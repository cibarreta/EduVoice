const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const {
    createEmailClient,
    sendPasswordResetEmail,
    sendSubmissionConfirmationEmail
} = require("../src/services/email");

const envKeys = ["RESEND_API_KEY", "EMAIL_FROM", "APP_BASE_URL", "NODE_ENV"];
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
const originalFetch = global.fetch;

afterEach(() => {
    for (const key of envKeys) {
        if (originalEnv[key] === undefined) {
            delete process.env[key];
        } else {
            process.env[key] = originalEnv[key];
        }
    }
    global.fetch = originalFetch;
});

test("requires Resend credentials and a production reset URL", () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    process.env.NODE_ENV = "production";

    assert.throws(() => createEmailClient(), /RESEND_API_KEY and EMAIL_FROM/);

    process.env.RESEND_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "EduVoice <no-reply@example.com>";
    assert.throws(() => createEmailClient(), /APP_BASE_URL/);
});

test("sends a reset email through the Resend API", async () => {
    process.env.RESEND_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "EduVoice <no-reply@example.com>";
    process.env.APP_BASE_URL = "https://eduvoice.site";
    process.env.NODE_ENV = "production";

    let request;
    global.fetch = async (url, options) => {
        request = { url, options };
        return { ok: true, status: 200 };
    };

    await sendPasswordResetEmail(
        { name: "<Student>", email: "student@example.com" },
        "reset-token",
        createEmailClient()
    );

    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal(request.options.headers.Authorization, "Bearer test-api-key");
    const body = JSON.parse(request.options.body);
    assert.deepEqual(body.to, ["student@example.com"]);
    assert.match(body.text, /https:\/\/eduvoice\.site\/reset-password\?token=reset-token/);
    assert.match(body.html, /&lt;Student&gt;/);
});

test("reports Resend API errors", async () => {
    process.env.RESEND_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "EduVoice <no-reply@example.com>";
    process.env.APP_BASE_URL = "https://eduvoice.site";
    global.fetch = async () => ({
        ok: false,
        status: 401,
        text: async () => "Invalid API key"
    });

    await assert.rejects(
        sendPasswordResetEmail({ name: "Student", email: "student@example.com" }, "token", createEmailClient()),
        /Resend API request failed with status 401: Invalid API key/
    );
});

test("sends a ticketed confirmation for a feedback or suggestion submission", async () => {
    process.env.RESEND_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "EduVoice <no-reply@example.com>";
    process.env.APP_BASE_URL = "https://eduvoice.site";

    let request;
    global.fetch = async (url, options) => {
        request = { url, options };
        return { ok: true, status: 200 };
    };

    await sendSubmissionConfirmationEmail(
        { name: "<Student>", email: "student@example.com" },
        { type: "suggestion", ticketNumber: "EV-000123" },
        createEmailClient()
    );

    const body = JSON.parse(request.options.body);
    assert.deepEqual(body.to, ["student@example.com"]);
    assert.equal(body.subject, "Confirmation: EduVoice suggestion submitted");
    assert.match(body.text, /EV-000123/);
    assert.match(body.html, /&lt;Student&gt;/);
});
