export const BOWIZZY_MAIL_API_URL =
    "https://bowizzy-mail.vercel.app/api/sendmail";

export const getEmailSender = () => {
    const sender = process.env.EMAIL_FROM?.trim();
    if (!sender) {
        throw new Error(
            "EMAIL_FROM is not configured. Set it to the address authenticated by the mail service."
        );
    }

    return sender;
};

const getVercelHost = () => {
    const productionHost =
        process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    const deploymentHost = process.env.VERCEL_URL?.trim();

    return process.env.VERCEL_ENV === "production"
        ? productionHost || deploymentHost
        : deploymentHost || productionHost;
};

export const getApplicationUrl = (path) => {
    const vercelHost = getVercelHost();
    const baseUrlValue = vercelHost
        ? /^https?:\/\//i.test(vercelHost)
            ? vercelHost
            : `https://${vercelHost}`
        : process.env.NODE_ENV !== "production"
            ? `http://localhost:${process.env.PORT?.trim() || "3000"}`
            : "";

    if (!baseUrlValue) {
        throw new Error(
            "Unable to determine the application URL from the deployment environment"
        );
    }

    let baseUrl;
    try {
        baseUrl = new URL(baseUrlValue);
    } catch {
        throw new Error("The application deployment URL must be a valid absolute URL");
    }

    if (!["http:", "https:"].includes(baseUrl.protocol)) {
        throw new Error("The application URL must use HTTP or HTTPS");
    }

    return new URL(path, baseUrl.origin).toString();
};
