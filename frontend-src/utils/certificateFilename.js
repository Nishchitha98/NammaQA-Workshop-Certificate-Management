export const getCertificateFilename = (headers) => {
    const contentDisposition = headers?.["content-disposition"] || "";
    const encodedFilename = contentDisposition.match(
        /filename\*=UTF-8''([^;]+)/i
    )?.[1];

    if (encodedFilename) {
        try {
            return decodeURIComponent(encodedFilename);
        } catch {
            return "certificate.pdf";
        }
    }

    return (
        contentDisposition.match(/filename="([^"]+)"/i)?.[1] ||
        "certificate.pdf"
    );
};
