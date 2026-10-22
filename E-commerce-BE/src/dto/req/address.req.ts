export class CreateAddressReq {
	fullName: string;
	phoneNumber: string;
	street: string;
	ward: string;
	district: string;
	province?: string;
	city?: string;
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
