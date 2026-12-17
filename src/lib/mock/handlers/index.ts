import { authHandlers } from "./auth";
import { productsHandlers } from "./products";
import { dashboardHandlers } from "./dashboard";

export const handlers = [...authHandlers, ...productsHandlers, ...dashboardHandlers];
