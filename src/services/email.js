const RESEND_API_URL = "https://api.resend.com/emails";

function createEmailClient() {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) {
        throw new Error("RESEND_API_KEY and EMAIL_FROM must be configured to send emails.");
    }

    if (process.env.NODE_ENV === "production" && !process.env.APP_BASE_URL) {
        throw new Error("APP_BASE_URL must be configured in production.");
    }
    getResetUrl("configuration-check");

    return { apiKey, from };
}

function getResetUrl(token) {
    const baseUrl = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    let resetUrl;
    try {
        resetUrl = new URL("/reset-password", baseUrl);
    } catch {
        throw new Error("APP_BASE_URL must be a valid absolute URL.");
    }
    if (!["http:", "https:"].includes(resetUrl.protocol) || resetUrl.username || resetUrl.password) {
        throw new Error("APP_BASE_URL must use HTTP or HTTPS and must not contain credentials.");
    }
    resetUrl.searchParams.set("token", token);
    return resetUrl;
}

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    })[character]);
}

async function sendResendEmail(emailClient, message) {
    const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${emailClient.apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        const details = await response.text();
        throw new Error(`Resend API request failed with status ${response.status}${details ? `: ${details}` : ""}.`);
    }
}

async function sendPasswordResetEmail(user, token, emailClient) {
    const resetUrl = getResetUrl(token);
    const safeName = escapeHtml(user.name || "EduVoice user");

    await sendResendEmail(emailClient, {
        from: emailClient.from,
        to: [user.email],
        subject: "Reset your EduVoice password",
        text: `Hello ${user.name || "EduVoice user"},\n\nUse this link to reset your EduVoice password. It expires in 30 minutes:\n${resetUrl.href}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Hello ${safeName},</p><p>Use the link below to reset your EduVoice password. It expires in 30 minutes.</p><p><a href="${resetUrl.href}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`
    });
}

async function sendSubmissionConfirmationEmail(user, { type, ticketNumber }, emailClient) {
    const submissionType = type === "suggestion" ? "suggestion" : "feedback";
    const safeName = escapeHtml(user.name || "EduVoice user");
    const subject = `Confirmation: EduVoice ${submissionType} submitted`;

    await sendResendEmail(emailClient, {
        from: emailClient.from,
        to: [user.email],
        subject,
        text: `Hello ${user.name || "EduVoice user"},\n\nWe received your ${submissionType}. Your ticket number is ${ticketNumber}. You can track its status in your EduVoice account under My Submissions.\n\nIf you did not submit this, you can ignore this email.`,
        html: `<p>Hello ${safeName},</p><p>We received your ${submissionType}. Your ticket number is <strong>${ticketNumber}</strong>.</p><p>You can track its status in your EduVoice account under My Submissions.</p><p>If you did not submit this, you can ignore this email.</p>`
    });
}

module.exports = {
    createEmailClient,
    sendPasswordResetEmail,
    sendSubmissionConfirmationEmail
};
