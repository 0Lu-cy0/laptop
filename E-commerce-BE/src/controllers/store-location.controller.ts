import { Request, Response } from "express";
import storeLocationService from "../services/store-location.service";
import { CreateStoreLocationReq, UpdateStoreLocationReq } from "../dto/req/store-location.req";
import ApiResponse from "../dto/res/api.response";

// Public APIs
export const getAllStoreLocations = async (req: Request, res: Response) => {
	const locations = await storeLocationService.getAllStoreLocations();
	return res.status(200).json(ApiResponse.success(locations, "Store locations retrieved successfully"));
};

export const getMainStoreLocation = async (req: Request, res: Response) => {
	const location = await storeLocationService.getMainStoreLocation();
	return res.status(200).json(ApiResponse.success(location, "Main store location retrieved successfully"));
};

// Admin APIs
export const getAllStoreLocationsAdmin = async (req: Request, res: Response) => {
	const locations = await storeLocationService.getAllStoreLocationsAdmin();
	return res.status(200).json(ApiResponse.success(locations, "All store locations retrieved successfully"));
};

export const getStoreLocationById = async (req: Request, res: Response) => {
	const { id } = req.params;
	const location = await storeLocationService.getStoreLocationById(id);
	return res.status(200).json(ApiResponse.success(location, "Store location retrieved successfully"));
};

export const createStoreLocation = async (req: Request, res: Response) => {
	const data = req.body as CreateStoreLocationReq;
	const location = await storeLocationService.createStoreLocation(data);
	return res.status(201).json(ApiResponse.success(location, "Store location created successfully"));
};

export const updateStoreLocation = async (req: Request, res: Response) => {
	const { id } = req.params;
	const data = req.body as UpdateStoreLocationReq;
	const location = await storeLocationService.updateStoreLocation(id, data);
	return res.status(200).json(ApiResponse.success(location, "Store location updated successfully"));
};

export const deleteStoreLocation = async (req: Request, res: Response) => {
	const { id } = req.params;
	await storeLocationService.deleteStoreLocation(id);
	return res.status(200).json(ApiResponse.success(null, "Store location deleted successfully"));
};
