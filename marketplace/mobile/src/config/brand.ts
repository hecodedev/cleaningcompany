import Constants from "expo-constants";

/**
 * Identidade do app. O nome é lido de marketplace/src/config/brand.ts por
 * app.config.js, então basta editá-lo lá. As cores ficam em src/theme/index.ts.
 */
export const brand = {
  name: Constants.expoConfig?.name ?? "",
};
