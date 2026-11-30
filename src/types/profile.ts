export interface SchoolProfile {
  id: string;
  name: string;
  slug: string;
  motto: string | null;
  branchName: string | null;
  logoUrl: string | null;
  trustName: string | null;
  affiliatedBoard: string | null;
  registrationNumber: string | null;
  udiseCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  block: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  timezone: string;
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface SchoolProfilePatch {
  name: string;
  motto: string | null;
  branchName: string | null;
  logoDataUrl: string | null;
  trustName: string | null;
  affiliatedBoard: string | null;
  registrationNumber: string | null;
  udiseCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  block: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  timezone: string;
}

export interface UserProfilePatch {
  fullName: string;
  phone: string | null;
  designation: string | null;
  qualification: string | null;
  address: string | null;
  photoDataUrl: string | null;
  signatureDataUrl: string | null;
}
