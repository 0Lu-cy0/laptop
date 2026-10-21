export class CreateStoreLocationReq {
	name: string;
	address: string;
	ward: string;
	district: string;
	city: string;
	latitude: number;
	longitude: number;
	phone: string;
	email?: string;
	description?: string;
	openingHours?: string;
	isActive?: boolean;
	isMain?: boolean;
}

export class UpdateStoreLocationReq {
	name?: string;
	address?: string;
	ward?: string;
	district?: string;
	city?: string;
	latitude?: number;
	longitude?: number;
	phone?: string;
	email?: string;
	description?: string;
	openingHours?: string;
	isActive?: boolean;
	isMain?: boolean;
}
