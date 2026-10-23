export interface IAddressDto {
	id: string;
	recipientName: string;
	recipientPhone: string;
	streetAddress: string;
	ward: string;
	district: string;
	city: string;
	provinceCode?: number;
	wardCode?: number;
	postalCode?: string;
	isDefault: boolean;
	type: string;
	notes?: string;
	createdAt: Date;
	updatedAt: Date;
}

export class AddressRes implements IAddressDto {
	id: string;
	recipientName: string;
	recipientPhone: string;
	streetAddress: string;
	ward: string;
	district: string;
	city: string;
	provinceCode?: number;
	wardCode?: number;
	postalCode?: string;
	isDefault: boolean;
	type: string;
	notes?: string;
	createdAt: Date;
	updatedAt: Date;

	constructor(partial: Partial<AddressRes>) {
		Object.assign(this, partial);
	}

	static fromEntity(address: any): AddressRes {
		return new AddressRes({
			id: address.id,
			recipientName: address.recipientName,
			recipientPhone: address.recipientPhone,
			streetAddress: address.streetAddress,
			ward: address.ward,
			district: address.district ?? "",
			city: address.city,
			provinceCode: address.provinceCode ?? undefined,
			wardCode: address.wardCode ?? undefined,
			postalCode: address.postalCode,
			isDefault: address.isDefault,
			type: address.type,
			notes: address.notes,
			createdAt: address.createdAt,
			updatedAt: address.updatedAt,
		});
	}

	toApiFormat() {
		return {
			id: this.id,
			fullName: this.recipientName,
			phoneNumber: this.recipientPhone,
			street: this.streetAddress,
			streetAddress: this.streetAddress,
			ward: this.ward,
			district: this.district,
			province: this.city,
			city: this.city,
			provinceCode: this.provinceCode ?? null,
			wardCode: this.wardCode ?? null,
			postalCode: this.postalCode,
			isDefault: this.isDefault,
			type: this.type,
			notes: this.notes,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt,
		};
	}
}

export class AddressListRes {
	addresses: AddressRes[];
	total: number;
	retrievedAt: string;

	constructor(partial: Partial<AddressListRes>) {
		Object.assign(this, partial);
	}

	static fromEntities(addresses: any[]): AddressListRes {
		return new AddressListRes({
			addresses: addresses.map((addr) => AddressRes.fromEntity(addr)),
			total: addresses.length,
			retrievedAt: new Date().toISOString(),
		});
	}

	toApiFormat() {
		return {
			addresses: this.addresses.map((addr) => addr.toApiFormat()),
			total: this.total,
			retrievedAt: this.retrievedAt,
		};
	}
}
