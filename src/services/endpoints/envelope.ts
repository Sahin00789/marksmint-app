import type { AxiosResponse } from 'axios';
import type { DataEnvelope, PageEnvelope } from '../../types/domain.js';

export async function unwrap<T>(
  request: Promise<AxiosResponse<DataEnvelope<T>>>,
): Promise<T> {
  const response = await request;
  return response.data.data;
}

export async function unwrapPage<T>(
  request: Promise<AxiosResponse<PageEnvelope<T>>>,
): Promise<PageEnvelope<T>> {
  const response = await request;
  return response.data;
}
