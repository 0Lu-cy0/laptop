export class UserRes {
	id!: String;
	userName!: string;
	email!: string;
	phoneNumber?: String;
	fullName?: string;
	avatar?: string;
	gender?: string;
	dateOfBirth?: Date;
	constructor(partial: Partial<UserRes>) {
		Object.assign(this, partial);
	}
}
