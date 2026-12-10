import { request, uploadRequest } from './client';
import type { RecognizedTransactionResponse } from '@/models/large_language_model';

/** Recognize a transaction from pasted text. */
export function recognizeTransactionText(text: string): Promise<RecognizedTransactionResponse> {
    return request<RecognizedTransactionResponse>('post', 'v1/llm/transactions/recognize_text.json', { text }, { timeout: 120000 });
}

/** Recognize a transaction from a receipt image. */
export function recognizeReceiptImage(imageFile: File): Promise<RecognizedTransactionResponse> {
    const formData = new FormData();
    formData.append('image', imageFile);
    return uploadRequest<RecognizedTransactionResponse>('v1/llm/transactions/recognize_receipt_image.json', formData, { timeout: 120000 });
}
