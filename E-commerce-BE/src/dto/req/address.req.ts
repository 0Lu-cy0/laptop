export class CreateAddressReq {
	fullName: string; // Will map to recipientName
	phoneNumber: string; // Will map to recipientPhone
	street: string; // Will map to streetAddress
	ward: string;
	district: string;
	province?: string; // Will map to city
	city?: string; // Alternative to province
	postalCode?: string;
	isDefault?: boolean;
	type?: "HOME" | "OFFICE" | "OTHER";
	notes?: string;
}

export class UpdateAddressReq {
	fullName?: string;
	phoneNumber?: string;
	street?: string;
	ward?: string;
	district?: string;
	province?: string;
	city?: string;
	postalCode?: string;
	isDefault?: boolean;
	type?: "HOME" | "OFFICE" | "OTHER";
	notes?: string;
}
