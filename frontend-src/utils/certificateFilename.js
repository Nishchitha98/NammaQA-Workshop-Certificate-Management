export function getCertificateFilename(headers) {
    const disposition = headers?.["content-disposition"] || "";
    const encodedFilename = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];

    if (encodedFilename) {
        try {
            return decodeURIComponent(encodedFilename);
        } catch {
            return "certificate.pdf";
        }
    }

    const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1];
    return filename || "certificate.pdf";
}
