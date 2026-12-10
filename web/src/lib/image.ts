import { KnownFileType } from '@/core/file.ts';
import { ImageUploadQualityType } from '@/core/image.ts';

import { isNumber } from '@/lib/common.ts';

// Ported from the original Vue app (src/lib/ui/common.ts) so transaction
// pictures uploaded by the React frontend behave exactly like the ones
// uploaded by the Vue frontend: same long-side caps and same canvas
// re-encoding quality per user-selected upload quality.
export function compressJpgImageByQuality(blob: Blob, qualityType: ImageUploadQualityType): Promise<Blob> {
    if (!isNumber(qualityType.maxLongSidePixels) || qualityType.quality <= 0) {
        return Promise.resolve(blob);
    }

    return compressJpgImage(blob, qualityType.maxLongSidePixels, qualityType.maxLongSidePixels, qualityType.quality);
}

export function compressJpgImage(blob: Blob, maxWidth: number, maxHeight: number, quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => {
                let width = img.width;
                let height = img.height;

                if (width > maxWidth || height > maxHeight) {
                    const scale = Math.min(maxWidth / width, maxHeight / height);
                    width = Math.floor(width * scale);
                    height = Math.floor(height * scale);
                }

                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                if (!ctx) {
                    reject(new Error('failed to get canvas context'));
                    return;
                }

                canvas.width = width;
                canvas.height = height;

                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('failed to compress image'));
                    }
                }, KnownFileType.JPG.contentType, quality);
            };

            img.onerror = (error) => {
                reject(error);
            };

            if (event.target && event.target.result) {
                img.src = event.target.result as string;
            } else {
                reject(new Error('failed to read file'));
            }
        };

        reader.onerror = (error) => {
            reject(error);
        };

        reader.readAsDataURL(blob);
    });
}

// The React app keeps this preference as a string ('original' | 'high' |
// 'medium' | 'low'); map it onto the same upload-quality ladder the Vue app
// stores as a number, so a user switching frontends keeps the same behavior.
export function imageUploadQualityTypeFromPreference(pictureQuality: string): ImageUploadQualityType {
    switch (pictureQuality) {
        case 'high':
            return ImageUploadQualityType.QHD2K;
        case 'medium':
            return ImageUploadQualityType.FHD1080P;
        case 'low':
            return ImageUploadQualityType.HD720P;
        default:
            return ImageUploadQualityType.Default;
    }
}

// Custom icons must be PNG files no larger than 256x256 pixels (enforced by
// the backend). The original Vue app shows an interactive cropper whose result
// is the center square of the image scaled onto a 256x256 PNG canvas; this
// helper produces the same output without the interactive step.
export function prepareCustomIconFile(file: File): Promise<File> {
    const maximumUserCustomIconPixels = 256;

    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => {
                const side = Math.min(img.naturalWidth, img.naturalHeight);

                if (side < 1) {
                    reject(new Error('the image is empty'));
                    return;
                }

                const sx = (img.naturalWidth - side) / 2;
                const sy = (img.naturalHeight - side) / 2;

                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                if (!ctx) {
                    reject(new Error('failed to get canvas context'));
                    return;
                }

                canvas.width = maximumUserCustomIconPixels;
                canvas.height = maximumUserCustomIconPixels;
                ctx.drawImage(img, sx, sy, side, side, 0, 0, maximumUserCustomIconPixels, maximumUserCustomIconPixels);

                canvas.toBlob((blob) => {
                    if (!blob) {
                        reject(new Error('failed to encode custom icon image'));
                        return;
                    }

                    resolve(KnownFileType.PNG.createFileFromBlob(blob, 'icon'));
                }, KnownFileType.PNG.contentType);
            };

            img.onerror = (error) => {
                reject(error instanceof Error ? error : new Error('failed to load image'));
            };

            if (event.target && event.target.result) {
                img.src = event.target.result as string;
            } else {
                reject(new Error('failed to read file'));
            }
        };

        reader.onerror = (error) => {
            reject(error instanceof Error ? error : new Error('failed to read file'));
        };

        reader.readAsDataURL(file);
    });
}
