
import fs from "node:fs";
import path from "node:path";
import { drive } from "../config/googleDrive.js";

/**
 * Uploads a generated certificate PDF to the private
 * Workshop Certificates folder in Google Drive.
 */
export const uploadCertificatePdf = async ({
    filePath,
    fileName,
}) => {
    if (!filePath || !fileName) {
        throw new Error("filePath and fileName are required.");
    }

    const absolutePath = path.resolve(filePath);

    await fs.promises.access(absolutePath);

    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

    if (!folderId) {
        throw new Error("GOOGLE_DRIVE_FOLDER_ID is missing.");
    }

    const response = await drive.files.create({
        requestBody: {
            name: fileName,
            mimeType: "application/pdf",
            parents: [folderId],
        },
        media: {
            mimeType: "application/pdf",
            body: fs.createReadStream(absolutePath),
        },
        fields: "id,name,mimeType,webViewLink",
    });

    if (!response.data.id) {
        throw new Error("Google Drive did not return a file ID.");
    }

    return {
        driveFileId: response.data.id,
        fileName: response.data.name,
        mimeType: response.data.mimeType,
        webViewLink: response.data.webViewLink || null,
    };
};

/**
 * Returns a readable stream for a private Drive PDF.
 * The backend will use this for authenticated downloads.
 */
export const getCertificatePdfStream = async (driveFileId) => {
    if (!driveFileId) {
        throw new Error("Drive file ID is required.");
    }

    const response = await drive.files.get(
        {
            fileId: driveFileId,
            alt: "media",
        },
        {
            responseType: "stream",
        }
    );

    return response.data;
};

export const getCertificatePdfBuffer = async (driveFileId) => {
    const stream = await getCertificatePdfStream(driveFileId);
    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
};

/**
 * Checks whether a Drive file exists and is not trashed.
 */
export const verifyDriveFile = async (driveFileId) => {
    const response = await drive.files.get({
        fileId: driveFileId,
        fields: "id,name,mimeType,trashed",
    });

    return {
        exists: Boolean(response.data.id) && !response.data.trashed,
        file: response.data,
    };
};
