import { describe, expect, it } from 'vitest';

import { extractPictureIds, extractPictures } from './add-transaction-utils';

describe('extractPictures', () => {
    it('should keep picture id and originalUrl from server responses', () => {
        const pictures = [
            { pictureId: '1001', originalUrl: 'http://localhost:8080/pictures/1001.jpg?token=abc' },
            { pictureId: '1002', originalUrl: 'http://localhost:8080/pictures/1002.jpg?token=abc' },
        ];

        expect(extractPictures(pictures)).toEqual(pictures);
        expect(extractPictureIds(pictures)).toEqual(['1001', '1002']);
    });

    it('should accept the legacy id field and plain string ids', () => {
        expect(extractPictures([{ id: '7' } as unknown as object])).toEqual([
            { pictureId: '7', originalUrl: '' },
        ]);
        expect(extractPictureIds(['9', { pictureId: '8', originalUrl: 'x' } as unknown as object])).toEqual(['9', '8']);
    });

    it('should skip empty or malformed entries', () => {
        expect(extractPictures([null, '', {}, { pictureId: '' } as unknown as object])).toEqual([]);
    });

    it('should return an empty list for undefined pictures', () => {
        expect(extractPictures(undefined)).toEqual([]);
        expect(extractPictureIds(undefined)).toEqual([]);
    });
});
