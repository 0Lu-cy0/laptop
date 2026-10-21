import React, { useState, useEffect, useCallback } from "react";
import { TextField, Autocomplete, CircularProgress, Box, Typography, Paper } from "@mui/material";
import { LocationOn as LocationIcon } from "@mui/icons-material";
import { tokens } from "../../theme/tokens";
import { debounce } from "lodash";

export interface AddressSuggestion {
	display_name: string;
	lat: string;
	lon: string;
	address: {
		road?: string;
		suburb?: string;
		city?: string;
		state?: string;
		country?: string;
		county?: string;
		town?: string;
		village?: string;
		city_district?: string;
		state_district?: string;
	};
}

interface AddressAutocompleteProps {
	value: string;
	onChange: (value: string) => void;
	onSelectAddress: (suggestion: AddressSuggestion) => void;
	label?: string;
	placeholder?: string;
	error?: boolean;
	helperText?: string;
}

const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
	value,
	onChange,
	onSelectAddress,
	label = "Tìm kiếm địa chỉ",
	placeholder = "Nhập địa chỉ để tìm kiếm...",
	error,
	helperText,
}) => {
	const [options, setOptions] = useState<AddressSuggestion[]>([]);
	const [loading, setLoading] = useState(false);
	const [inputValue, setInputValue] = useState(value);

	// Search function (NOT debounced here)
	const searchAddress = async (searchText: string) => {
		if (!searchText || searchText.length < 3) {
			setOptions([]);
			setLoading(false);
			return;
		}

		console.log("🔍 Searching for:", searchText);
		setLoading(true);
		try {
			// Sử dụng Nominatim API với bias về Việt Nam
			const response = await fetch(
				`https://nominatim.openstreetmap.org/search?` +
					`q=${encodeURIComponent(searchText)}&` +
					`format=json&` +
					`addressdetails=1&` +
					`limit=5&` +
					`countrycodes=vn&` +
					`accept-language=vi`,
				{
					headers: {
						"User-Agent": "E-commerce-App/1.0",
					},
				},
			);

			if (response.ok) {
				const data = await response.json();
				console.log("✅ Found addresses:", data.length, data);
				setOptions(data);
			} else {
				console.log("❌ API error:", response.status);
				setOptions([]);
			}
		} catch (error) {
			console.error("❌ Error searching address:", error);
			setOptions([]);
		} finally {
			setLoading(false);
		}
	};

	// Debounced version of search
	const debouncedSearch = useCallback(
		debounce((searchText: string) => {
			searchAddress(searchText);
		}, 500),
		[],
	);

	useEffect(() => {
		debouncedSearch(inputValue);

		// Cleanup debounce on unmount
		return () => {
			debouncedSearch.cancel();
		};
	}, [inputValue]);

	const handleInputChange = (event: any, newInputValue: string) => {
		setInputValue(newInputValue);
		onChange(newInputValue);
	};

	const handleChange = (event: any, newValue: AddressSuggestion | null) => {
		if (newValue) {
			onSelectAddress(newValue);
			setInputValue(newValue.display_name);
		}
	};

	return (
		<Autocomplete
			freeSolo
			options={options}
			loading={loading}
			inputValue={inputValue}
			onInputChange={handleInputChange}
			onChange={handleChange}
			filterOptions={(x) => x}
			getOptionLabel={(option) => {
				if (typeof option === "string") return option;
				return option.display_name;
			}}
			renderInput={(params) => (
				<TextField
					{...params}
					label={label}
					placeholder={placeholder}
					error={error}
					helperText={helperText}
					InputProps={{
						...params.InputProps,
						endAdornment: (
							<>
								{loading ? <CircularProgress color="inherit" size={20} /> : null}
								{params.InputProps.endAdornment}
							</>
						),
						sx: {
							borderRadius: 2,
						},
					}}
				/>
			)}
			renderOption={(props, option) => (
				<Box
					component="li"
					{...props}
					sx={{
						borderBottom: `1px solid ${tokens.colors.divider}`,
						minHeight: 44,
						display: "flex",
						alignItems: "center",
						"&:last-child": { borderBottom: "none" },
					}}
				>
					<LocationIcon sx={{ color: "primary.main", mr: 2, fontSize: 20 }} />
					<Box sx={{ flexGrow: 1 }}>
						<Typography variant="body2" sx={{ fontWeight: 500 }}>
							{option.address?.road || option.display_name.split(",")[0]}
						</Typography>
						<Typography variant="caption" color="text.secondary">
							{option.display_name}
						</Typography>
					</Box>
				</Box>
			)}
			PaperComponent={(props) => (
				<Paper
					{...props}
					sx={{
						mt: 1,
						borderRadius: 2,
						boxShadow: tokens.shadows.lg,
					}}
				/>
			)}
			noOptionsText={inputValue.length < 3 ? "Nhập ít nhất 3 ký tự để tìm kiếm" : "Không tìm thấy địa chỉ"}
		/>
	);
};

export default AddressAutocomplete;
