import { apiClient } from '../services/api-client.js';

export interface PostOffice {
  Name: string;
  Block: string | null;
  District: string;
  State: string;
}

export interface PostalLookupResult {
  success: boolean;
  offices: PostOffice[];
  message?: string;
}

function readLookupError(error: unknown): string {
  const responseError = (
    error as {
      response?: { data?: { error?: { message?: string } } };
    }
  )?.response?.data?.error;

  return (
    responseError?.message ||
    'Could not reach the postal lookup service. Check your connection and try again.'
  );
}

/**
 * Looks up Indian post offices through the MarksMint API proxy. The browser
 * never calls India Post directly, so registration is not exposed to CORS or
 * third-party connectivity problems.
 */
export async function lookupPostalCode(pincode: string): Promise<PostalLookupResult> {
  if (!/^\d{6}$/.test(pincode)) {
    return { success: false, offices: [], message: 'Enter a valid 6-digit PIN code.' };
  }

  try {
    const response = await apiClient.get<{
      data: { pincode: string; offices: PostOffice[] };
    }>('/auth/registration/postal-lookup', { params: { pincode } });

    const offices = response.data.data?.offices ?? [];
    if (offices.length === 0) {
      return {
        success: false,
        offices: [],
        message: 'No locations were found for this PIN code.',
      };
    }

    return { success: true, offices };
  } catch (error) {
    return { success: false, offices: [], message: readLookupError(error) };
  }
}
