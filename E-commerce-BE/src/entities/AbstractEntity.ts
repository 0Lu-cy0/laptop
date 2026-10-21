// src/entity/AbstractEntity.ts
import "reflect-metadata";
import { PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, BaseEntity } from "typeorm";

export abstract class AbstractEntity extends BaseEntity {
	@PrimaryGeneratedColumn("uuid")
	id!: string;

	@CreateDateColumn()
	createdAt!: Date;

	@UpdateDateColumn()
	updatedAt!: Date;
}
