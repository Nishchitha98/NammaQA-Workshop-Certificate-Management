
import path from "node:path";
import { Readable } from "node:stream";
import { google } from "googleapis";

const keyFile = path.resolve(
    process.cwd(),
    process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE
);

const auth = new google.auth.GoogleAuth({
    keyFile,
    scopes: [
        "https://www.googleapis.com/auth/drive",
    ],
});

const drive = google.drive({
    version: "v3",
    auth,
});

export const uploadCertificateToDrive = async (
    pdfBuffer,
    fileName
) => {
    const response = await drive.files.create({
        requestBody: {
            name: fileName,
            mimeType: "application/pdf",
            parents: [
                process.env.GOOGLE_DRIVE_FOLDER_ID,
            ],
        },
        media: {
            mimeType: "application/pdf",
            body: Readable.from(pdfBuffer),
        },
        fields: "id,name,webViewLink",
    });

    return {
        fileId: response.data.id,
        fileName: response.data.name,
        webViewLink: response.data.webViewLink,
    };
};

export const downloadCertificateFromDrive = async (
    fileId
) => {
    const response = await drive.files.get(
        {
            fileId,
            alt: "media",
        },
        {
            responseType: "arraybuffer",
        }
    );

    return Buffer.from(response.data);
};

export const deleteCertificateFromDrive = async (
    fileId
) => {
    await drive.files.delete({ fileId });
};
